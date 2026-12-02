/**
 * Rules: the musts and must-nots (Robert, "UX Levels", 2 Dec 2026).
 *
 * "These are the 'must' do or do nots… following guidelines, osha,
 * boundaries, taxes, laws, etc." A rule sits next to endeavors and tasks
 * on the Action tab. It grows by level, and nothing past the first is
 * required:
 *
 * 1. The rule, in the Chief's own words: "Thou shalt not forget to pay
 *    your taxes." Forgetting is the risk this level catches.
 * 2. Who it affects: organizations. Through them it is in their spheres.
 *    A rule tied to nobody yet is in view whatever sphere is in focus,
 *    so a rule just written is never hidden.
 * 3. An endeavor that follows it through, a watch date (April 15 for
 *    taxes), whether that comes round again, and what it guards.
 * 4. The tasks under that endeavor, and whether the rule was kept or
 *    missed when it was last checked. A missed rule raises a problem
 *    that needs action; a kept one stays quiet until it is due again.
 *
 * Kept or missed is the Chief's word, not worked out: tasks being done
 * is not the same as the rule being kept. Marking a repeating rule moves
 * its watch date to the next one after today.
 */
import { dateOf } from './work.js';
import { dayLabel, inSentence } from './assets.js';

/**
 * @typedef {{
 *   id: string, text: string, organizations: string[], endeavor: string,
 *   watch: string, repeats: string, guards: string,
 *   outcome: string, outcomeOn: string, created: string
 * }} Rule  `watch` and `outcomeOn` are YYYY-MM-DD, or '' for none.
 *   `repeats` is one of RULE_REPEATS, or '' for once. `outcome` is 'Kept',
 *   'Missed', or '' when it has not been checked.
 */

export const RULE_REPEATS = ['Every year', 'Every month'];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A day mid-sentence. A day in another year keeps its day, since a watch
 * date of "Apr 2027" would not say which day to watch.
 * @param {string} day YYYY-MM-DD
 * @param {Date} now
 */
export function onDay(day, now) {
	const d = dateOf(day);
	if (d.getFullYear() !== now.getFullYear() && Math.abs(d.getTime() - now.getTime()) > 14 * 864e5)
		return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
	return inSentence(dayLabel(d, now));
}

/** @param {Date} d */
export const dayString = (d) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * The spheres a rule is in: those of every organization it is tied to.
 * @param {Rule} r
 * @param {import('./work.js').WorkOrg[]} orgs
 */
export function ruleSpheres(r, orgs) {
	return [
		...new Set(r.organizations.flatMap((id) => orgs.find((o) => o.id === id)?.spheres ?? []))
	];
}

/**
 * A day some months on, held to the last day of a short month, so a
 * rule watched on 31 January is watched on 28 February, not 3 March.
 * @param {string} day YYYY-MM-DD
 * @param {number} months
 */
export function monthsOn(day, months) {
	const d = dateOf(day);
	const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
	const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
	target.setDate(Math.min(d.getDate(), last));
	return dayString(target);
}

/**
 * The first watch date after `after` for a rule that comes round again.
 * A rule that does not repeat keeps its date.
 * @param {string} watch YYYY-MM-DD
 * @param {string} repeats
 * @param {string} after YYYY-MM-DD
 */
export function nextWatch(watch, repeats, after) {
	if (!watch || !RULE_REPEATS.includes(repeats)) return watch;
	const step = repeats === 'Every year' ? 12 : 1;
	let n = 0;
	let next = watch;
	while (next <= after) {
		n += step;
		next = monthsOn(watch, n);
	}
	return next;
}

/**
 * Whether its watch date has gone by without it being checked. A rule
 * that does not repeat is settled once it is marked; a repeating one is
 * moved on when it is marked, so a passed date means it was not.
 * @param {Rule} r
 * @param {Date} [now]
 */
export const watchPassed = (r, now = new Date()) =>
	!!r.watch && r.watch < dayString(now) && !(r.outcome && !r.repeats);

/**
 * Whether the rule needs the Chief: its watch date passed unchecked, or
 * it was missed last time and not yet marked kept.
 * @param {Rule} r
 * @param {Date} [now]
 */
export const needsAction = (r, now = new Date()) => watchPassed(r, now) || r.outcome === 'Missed';

/**
 * How far a rule has grown, by the UX levels: 1 written, 2 tied to
 * someone, 3 followed through by an endeavor or watched, 4 with tasks.
 * @param {Rule} r
 * @param {import('./work.js').Task[]} tasks
 */
export function ruleLevel(r, tasks) {
	if (r.endeavor && tasks.some((t) => t.endeavor === r.endeavor)) return 4;
	if (r.endeavor || r.watch) return 3;
	if (r.organizations.length) return 2;
	return 1;
}

/**
 * The line under a rule: who it affects, its watch date, its open
 * tasks, and how it went last time, only the parts that exist.
 * @param {Rule} r
 * @param {import('./work.js').Task[]} tasks
 * @param {import('./work.js').WorkOrg[]} orgs
 * @param {Date} [now]
 */
export function ruleLine(r, tasks, orgs, now = new Date()) {
	/** @type {string[]} */
	const parts = [];
	const names = r.organizations
		.map((id) => orgs.find((o) => o.id === id))
		.filter((o) => !!o)
		.map((o) => (o.self ? 'You' : o.name));
	parts.push(names.length ? names.join(', ') : 'Not tied to anyone yet');
	if (r.outcome === 'Missed' && r.outcomeOn) parts.push(`Missed ${onDay(r.outcomeOn, now)}`);
	if (r.watch) {
		const when = onDay(r.watch, now);
		if (watchPassed(r, now)) parts.push(`Watch date passed ${when}`);
		else if (!(r.outcome && !r.repeats))
			parts.push(`Watch ${when}${r.repeats ? `, ${r.repeats.toLowerCase()}` : ''}`);
	}
	const open = r.endeavor
		? tasks.filter((t) => t.endeavor === r.endeavor && t.state !== 'Done').length
		: 0;
	if (open) parts.push(`${open} open ${open === 1 ? 'task' : 'tasks'}`);
	if (r.outcome === 'Kept' && r.outcomeOn) parts.push(`Kept ${onDay(r.outcomeOn, now)}`);
	return parts.join(' · ');
}

/**
 * Rules in the order the Chief should see them: those needing action
 * first; then those just written and tied to nobody, newest first; then
 * by watch date, soonest first; then the rest, newest first.
 * @param {Rule[]} rules
 * @param {Date} [now]
 */
export function rulesInOrder(rules, now = new Date()) {
	/** @param {Rule} r */
	const band = (r) =>
		needsAction(r, now)
			? 0
			: !r.organizations.length
				? 1
				: r.watch && !(r.outcome && !r.repeats)
					? 2
					: 3;
	return [...rules].sort((a, b) => {
		const x = band(a);
		const y = band(b);
		if (x !== y) return x - y;
		if (x === 2) return a.watch.localeCompare(b.watch);
		return b.created.localeCompare(a.created);
	});
}

/**
 * What marking a rule writes: how it went, on what day, and for a
 * repeating rule the next watch date. Marking answers for the watch date
 * it has now, even ahead of it (taxes paid in March are kept for April
 * 15), so a repeating rule moves past that date as well as past today.
 * @param {Rule} r
 * @param {'Kept'|'Missed'} outcome
 * @param {Date} [now]
 */
export function marking(r, outcome, now = new Date()) {
	const today = dayString(now);
	return {
		outcome,
		outcomeOn: today,
		watch: r.repeats ? nextWatch(r.watch, r.repeats, r.watch > today ? r.watch : today) : r.watch
	};
}

/**
 * The samples, signed out: one rule written and tied to nobody, one
 * followed through and watched.
 * @param {Date} [now]
 * @returns {Rule[]}
 */
export function sampleRules(now = new Date()) {
	const y = now.getFullYear();
	const april = `${y}-04-15` > dayString(now) ? `${y}-04-15` : `${y + 1}-04-15`;
	return [
		{
			id: 'rule-taxes',
			text: 'Thou shalt not forget to pay your taxes',
			organizations: ['azbolt'],
			endeavor: 'build',
			watch: april,
			repeats: 'Every year',
			guards: 'Good standing with the IRS',
			outcome: '',
			outcomeOn: '',
			created: `${y - 1}-01-10 12:00:00.000Z`
		},
		{
			id: 'rule-supplier',
			text: 'Never let the supplier contract lapse',
			organizations: [],
			endeavor: '',
			watch: '',
			repeats: '',
			guards: '',
			outcome: '',
			outcomeOn: '',
			created: `${y}-01-02 12:00:00.000Z`
		}
	];
}
