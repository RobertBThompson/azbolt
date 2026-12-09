/**
 * Carry-forward measurement rules (docs/lip/README.md):
 * - coverage below 40% renders Provisional;
 * - a contested measurement renders as a range, never a point;
 * - opposing support / pressure weights are never averaged into Center.
 */

export const PROVISIONAL_BELOW = 40;

/**
 * @param {number | null | undefined} coverage  0-100, or absent.
 * Absent coverage is "not reported", not provisional; the seed data
 * carries no coverage yet.
 */
export function isProvisional(coverage) {
	return typeof coverage === 'number' && coverage < PROVISIONAL_BELOW;
}

/**
 * How one axis should be displayed.
 * @param {number} value
 * @param {[number, number] | null | undefined} range
 * @returns {{ kind: 'point', value: number } | { kind: 'range', low: number, high: number }}
 */
export function axisDisplay(value, range) {
	if (range && Number.isFinite(range[0]) && Number.isFinite(range[1]) && range[0] !== range[1]) {
		const low = Math.min(range[0], range[1]);
		const high = Math.max(range[0], range[1]);
		return { kind: 'range', low, high };
	}
	return { kind: 'point', value };
}

/**
 * Two-directional weights stay two numbers. 82 left + 74 right is high
 * involvement both ways, not Center. Returns both sides untouched plus a
 * flag for "high both ways"; there is deliberately no net or mean.
 * @param {{ left: number, right: number } | null | undefined} w
 * @param {number} [high]
 */
export function twoWay(w, high = 50) {
	if (!w) return null;
	return { left: w.left, right: w.right, bothHigh: w.left >= high && w.right >= high };
}
