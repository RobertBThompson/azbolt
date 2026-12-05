/**
 * Kingdom Trail — Proven marks: the way back from your records to the game.
 *
 * "Make it real" turns a played scenario into a Perfection Plan. Its
 * summary paragraph carries a quiet marker, `from: 'kt:<scenario id>'`, so
 * the plan remembers where it came from (no migration: it rides in the
 * plan's paragraphs).
 *
 * A plan is Proven when every near-term goal in it has been pushed to an
 * endeavor that is done (or to an asset that exists). Then the game marks
 * the scenario Proven, and in every run you face it stronger: more strength
 * to rise above a force, one more move to prepare at a negotiation table.
 *
 * Nothing here writes anything. It only reads plans, endeavors and assets.
 */
import { endeavorStateOf } from '../tasks.js';

/** The marker's prefix on a plan paragraph. */
export const FROM_GAME = 'kt:';

/** The marker for a scenario. @param {string} id */
export const gameMarker = (id) => `${FROM_GAME}${id}`;

/**
 * The scenario a plan came from, or null.
 * @param {{ paragraphs?: { from?: string }[] }|null|undefined} plan
 */
export function scenarioOfPlan(plan) {
	const p = plan?.paragraphs?.find((x) => typeof x.from === 'string' && x.from.startsWith(FROM_GAME));
	return p ? String(p.from).slice(FROM_GAME.length) || null : null;
}

/**
 * How far a plan's near-term goals have got in real life.
 * @param {{ paragraphs: { section: string, pushed: { kind: string, id: string }|null }[] }} plan
 * @param {Record<string, { state?: string }>} endeavors
 * @param {Record<string, unknown>} assets
 * @returns {{ total: number, pushed: number, done: number, proven: boolean }}
 */
export function progressOf(plan, endeavors = {}, assets = {}) {
	const goals = (plan?.paragraphs ?? []).filter((p) => p.section === 'goals');
	const pushed = goals.filter((p) => p.pushed);
	const done = pushed.filter((p) => {
		const to = /** @type {{ kind: string, id: string }} */ (p.pushed);
		if (to.kind === 'asset') return Boolean(assets?.[to.id]);
		const e = endeavors?.[to.id];
		return Boolean(e) && endeavorStateOf(e?.state) === 'done';
	});
	return { total: goals.length, pushed: pushed.length, done: done.length, proven: goals.length > 0 && done.length === goals.length };
}

/**
 * Every plan that came from the game, with its progress.
 * @param {Record<string, any>} plans
 * @param {Record<string, { state?: string }>} endeavors
 * @param {Record<string, unknown>} assets
 */
export function gamePlans(plans = {}, endeavors = {}, assets = {}) {
	return Object.entries(plans ?? {})
		.map(([id, p]) => ({ id, title: String(p?.title ?? ''), scenario: scenarioOfPlan(p), ...progressOf(p, endeavors, assets) }))
		.filter((x) => x.scenario);
}

/**
 * The scenarios proven in your records, sorted, once each.
 * @param {Record<string, any>} plans
 * @param {Record<string, { state?: string }>} endeavors
 * @param {Record<string, unknown>} assets
 * @returns {string[]}
 */
export function provenIds(plans = {}, endeavors = {}, assets = {}) {
	return [...new Set(gamePlans(plans, endeavors, assets).filter((x) => x.proven).map((x) => /** @type {string} */ (x.scenario)))].sort();
}
