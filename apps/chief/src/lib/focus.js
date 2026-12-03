/**
 * Sphere focus (decision 10).
 *
 * Switching sphere is a focus, not blinders. The focused sphere has full
 * weight. The Chief says how close each pair of spheres is — 50%, 25% or
 * not at all — and a pair works both ways. In a focus:
 *
 *   · records in the focused sphere show at full weight, first;
 *   · records in an overlapping sphere show dimmer and smaller, the
 *     dimness following the overlap, after the focused ones;
 *   · records only in spheres with no overlap are hidden.
 *
 * All life shows everything equally. A record placed in no sphere is in
 * All life, which is every sphere at once (spheres.js), so it shows at
 * full weight in any focus rather than vanishing.
 *
 * Nothing here is stored but the pairs (`sphere_overlaps`, one row per
 * pair, 50 or 25; no row means no overlap).
 *
 * @typedef {50|25} Level
 * @typedef {{ a: string, b: string, overlap: Level }} Overlap
 * @typedef {{ weight: number, opacity: number, scale: number }} Look
 */

/** The levels a Chief can pick, strongest first. 0 is "none". */
export const LEVELS = /** @type {const} */ ([50, 25, 0]);

/**
 * Sample pairs for the prototype's spheres, until spheres are records.
 * @type {Overlap[]}
 */
export const SAMPLE_OVERLAPS = [
	{ a: 'family', b: 'spouse', overlap: 50 },
	{ a: 'family', b: 'children', overlap: 50 },
	{ a: 'spouse', b: 'children', overlap: 25 },
	{ a: 'business', b: 'career', overlap: 50 },
	{ a: 'family', b: 'church', overlap: 25 },
	{ a: 'career', b: 'hobby', overlap: 25 }
];

/** @param {string} a @param {string} b */
const samePair = (a, b) => (/** @type {Overlap} */ o) =>
	(o.a === a && o.b === b) || (o.a === b && o.b === a);

/**
 * How close two spheres are, as a percentage: 100 for the same sphere,
 * 50 or 25 when the Chief set it, 0 otherwise.
 * @param {string} a
 * @param {string} b
 * @param {Overlap[]} overlaps
 * @returns {number}
 */
export function overlapOf(a, b, overlaps) {
	if (a === b) return 100;
	return overlaps.find(samePair(a, b))?.overlap ?? 0;
}

/**
 * A copy of the pairs with one pair set to 50, 25, or removed (0). The
 * pair is the same whichever way round it is given, and a sphere is not
 * paired with itself.
 * @param {Overlap[]} overlaps
 * @param {string} a
 * @param {string} b
 * @param {number} level 50, 25 or 0
 * @returns {Overlap[]}
 */
export function setOverlap(overlaps, a, b, level) {
	if (a === b) throw new Error('A sphere does not overlap itself.');
	if (level !== 50 && level !== 25 && level !== 0) throw new Error(`Not an overlap: ${level}`);
	const rest = overlaps.filter((o) => !samePair(a, b)(o));
	return level ? [...rest, { a, b, overlap: /** @type {Level} */ (level) }] : rest;
}

/**
 * The weight, 0 to 1, of a record in these spheres under a focus: its
 * closest sphere wins. 1 under All life, and 1 for a record in no
 * sphere (All life).
 * @param {string[]} keys the record's spheres
 * @param {string} focus a sphere key, or 'all'
 * @param {Overlap[]} overlaps
 */
export function weightOf(keys, focus, overlaps) {
	if (focus === 'all' || !keys.length || keys.includes('all')) return 1;
	return Math.max(...keys.map((k) => overlapOf(k, focus, overlaps))) / 100;
}

/**
 * How a weight is drawn: full, or dimmer and smaller in step with it.
 * Never fainter than 0.4, so a 25% record can still be read.
 * @param {number} weight
 * @returns {Look}
 */
export function lookOf(weight) {
	if (weight >= 1) return { weight: 1, opacity: 1, scale: 1 };
	return {
		weight,
		opacity: Math.round((0.4 + 0.6 * weight) * 100) / 100,
		scale: Math.round((0.88 + 0.12 * weight) * 100) / 100
	};
}

/**
 * A list seen through a focus: hidden ones dropped, the rest ordered by
 * weight (focused first) and otherwise left in their own order, each
 * with how to draw it.
 * @template T
 * @param {T[]} list
 * @param {(item: T) => string[]} spheresOf
 * @param {string} focus
 * @param {Overlap[]} overlaps
 * @returns {{ item: T, look: Look }[]}
 */
export function focusView(list, spheresOf, focus, overlaps) {
	return list
		.map((item, i) => ({ item, i, look: lookOf(weightOf(spheresOf(item), focus, overlaps)) }))
		.filter((r) => r.look.weight > 0)
		.sort((x, y) => y.look.weight - x.look.weight || x.i - y.i)
		.map(({ item, look }) => ({ item, look }));
}

/**
 * The other spheres as seen from a focus: each with its overlap, closest
 * first. What the switcher lists under "How close is…".
 * @param {string} focus
 * @param {string[]} all sphere keys, 'all' excluded
 * @param {Overlap[]} overlaps
 */
export function neighbours(focus, all, overlaps) {
	return all
		.filter((k) => k !== focus && k !== 'all')
		.map((k) => ({ key: k, overlap: overlapOf(k, focus, overlaps) }))
		.sort((x, y) => y.overlap - x.overlap);
}

/**
 * The headline under a focus: the focused sphere's own total, with each
 * overlap level's total beside it, never blended in. Hidden records add
 * nothing. Under All life everything is in `focused`.
 * @template T
 * @param {T[]} list
 * @param {(item: T) => string[]} spheresOf
 * @param {(item: T) => number|null} valueOf null for no value: left out
 * @param {string} focus
 * @param {Overlap[]} overlaps
 * @returns {{ focused: number, beside: { level: Level, total: number }[] }}
 */
export function focusTotals(list, spheresOf, valueOf, focus, overlaps) {
	let focused = 0;
	/** @type {Record<number, number>} */
	const by = { 50: 0, 25: 0 };
	for (const item of list) {
		const v = valueOf(item);
		if (typeof v !== 'number' || !Number.isFinite(v)) continue;
		const w = weightOf(spheresOf(item), focus, overlaps);
		if (w >= 1) focused += v;
		else if (w > 0) by[w * 100 >= 50 ? 50 : 25] += v;
	}
	return {
		focused,
		beside: /** @type {Level[]} */ ([50, 25])
			.filter((l) => by[l])
			.map((level) => ({ level, total: by[level] }))
	};
}
