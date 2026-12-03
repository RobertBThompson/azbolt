/**
 * Tasks that come round again (wave 16, step 6).
 *
 * A task can repeat daily, weekly or monthly. When one is marked done the
 * next one is made for the next date (the finished one stays as history,
 * with its effect to record). A task can also say what a missed one
 * costs, in its asset's own unit ("the task missed, −1 token");
 * when an open repeating task's date goes by, that is written to the
 * asset's value log and the task moves on to its next date. Both are
 * quiet: a task with no repeat, or a repeat with no miss amount, is left
 * alone.
 *
 * A token asset can also carry a re-score reminder (its review cadence,
 * the same setting money accounts use), which the calendar shows.
 */

import { stateOf } from './tasks.js';

/** @type {{ key: 'daily'|'weekly'|'monthly', label: string, every: string }[]} */
export const REPEATS = [
	{ key: 'daily', label: 'Every day', every: 'day' },
	{ key: 'weekly', label: 'Every week', every: 'week' },
	{ key: 'monthly', label: 'Every month', every: 'month' }
];

/** Most missed occurrences written at once, so a long absence is not a cliff. */
export const MAX_MISSES = 5;

/** @param {string|null|undefined} r */
export const repeatOf = (r) => REPEATS.find((x) => x.key === r) ?? null;

/** The small mark on a row: "↻ Weekly" ("" when it does not repeat). @param {string|null|undefined} r */
export const repeatMark = (r) => {
	const x = repeatOf(r);
	return x ? `↻ ${x.key[0].toUpperCase()}${x.key.slice(1)}` : '';
};

/** @param {string|null|undefined} r */
export const repeatLabel = (r) => repeatOf(r)?.label ?? '';

/** @param {Date} d */
const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * The date after `from` for a repeat. A month keeps the day number, or the
 * last day of a shorter month.
 * @param {Date} from
 * @param {string} repeat
 * @param {number} [anchor] the day of month to keep, for a monthly repeat
 * @returns {Date}
 */
export function stepDate(from, repeat, anchor = from.getDate()) {
	const d = day(from);
	if (repeat === 'daily') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
	if (repeat === 'weekly') return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7);
	if (repeat === 'monthly') {
		const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
		return new Date(d.getFullYear(), d.getMonth() + 1, Math.min(anchor, last));
	}
	return d;
}

/**
 * A task's date as a day, or null.
 * @param {Date|string|null|undefined} due
 */
export function dueDay(due) {
	if (!due) return null;
	if (due instanceof Date) return Number.isNaN(due.getTime()) ? null : day(due);
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(due));
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/**
 * The date for the next one once this one is done: the first date after it
 * that is not already past, so finishing late does not make a task that
 * is overdue the moment it is born.
 * @param {Date|string|null|undefined} due the finished one's date
 * @param {string} repeat
 * @param {Date} [now]
 */
export function nextAfterDone(due, repeat, now = new Date()) {
	const today = day(now);
	const from = dueDay(due) ?? today;
	const anchor = from.getDate();
	let next = stepDate(from, repeat, anchor);
	for (let i = 0; i < 400 && next < today; i++) next = stepDate(next, repeat, anchor);
	return next;
}

/**
 * The next occurrence of a done repeating task, as a new open task, or
 * null when it should not make one (not repeating, not done, or already
 * made one).
 * @param {import('./tasks.js').Task} t
 * @param {Date} [now]
 * @returns {import('./tasks.js').Task|null}
 */
export function nextOccurrence(t, now = new Date()) {
	if (!t.repeat || stateOf(t) !== 'done' || t.repeatSpawned) return null;
	const due = nextAfterDone(t.due ?? now, t.repeat, now);
	return {
		...t,
		state: 'now',
		due,
		when: `Due ${due.toDateString()}`,
		waitingOn: null,
		doneBy: null,
		effectDone: false,
		effectSkipped: false,
		repeatSpawned: false
	};
}

/**
 * What a lapsed open repeating task owes: how many occurrences went by
 * without it being done (capped), and the date it moves on to. Only for
 * a task with a miss amount and an asset; others are left alone.
 * @param {import('./tasks.js').Task} t
 * @param {Date} [now]
 * @returns {{ missed: number, next: Date }|null}
 */
export function lapse(t, now = new Date()) {
	if (!t.repeat || !t.miss || !t.asset || stateOf(t) === 'done') return null;
	const today = day(now);
	const first = dueDay(t.due);
	if (!first || first >= today) return null;
	const anchor = first.getDate();
	let missed = 0;
	let at = first;
	for (let i = 0; i < 400 && at < today; i++) {
		missed += 1;
		at = stepDate(at, t.repeat, anchor);
	}
	return { missed: Math.min(missed, MAX_MISSES), next: at };
}

/**
 * The lines to write for a lapse: the asset's value after each missed
 * occurrence, never below nothing, with the words for the log.
 * @param {number} from the asset's value now
 * @param {number} miss the signed change per miss (a loss is negative)
 * @param {number} count
 * @param {string} name the task's name
 * @returns {{ value: number, reason: string }[]}
 */
export function missLines(from, miss, count, name) {
	const loss = -Math.abs(miss);
	/** @type {{ value: number, reason: string }[]} */
	const out = [];
	let v = from;
	for (let i = 0; i < count; i++) {
		const next = Math.max(0, Math.round((v + loss) * 100) / 100);
		if (next === v) break;
		out.push({ value: next, reason: `${name} missed` });
		v = next;
	}
	return out;
}
