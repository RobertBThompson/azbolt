import { describe, expect, it } from 'vitest';
import { endeavorFromRow, endeavorToRow, taskFromRow, taskToRow } from './rows.js';
import { MAX_MISSES, lapse, missLines, nextAfterDone, nextOccurrence, repeatLabel, stepDate } from './repeat.js';

/** @param {number} y @param {number} m @param {number} day */
const d = (y, m, day) => new Date(y, m - 1, day);
const NOW = d(2026, 12, 2);

/** A done, repeating chore with an asset and a miss cost. @param {any} [over] @returns {any} */
const chore = (over = {}) => ({
	name: 'Sweep the kitchen', when: '', who: 'You', endeavor: 'e', tags: [], state: 'done', waitingOn: null,
	repeat: 'weekly', due: d(2026, 12, 1), asset: 'gw', miss: -1, ...over
});

describe('step 6: repeating tasks', () => {
	it('steps by a day, a week or a month (keeping the day of the month)', () => {
		expect(stepDate(d(2026, 12, 31), 'daily')).toEqual(d(2027, 1, 1));
		expect(stepDate(d(2026, 12, 2), 'weekly')).toEqual(d(2026, 12, 9));
		expect(stepDate(d(2026, 1, 31), 'monthly')).toEqual(d(2026, 2, 28));
		expect(stepDate(d(2026, 2, 28), 'monthly', 31)).toEqual(d(2026, 3, 31));
		expect(repeatLabel('weekly')).toBe('Every week');
		expect(repeatLabel('')).toBe('');
	});
	it('the next one is the first date after it that is not already past', () => {
		expect(nextAfterDone(d(2026, 12, 1), 'weekly', NOW)).toEqual(d(2026, 12, 8));
		// Finished early: the usual next date.
		expect(nextAfterDone(d(2026, 12, 8), 'weekly', NOW)).toEqual(d(2026, 12, 15));
		// Finished long after: not born overdue.
		expect(nextAfterDone(d(2026, 11, 1), 'weekly', NOW)).toEqual(d(2026, 12, 6));
		expect(nextAfterDone(null, 'daily', NOW)).toEqual(d(2026, 12, 3));
	});
	it('a done repeating task makes the next one, once, with its effect open again', () => {
		const next = nextOccurrence(chore({ effect: 1, effectDone: true, effectSkipped: true }), NOW);
		expect(next).toMatchObject({ name: 'Sweep the kitchen', state: 'now', repeat: 'weekly', miss: -1, asset: 'gw', effect: 1, effectDone: false, effectSkipped: false });
		expect(next?.due).toEqual(d(2026, 12, 8));
		expect(nextOccurrence(chore({ repeatSpawned: true }), NOW)).toBeNull();
		expect(nextOccurrence(chore({ state: 'now' }), NOW)).toBeNull();
		expect(nextOccurrence(chore({ repeat: '' }), NOW)).toBeNull();
	});
	it('a missed occurrence is counted, capped, and the task moves on', () => {
		expect(lapse(chore({ state: 'now', due: d(2026, 12, 2) }), NOW)).toBeNull();
		expect(lapse(chore({ state: 'now', due: d(2026, 12, 3) }), NOW)).toBeNull();
		expect(lapse(chore({ state: 'now', due: d(2026, 12, 1) }), NOW)).toEqual({ missed: 1, next: d(2026, 12, 8) });
		expect(lapse(chore({ state: 'now', due: d(2026, 11, 10) }), NOW)).toEqual({ missed: 4, next: d(2026, 12, 8) });
		expect(lapse(chore({ state: 'now', repeat: 'daily', due: d(2026, 11, 1) }), NOW)?.missed).toBe(MAX_MISSES);
	});
	it('only lapses when it was told what a miss costs, and is open, with an asset', () => {
		const open = { state: 'now', due: d(2026, 11, 1) };
		expect(lapse(chore({ ...open, miss: null }), NOW)).toBeNull();
		expect(lapse(chore({ ...open, asset: null }), NOW)).toBeNull();
		expect(lapse(chore({ ...open, repeat: '' }), NOW)).toBeNull();
		expect(lapse(chore({ state: 'done', due: d(2026, 11, 1) }), NOW)).toBeNull();
	});
	it('writes a lower line per miss, never below nothing, with the reason', () => {
		expect(missLines(5, -1, 2, 'Sweep the kitchen')).toEqual([
			{ value: 4, reason: 'Sweep the kitchen missed' },
			{ value: 3, reason: 'Sweep the kitchen missed' }
		]);
		// Typed as a plain 1, it is still a loss.
		expect(missLines(5, 1, 1, 'x')[0].value).toBe(4);
		expect(missLines(1, -1, 3, 'x').map((l) => l.value)).toEqual([0]);
		expect(missLines(0, -1, 3, 'x')).toEqual([]);
	});
	it('reads and writes repeat, miss and spawned', () => {
		const row = taskToRow({ name: 'n', repeat: 'weekly', miss: -1, repeatSpawned: true });
		expect(row).toMatchObject({ repeat: 'weekly', miss_cents: -100, repeat_spawned: true });
		expect(taskFromRow({ id: 'x', name: 'n', organization: 'o', repeat: 'weekly', miss_cents: -100, repeat_spawned: true })).toMatchObject({ repeat: 'weekly', miss: -1, repeatSpawned: true });
		expect(taskFromRow({ id: 'x', name: 'n', organization: 'o', repeat: 'hourly' }).repeat).toBe('');
		expect(taskToRow({ name: 'n', repeat: '', miss: null }).miss_cents).toBe(0);
	});
});

describe('wave 16: the default endeavor of an organization', () => {
	it('is flagged when made, and the flag is only sent when true', () => {
		expect(endeavorToRow({ name: 'General · Org', org: 'o', isDefault: true }, 'me')).toMatchObject({ is_default: true, sphere: '' });
		expect('is_default' in endeavorToRow({ name: 'Plan', org: 'o' }, 'me')).toBe(false);
		expect(endeavorFromRow({ id: 'e', name: 'General · Org', organization: 'o', is_default: true }).isDefault).toBe(true);
		expect(endeavorFromRow({ id: 'e', name: 'Plan', organization: 'o' }).isDefault).toBe(false);
	});
});
