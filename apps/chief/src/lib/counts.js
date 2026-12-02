/**
 * Counts and rates (stakes and sight, step 4).
 *
 * Robert, 2 Dec: "We want metrics, but also I don't think we want so
 * many metrics that don't speak to each other in math." So every value
 * is in dollars, and an asset may also be counted in its own unit with
 * a rate: Household Goodwill in tokens, 1 token = $100. The count is
 * how it is seen day to day; count × rate is the value that adds up
 * with everything else.
 *
 * A count with no rate is only a count: its value is still given in
 * dollars, by hand, and the screen says a rate would tie the two.
 *
 * Rates are in cents and need not be whole cents: a point can be worth
 * a tenth of a cent. Counts need not be whole either: 2.5 hours.
 */

/**
 * A unit for a count: "1 token", "6 tokens", "2 boxes", "3 bodies".
 * The unit is asked for as one ("What is one called?"). A unit already
 * ending in a single s is taken as already plural.
 * @param {string} unit
 * @param {number} n
 */
export function plural(unit, n) {
	const u = unit.trim();
	if (!u || n === 1) return u;
	if (/[^s]s$/i.test(u)) return u;
	if (/(ss|x|z|ch|sh)$/i.test(u)) return `${u}es`;
	if (/[^aeiou]y$/i.test(u)) return `${u.slice(0, -1)}ies`;
	return `${u}s`;
}

/** A count as people write it: "1,250", "2.5". @param {number} n */
export const countText = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

/** "6 tokens". @param {number} n @param {string} unit */
export const countLine = (n, unit) => `${countText(n)} ${plural(unit, n)}`;

/**
 * Dollars for a rate, which may be a fraction of a cent: "$100",
 * "$2.50", "$0.001".
 * @param {number} cents
 */
export function rateMoney(cents) {
	const d = cents / 100;
	const whole = Number.isInteger(d);
	return `$${d.toLocaleString('en-US', {
		minimumFractionDigits: whole ? 0 : 2,
		maximumFractionDigits: whole ? 0 : 4
	})}`;
}

/** "$100 a token", "$2.50 an hour". @param {number} cents @param {string} unit */
export const rateLine = (cents, unit) =>
	`${rateMoney(cents)} ${/^([aeiou]|hour|honou?r|heir)/i.test(unit.trim()) ? 'an' : 'a'} ${unit.trim()}`;

/**
 * What a count is worth at a rate, in whole cents.
 * @param {number} count
 * @param {number} rate  cents for one
 */
export const worthOf = (count, rate) => Math.round(count * rate);

/**
 * A typed count, or null when it is not one: figures, commas allowed,
 * zero or more.
 * @param {string} text
 */
export function readCount(text) {
	const t = String(text ?? '')
		.replace(/,/g, '')
		.trim();
	if (!/^\d*\.?\d+$/.test(t)) return null;
	const n = Number(t);
	return Number.isFinite(n) && n >= 0 ? n : null;
}

/**
 * A typed rate in dollars, as cents, or null: "$100", "2.50", "0.001".
 * Kept to a ten-thousandth of a cent, so a fraction of a cent is not
 * rounded away the way an amount of money is.
 * @param {string} text
 */
export function readRate(text) {
	const d = readCount(String(text ?? '').replace(/[$\s]/g, ''));
	return d === null ? null : Math.round(d * 100 * 10_000) / 10_000;
}

/**
 * @param {{ countUnit?: string, rate?: number|null }} a
 * @returns {boolean} whether the asset is counted in its own unit
 */
export const isCounted = (a) => !!a.countUnit;

/**
 * Whether its count sets its value: counted, and given a rate.
 * @param {{ countUnit?: string, rate?: number|null }} a
 */
export const isRated = (a) => !!a.countUnit && (a.rate ?? 0) > 0;

/**
 * How a counted asset reads on its page: "6 tokens at $100 a token".
 * @param {{ countUnit?: string, rate?: number|null, count?: number|null }} a
 */
export function countedLine(a) {
	if (!a.countUnit) return '';
	const n = countLine(a.count ?? 0, a.countUnit);
	return isRated(a) ? `${n} at ${rateLine(/** @type {number} */ (a.rate), a.countUnit)}` : n;
}
