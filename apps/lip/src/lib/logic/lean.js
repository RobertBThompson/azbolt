/**
 * Lean words, bins and the -100..+100 → percent mapping used by the
 * compass and the score tracks. Thresholds are the mockup's.
 */

/** @typedef {'L' | 'CL' | 'C' | 'CR' | 'R'} Bin */

/** Bin boundaries on the -100..+100 scale. */
export const THRESHOLDS = { left: -34, leanLeft: -12, leanRight: 12, right: 34 };

/**
 * The bin a value falls in. Boundaries match leanWord exactly.
 * @param {number} v
 * @returns {Bin}
 */
export function binOf(v) {
	if (v <= THRESHOLDS.left) return 'L';
	if (v <= THRESHOLDS.leanLeft) return 'CL';
	if (v < THRESHOLDS.leanRight) return 'C';
	if (v < THRESHOLDS.right) return 'CR';
	return 'R';
}

/** @type {Record<Bin, string>} */
const WORDS = { L: 'Left', CL: 'leans Left', C: 'Center', CR: 'leans Right', R: 'Right' };

/** @param {number} v */
export function leanWord(v) {
	return WORDS[binOf(v)];
}

/** "+22", "-8", "0". @param {number} v */
export function signed(v) {
	return (v > 0 ? '+' : '') + v;
}

/**
 * -100..+100 → 0..100 (% across the compass or track).
 * @param {number} v
 */
export function toPct(v) {
	return (v + 100) / 2;
}

/**
 * Geometry and tone for a score track: the fill runs from centre to the value.
 * @param {number} v
 */
export function scoreFill(v) {
	const pct = toPct(v);
	return {
		pct,
		left: v < 0 ? pct : 50,
		width: Math.abs(v) / 2,
		color: v < 0 ? 'var(--teal-bright)' : v > 0 ? 'var(--orange)' : 'var(--muted)'
	};
}

/**
 * Avatar initials, as the mockup computes them ("The Whole Story" → "WS").
 * @param {string} name
 */
export function initials(name) {
	return name
		.replace(/^(The |SB-\d+ · )/, '')
		.split(' ')
		.map((w) => w[0])
		.slice(0, 2)
		.join('');
}

/** "SB-214 · Rent Stability Act" → "SB-214" for compass labels. @param {string} name */
export function shortName(name) {
	return name.split(' · ')[0];
}
