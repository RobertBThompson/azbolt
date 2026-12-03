/**
 * Helpers for typed form fields: money with a $ prefix, percents, and
 * a loose parse that allows zero (an opening balance may be 0).
 */

/**
 * @param {string} text
 * @returns {{ ok: true, value: number }|{ ok: false, reason: string }}
 */
export function parseMoneyInput(text) {
	const s = String(text ?? '')
		.trim()
		.replace(/^\$/, '')
		.replace(/,/g, '');
	if (!s) return { ok: false, reason: 'Enter an amount.' };
	if (!/^\d*(\.\d*)?$/.test(s) || s === '.')
		return { ok: false, reason: 'Use numbers only, like 1240.50.' };
	if (/\.\d{3,}$/.test(s)) return { ok: false, reason: 'Use at most two decimals, like 1240.50.' };
	const value = Number(s);
	if (!Number.isFinite(value)) return { ok: false, reason: 'Use numbers only, like 1240.50.' };
	if (value < 0) return { ok: false, reason: 'The amount cannot be negative.' };
	return { ok: true, value };
}

/**
 * @param {string} text
 */
export function formatMoneyInput(text) {
	const parsed = parseMoneyInput(text);
	if (!parsed.ok) return text;
	const { value } = parsed;
	const frac = !Number.isInteger(value);
	return value.toLocaleString('en-US', {
		minimumFractionDigits: frac ? 2 : 0,
		maximumFractionDigits: 2
	});
}

/** Today's date as YYYY-MM-DD, for date fields. */
export function todayISO(d = new Date()) {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * @param {string} text
 * @returns {{ ok: true, value: number }|{ ok: false, reason: string }}
 */
export function parsePercentInput(text) {
	const s = String(text ?? '')
		.trim()
		.replace(/%/g, '')
		.replace(/,/g, '');
	if (!s) return { ok: true, value: 0 };
	const value = Number(s);
	if (!Number.isFinite(value) || value < 0 || value > 100)
		return { ok: false, reason: 'A percentage from 0 to 100, or leave it blank.' };
	return { ok: true, value };
}
