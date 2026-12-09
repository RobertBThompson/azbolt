/**
 * One way to show a calendar day: "Dec 20, 2026" (audit, 9 Dec 2026).
 *
 * Stored values stay as they are (YYYY-MM-DD, or PocketBase's
 * "YYYY-MM-DD 00:00:00.000Z"), and so do the values of date inputs. Only
 * what a person reads goes through here. The month is always the short
 * English one, so the wording does not change with the browser's locale.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * A day from a Date, a YYYY-MM-DD string or a PocketBase datetime, read as
 * a local calendar day (never shifted by the time zone). Null if it is not one.
 * @param {Date|string|null|undefined} value
 * @returns {Date|null}
 */
function dayOf(value) {
	if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/.exec(String(value ?? '').trim());
	if (!m) return null;
	const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
	// Rejects 2026-02-31 and the like, which Date would roll into March.
	return d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]) ? d : null;
}

/**
 * "Dec 20, 2026". Empty when there is no date; text that is not a date
 * (like "No date yet") comes back as it is.
 * @param {Date|string|null|undefined} value
 */
export function formatDay(value) {
	const d = dayOf(value);
	if (d) return MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear();
	return value instanceof Date || value === null || value === undefined ? '' : String(value);
}

/**
 * A phrase that may hold a stored day, with each day shown the one way:
 * "Due 2026-12-20" and "Due Sun Dec 20 2026" both become "Due Dec 20, 2026".
 * Anything else in the text is left alone.
 * @param {string|null|undefined} text
 */
export function showDays(text) {
	if (!text) return '';
	return String(text)
		.replace(/\b\d{4}-\d{2}-\d{2}\b/g, (iso) => {
			const d = dayOf(iso);
			return d ? formatDay(d) : iso;
		})
		.replace(/\b(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat) ([A-Z][a-z]{2}) (\d{1,2}) (\d{4})\b/g, (all, mon, day, year) => {
			const i = MONTHS.indexOf(mon);
			return i < 0 ? all : MONTHS[i] + ' ' + Number(day) + ', ' + year;
		});
}
