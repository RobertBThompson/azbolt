import { describe, expect, it } from 'vitest';
import { currentBook } from './assets.js';
import { FRONT_MAX, badgeFor, frontMove, keyOf, nowWork, pinChanges, stalePins } from './now.js';

const NOW = new Date(2026, 11, 8, 10);
const book = /** @type {any} */ (currentBook());
const chief = book.chief;
const assetId = /** @type {string} */ (Object.keys(book.assets).find((id) => book.assets[id].category !== 'money'));
const orgId = /** @type {string} */ (Object.keys(book.orgs).find((id) => id !== chief && !book.orgs[id].person && !book.orgs[id].isMe));
const people = {
	carmen: { name: 'Carmen Ruiz', phone: '555', relationship: 'Associate' },
	idle: { name: 'Idle Person' }
};
/**
 * @param {Partial<import('./tasks.js').Task>} t
 * @returns {import('./tasks.js').Task}
 */
const task = (t) => /** @type {any} */ ({ name: 'T', when: '', who: '', endeavor: '', tags: [], state: 'now', waitingOn: null, org: chief, ...t });
const run = (/** @type {Record<string, any>} */ tasks, marks = {}) =>
	nowWork({ tasks, endeavors: {}, people, book, marks, now: NOW });

describe('NOW is live work', () => {
	it('gathers Now tasks under the subject they are about; idle records stay out', () => {
		const w = run({
			t1: task({ name: 'Call Carmen', person: 'carmen' }),
			t2: task({ name: 'Value it', asset: assetId }),
			t3: task({ name: 'Mine' }),
			t4: task({ name: 'Later', state: 'later', person: 'carmen' })
		});
		const keys = w.rest.map((s) => s.key).sort();
		expect(keys).toEqual([keyOf('asset', assetId), keyOf('person', 'carmen'), keyOf('self', 'me')].sort());
		expect(w.tasks).toBe(3);
		expect(w.rest.some((s) => s.key === 'person:idle')).toBe(false);
		const carmen = w.rest.find((s) => s.id === 'carmen');
		expect(carmen?.tasks.map((t) => t.name)).toEqual(['Call Carmen']);
		expect(carmen?.phone).toBe('555');
	});

	it('a task tied to an asset and a person shows under the asset, naming the person, and ranks first', () => {
		const w = run({
			t1: task({ name: 'Plain', person: 'carmen' }),
			t2: task({ name: 'Tied', person: 'carmen', asset: assetId, org: orgId })
		});
		expect(w.rest[0].key).toBe(keyOf('asset', assetId));
		const tied = w.rest[0].tasks[0];
		expect(tied.tied).toBe(true);
		expect(tied.with).toContain('Carmen Ruiz');
		expect(tied.with).toContain(book.orgs[orgId].name);
	});

	it('due and overdue work comes first within a subject', () => {
		const w = run({
			t1: task({ name: 'Someday', person: 'carmen' }),
			t2: task({ name: 'Overdue', person: 'carmen', due: new Date(2026, 11, 1) })
		});
		expect(w.rest[0].tasks.map((t) => t.name)).toEqual(['Overdue', 'Someday']);
		expect(w.rest[0].tasks[0].badge?.text).toBe('Overdue 7 days');
	});

	it('a Person Org on a task means its person', () => {
		const po = Object.keys(book.orgs).find((id) => book.orgs[id].person);
		if (!po) return;
		const pid = book.orgs[po].person;
		const w = nowWork({
			tasks: { t1: task({ name: 'For them', org: po }) },
			endeavors: {},
			people: { [pid]: { name: 'Them' } },
			book,
			now: NOW
		});
		expect(w.rest[0].key).toBe(keyOf('person', pid));
	});
});

describe('FRONT', () => {
	it('pinned subjects come first, in their own order, even with no work', () => {
		const marks = {
			'person:idle': { front: 2, reason: '', rank: null },
			'person:carmen': { front: 1, reason: '', rank: null }
		};
		const w = run({ t1: task({ person: 'carmen' }) }, marks);
		expect(w.front.map((s) => s.id)).toEqual(['carmen', 'idle']);
		expect(w.front[1].tasks).toHaveLength(0);
		expect(w.rest.some((s) => s.id === 'carmen')).toBe(false);
	});

	it('holds five; the sixth asks which to replace; cancel changes nothing', () => {
		const live = new Set(['a', 'b', 'c', 'd', 'e', 'f'].map((x) => `person:${x}`));
		/** @type {Record<string, any>} */
		const marks = {};
		for (const x of ['a', 'b', 'c', 'd', 'e']) {
			const r = pinChanges(marks, `person:${x}`, live);
			if (r.full) throw new Error('full too soon');
			for (const [k, c] of Object.entries(r.changes)) marks[k] = { front: 0, reason: '', rank: null, ...c };
		}
		expect(Object.values(marks).filter((m) => m.front).length).toBe(FRONT_MAX);
		expect(pinChanges(marks, 'person:f', live)).toEqual({ full: true });
		const swap = pinChanges(marks, 'person:f', live, 'person:c');
		expect(swap).toEqual({ full: false, changes: { 'person:f': { front: 3 }, 'person:c': { front: 0 } } });
		expect(frontMove(marks, 'person:b', -1, live)).toEqual({ 'person:b': { front: 1 }, 'person:a': { front: 2 } });
		expect(stalePins({ 'person:gone': { front: 1, reason: '', rank: null } }, live)).toEqual({ 'person:gone': { front: 0 } });
	});
});

describe('one badge at most', () => {
	it('overdue, due today, due tomorrow', () => {
		expect(badgeFor(new Date(2026, 11, 6), null, NOW)?.text).toBe('Overdue 2 days');
		expect(badgeFor(new Date(2026, 11, 8), null, NOW)?.text).toBe('Due today');
		expect(badgeFor(new Date(2026, 11, 9), null, NOW)?.text).toBe('Due tomorrow');
		expect(badgeFor(new Date(2026, 11, 20), null, NOW)).toBeNull();
	});
});
