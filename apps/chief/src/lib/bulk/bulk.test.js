import { describe, expect, it } from 'vitest';
import { kindOf, readValue, withOptions } from './fields.js';
import { applyTo, cellNow, changesOf, filtered, patchFor, reviewOf, snapshot, stageCell, staleFields } from './edit.js';
import { blankRows, check, fromTable, pasteBlock, rejectsCsv } from './importing.js';
import { makeLookups, specOf } from '../csv-import.js';

const assets = withOptions(kindOf('assets'), { categories: [{ value: 'equipment', label: 'Equipment' }, { value: 'vehicle', label: 'Vehicle' }] });
const rows = [
	{ id: 'a1', name: 'Tractor', category: 'equipment', stage: 'now', storage: 'Barn', updated: '2026-12-01 10:00:00.000Z' },
	{ id: 'a2', name: 'Truck', category: 'vehicle', stage: 'later', storage: '', updated: '2026-12-01 10:00:00.000Z' }
];

describe('bulk edits', () => {
	const snaps = snapshot(assets, rows, (r) => ({ value: r.id === 'a1' ? 1200 : null }));

	it('stages cells beside the snapshot, and typing it back removes the edit', () => {
		let e = stageCell({}, snaps.a1, 'storage', 'Shed');
		expect(cellNow(e, snaps.a1, 'storage')).toBe('Shed');
		expect(snaps.a1.cells.storage).toBe('Barn');
		e = stageCell(e, snaps.a1, 'storage', 'Barn');
		expect(e).toEqual({});
	});

	it('sets or clears one field on every selected record', () => {
		const e = applyTo({}, snaps, ['a1', 'a2'], 'storage', 'Shed');
		expect(Object.keys(e)).toEqual(['a1', 'a2']);
		const cleared = applyTo({}, snaps, ['a1'], 'storage', '');
		expect(changesOf(assets, snaps, cleared)[0]).toMatchObject({ old: 'Barn', next: '', error: '' });
	});

	it('flags what cannot be saved: a required field cleared, a bad choice', () => {
		const e = applyTo(stageCell({}, snaps.a1, 'name', ''), snaps, ['a2'], 'category', 'boats');
		const r = reviewOf(changesOf(assets, snaps, e));
		expect(r.invalid.map((c) => c.field.key).sort()).toEqual(['category', 'name']);
	});

	it('counts records moving in or out of Now, and asks again past ten', () => {
		const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`x${i}`, { id: `x${i}`, name: `X${i}`, updated: '', cells: { stage: 'now' } }]));
		const e = applyTo({}, many, Object.keys(many), 'stage', 'later');
		const r = reviewOf(changesOf(assets, many, e));
		expect(r.nowMoves).toBe(12);
		expect(r.needsSecondYes).toBe(true);
		expect(reviewOf(changesOf(assets, snaps, applyTo({}, snaps, ['a2'], 'stage', 'soon'))).nowMoves).toBe(0);
	});

	it('writes stage with its done flag, and a value to the value log', () => {
		const e = stageCell(stageCell({}, snaps.a1, 'stage', 'done'), snaps.a1, 'value', '1,500');
		const { patch, value } = patchFor(assets, changesOf(assets, snaps, e), new Date('2026-12-08T12:00:00Z'));
		expect(patch).toEqual({ stage: 'done', let_go: true, stage_set: '2026-12-08 00:00:00.000Z' });
		expect(value).toBe(1500);
	});

	it('a record changed since it was loaded, in a field being edited, is stale', () => {
		expect(staleFields(assets, snaps.a1, { ...rows[0] }, ['storage'])).toEqual([]);
		expect(staleFields(assets, snaps.a1, { ...rows[0], updated: 'later', storage: 'Garage' }, ['storage'])).toEqual(['storage']);
		expect(staleFields(assets, snaps.a1, { ...rows[0], updated: 'later', notes: 'x' }, ['storage'])).toEqual([]);
	});

	it('filters by name and stage, never changing what is selected', () => {
		expect(filtered(snaps, { q: 'tr', stage: '', stageKey: 'stage' }).map((s) => s.id)).toEqual(['a1', 'a2']);
		expect(filtered(snaps, { q: '', stage: 'later', stageKey: 'stage' }).map((s) => s.id)).toEqual(['a2']);
	});

	it('reads dates, numbers and emails as the server keeps them', () => {
		const tasks = kindOf('tasks');
		const due = tasks.fields.find((f) => f.key === 'due');
		expect(due && readValue(due, '2026-12-31')).toEqual({ value: '2026-12-31 00:00:00.000Z' });
		expect(due && readValue(due, '12/31')).toHaveProperty('error');
		const email = kindOf('people').fields.find((f) => f.key === 'email');
		expect(email && readValue(email, 'nope')).toHaveProperty('error');
	});
});

describe('bulk import', () => {
	const spec = /** @type {import('../csv-import.js').Spec} */ (specOf('people'));
	let n = 0;
	const id = () => `id${String(n++).padStart(13, '0')}`;
	const lookups = makeLookups({ people: [{ id: 'p1', first_name: 'Anna', last_name: 'Lee' }], spheres: [] });

	it('pastes a block from the cell pasted into, adding rows', () => {
		const out = pasteBlock(blankRows(1, id), ['First name', 'Last name'], 0, 0, 'Ben\tOrr\nCara\tPoe\n', id);
		expect(out.map((r) => r.cells)).toEqual([
			{ 'First name': 'Ben', 'Last name': 'Orr' },
			{ 'First name': 'Cara', 'Last name': 'Poe' }
		]);
		expect(new Set(out.map((r) => r.id)).size).toBe(2);
	});

	it('maps a file by its headers, or as told', () => {
		const t = fromTable(spec, 'Given,Surname,Email\nDee,Ray,dee@x.com\n', ['First name', 'Last name', ''], id);
		expect(t.rows[0].cells).toEqual({ 'First name': 'Dee', 'Last name': 'Ray' });
		expect(fromTable(spec, 'First name,Phone\nEd,555\n', undefined, id).used).toEqual(['First name', 'Phone']);
	});

	it('checks rows: ready, missing what is required, already there, repeated; empty rows left out', () => {
		const rows = pasteBlock(blankRows(5, id), ['First name', 'Last name'], 0, 0, 'Fay\tGo\n\tNoFirst\nAnna\tLee\nFay\tGo\n', id);
		const c = check(spec, ['First name', 'Last name'], rows, lookups);
		const status = rows.map((r) => c.byRow[r.rid]?.status ?? 'empty');
		expect(status).toEqual(['ok', 'error', 'duplicate', 'duplicate', 'empty']);
		expect(c).toMatchObject({ ready: 1, problems: 1, duplicates: 2, empty: 1 });
		expect(c.byRow[rows[0].rid].payload.id).toBe(rows[0].id);
		const csv = rejectsCsv(['First name', 'Last name'], rows, c.byRow);
		expect(csv.split('\r\n')[0]).toBe('First name,Last name,Problem');
		expect(csv).toMatch(/First name is required/);
	});
});
