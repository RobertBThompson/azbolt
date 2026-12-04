/**
 * Now / Soon / Later, one ranked list (4 Dec 2026 decision: option B of
 * plan section 2). Tasks, assets, people and organizations are each
 * shown as one list ordered Now → Soon → Later, every card marked on its
 * left edge: full colour for Now, half for Soon, faint for Later. There
 * are no tabs or section headers, so Soon and Later are never hidden
 * behind a choice. Done sits apart, behind "Show done".
 *
 * An empty or unknown stage reads as Now, so records made before a
 * stage existed (people and organizations before wave 19) start at the
 * top.
 */

/** @typedef {'now'|'soon'|'later'|'done'} Stage */

/** @type {{ key: Stage, label: string }[]} */
export const STAGES = [
	{ key: 'now', label: 'Now' },
	{ key: 'soon', label: 'Soon' },
	{ key: 'later', label: 'Later' },
	{ key: 'done', label: 'Done' }
];

const KEYS = STAGES.map((s) => s.key);

/**
 * @param {unknown} v
 * @returns {Stage}
 */
export const stageKey = (v) => (KEYS.includes(/** @type {any} */ (v)) ? /** @type {Stage} */ (v) : 'now');

/** @param {unknown} v */
export const stageLabelOf = (v) => STAGES.find((s) => s.key === stageKey(v))?.label ?? 'Now';

/** @param {unknown} v Now 0, Soon 1, Later 2, Done 3 */
export const stageRank = (v) => KEYS.indexOf(stageKey(v));

/**
 * The list in stage order, keeping each stage's own order (a stable
 * sort), with Done taken out and counted.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => unknown} stageOf
 * @returns {{ open: T[], done: T[], counts: Record<Stage, number> }}
 */
export function ranked(items, stageOf) {
	/** @type {Record<Stage, number>} */
	const counts = { now: 0, soon: 0, later: 0, done: 0 };
	const withRank = items.map((item, i) => {
		const s = stageKey(stageOf(item));
		counts[s] += 1;
		return { item, i, r: stageRank(s) };
	});
	withRank.sort((a, b) => a.r - b.r || a.i - b.i);
	return {
		open: withRank.filter((x) => x.r < 3).map((x) => x.item),
		done: withRank.filter((x) => x.r === 3).map((x) => x.item),
		counts
	};
}

/** How strongly a card's left edge shows its stage, as a percentage of its tone. */
/** @param {unknown} v */
export const stageStrength = (v) => ({ now: 100, soon: 55, later: 25, done: 12 })[stageKey(v)];

/**
 * The --edge-ink for a card in this stage: its tone, faded by stage.
 * @param {unknown} v
 * @param {string} ink a CSS colour, e.g. var(--tone-cool)
 */
export const stageEdge = (v, ink) => `color-mix(in srgb, ${ink} ${stageStrength(v)}%, transparent)`;

/** "Now 4 · Soon 2 · Later 7" — the counts above a ranked list; empty stages left out. */
/** @param {Record<Stage, number>} counts */
export const stageSummary = (counts) =>
	STAGES.filter((s) => s.key !== 'done' && counts[s.key])
		.map((s) => `${s.label} ${counts[s.key]}`)
		.join(' · ');
