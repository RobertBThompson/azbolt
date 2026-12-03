import { describe, expect, it } from 'vitest';
import { bookFromRows, taskFromRow, taskToRow, valuationToRow } from './rows.js';
import { bookEquity, orgWorth } from './assets.js';
import { causeLine, changeLabel, changedBy, parseEffect, pendingEffect, valueLog } from './valuelog.js';

/** A token asset worth 5 tokens, owned by a group, with a done task that adds 1. */
function tokenBook(task = {}) {
	const rows = {
		organizations: [
			{ id: 'g', name: 'Group', code: 'CO' },
			{ id: 'k', name: 'Child2', code: 'C' }
		],
		assets: [
			{ id: 'tok', name: 'Goodwill', category: 'equipment', unit: 'tokens' },
			{ id: 'car', name: 'Car', category: 'equipment' }
		],
		valuations: [
			{ id: 'v1', asset: 'tok', amount_cents: 500, as_of: '2026-11-01 00:00:00.000Z', reason: 'Starting value' },
			{ id: 'v2', asset: 'car', amount_cents: 1000000, as_of: '2026-11-01 00:00:00.000Z' }
		],
		asset_links: [
			{ id: 'a1', from_org: 'g', to_asset: 'tok', role: 'Owner', units: 10000 },
			{ id: 'a2', from_org: 'g', to_asset: 'car', role: 'Owner', units: 10000 }
		],
		tasks: []
	};
	return { book: bookFromRows(rows, () => null), t: taskFromRow({ id: 't', name: 'Sweep the kitchen', organization: 'g', done_by: 'k', state: 'done', asset: 'tok', effect_cents: 100, ...task }) };
}

describe('wave 14: the value log', () => {
	const rows = [
		{ id: 'b', as_of: '2026-11-05 00:00:00.000Z', created: '2026-11-05 09:00:00.000Z', amount_cents: 600, reason: 'Sweep the kitchen', task: 't', done_by: 'k', credit_org: 'g' },
		{ id: 'a', as_of: '2026-11-01 00:00:00.000Z', created: '2026-11-01 09:00:00.000Z', amount_cents: 500, reason: 'Starting value' },
		{ id: 'c', as_of: '2026-11-09 00:00:00.000Z', created: '2026-11-09 09:00:00.000Z', amount_cents: 400, reason: 'Re-scored' }
	];
	it('lists newest first, each with its change from the line before; values can go down', () => {
		const log = valueLog(rows);
		expect(log.map((l) => [l.id, l.value, l.change])).toEqual([
			['c', 4, -2],
			['b', 6, 1],
			['a', 5, null]
		]);
	});
	it('the current value is the latest line, and the first line is the starting value', () => {
		const book = bookFromRows({ organizations: [{ id: 'g', name: 'G', code: 'B' }], assets: [{ id: 'tok', name: 'T', category: 'equipment', unit: 'tokens' }], valuations: rows.map((r) => ({ ...r, asset: 'tok' })) }, () => null);
		expect(book.assets.tok.value).toBe(4);
	});
	it('names the cause: reason, who it was for, who did it', () => {
		const orgs = { g: { name: 'Household Group' }, k: { name: 'Child2' } };
		const [, b, a] = valueLog(rows);
		expect(causeLine(b, orgs)).toBe('Sweep the kitchen · for Household Group · by Child2');
		expect(causeLine(a, orgs)).toBe('Starting value');
		expect(causeLine({ ...b, doneBy: 'g' }, orgs)).toBe('Sweep the kitchen · by Household Group');
	});
	it('says a change in the asset\'s own unit', () => {
		expect(changeLabel(1, { unit: 'tokens' })).toBe('+1 token');
		expect(changeLabel(-2, { unit: 'tokens' })).toBe('−2 tokens');
		expect(changeLabel(50, { unit: 'usd' })).toBe('+$50.00');
	});
	it('reads a typed effect', () => {
		expect(parseEffect('+1')).toBe(1);
		expect(parseEffect(' -2.5 ')).toBe(-2.5);
		expect(parseEffect('3')).toBe(3);
		expect(parseEffect('')).toBeNull();
		expect(parseEffect('lots')).toBeNaN();
	});
	it('writes the cause onto a valuation row', () => {
		expect(valuationToRow('tok', 6, 'u', new Date(2026, 10, 13), { reason: 'Sweep the kitchen', task: 't', doneBy: 'k', creditOrg: 'g' })).toMatchObject({
			asset: 'tok',
			amount_cents: 600,
			reason: 'Sweep the kitchen',
			task: 't',
			done_by: 'k',
			credit_org: 'g'
		});
	});
});

describe('wave 14: a task\'s expected effect', () => {
	it('reads and writes the effect and whether it was recorded', () => {
		const { t } = tokenBook();
		expect(t.effect).toBe(1);
		expect(t.effectDone).toBe(false);
		expect(taskToRow(t)).toMatchObject({ effect_cents: 100, effect_done: false });
		expect(taskToRow({ ...t, effect: null }).effect_cents).toBe(0);
		expect(taskFromRow({ id: 'x', name: 'n', organization: 'g', effect_cents: -250, effect_done: true })).toMatchObject({ effect: -2.5, effectDone: true });
	});
	it('offers the change once the task is done: 5 → 6 tokens', () => {
		const { book, t } = tokenBook();
		expect(pendingEffect(t, book)).toMatchObject({ asset: 'tok', name: 'Goodwill', from: 5, to: 6, label: '+1 token' });
	});
	it('offers nothing while open, once recorded, with no asset, or with no effect', () => {
		const { book, t } = tokenBook();
		expect(pendingEffect({ ...t, state: 'now' }, book)).toBeNull();
		expect(pendingEffect({ ...t, effectDone: true }, book)).toBeNull();
		expect(pendingEffect({ ...t, asset: null }, book)).toBeNull();
		expect(pendingEffect({ ...t, effect: null }, book)).toBeNull();
	});
	it('"Leave it out" keeps the effect, and it can still be recorded', () => {
		const { book, t } = tokenBook();
		const left = { ...t, effectSkipped: true };
		expect(pendingEffect(left, book)).toBeNull();
		expect(pendingEffect(left, book, true)).toMatchObject({ to: 6, label: '+1 token' });
		expect(left.effect).toBe(1);
		expect(taskToRow(left)).toMatchObject({ effect_cents: 100, effect_skipped: true });
		expect(taskFromRow({ id: 'x', name: 'n', organization: 'g', effect_skipped: true }).effectSkipped).toBe(true);
	});
	it('changes by a signed amount, never below nothing', () => {
		expect(changedBy(6, -2)).toBe(4);
		expect(changedBy(6, 1.5)).toBe(7.5);
		expect(changedBy(1, -3)).toBe(0);
		expect(changedBy(null, 2)).toBe(2);
	});
	it('a drop re-scores, and never goes below nothing', () => {
		const { book, t } = tokenBook({ effect_cents: -200 });
		expect(pendingEffect(t, book)).toMatchObject({ to: 3, label: '−2 tokens' });
		const big = tokenBook({ effect_cents: -900 });
		expect(pendingEffect(big.t, big.book)?.to).toBe(0);
	});
	it('tokens stay out of the money totals, even after a change', () => {
		const { book } = tokenBook();
		const now = new Date(2026, 11, 1);
		expect(bookEquity(now, book).equity).toBe(10000);
		expect(orgWorth('g', now, book).value).toBe(10000);
	});
});
