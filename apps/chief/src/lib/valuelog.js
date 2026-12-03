/**
 * The value log (wave 14). An asset's value is not typed over: every
 * change is a line in a log, and the current value is the latest line.
 *
 * A line has an amount (the new value), a date, an optional reason, and,
 * when a task caused it, that task, the organization that did the work
 * (the contribution) and the organization credited (the endeavor's own,
 * who gets the value). Values can go down: a re-score is just a lower
 * line. Tokens and dollars are both kept in whole hundredths, and tokens
 * never reach the money totals (assets.js isMoneyUnit).
 *
 * A task can carry an expected effect on its asset ("+1 token"). When it
 * is done, one tap writes it to the log.
 */

import { assetOf, isMoneyUnit, money, unitName } from './assets.js';
import { stateOf } from './tasks.js';

/**
 * @typedef {{
 *   id: string, day: string, value: number, change: number|null, reason: string,
 *   task: string|null, doneBy: string|null, creditOrg: string|null
 * }} LogLine
 */

/**
 * Valuation rows as log lines, newest first, each with its change from the
 * line before it (none for the first).
 * @param {Record<string, any>[]} rows `valuations` rows of one asset
 * @returns {LogLine[]}
 */
export function valueLog(rows) {
	const lines = rows
		.map((r) => ({
			id: String(r.id),
			day: String(r.as_of ?? '').slice(0, 10),
			created: String(r.created ?? ''),
			value: typeof r.amount_cents === 'number' ? r.amount_cents / 100 : NaN,
			reason: String(r.reason ?? ''),
			task: r.task ? String(r.task) : null,
			doneBy: r.done_by ? String(r.done_by) : null,
			creditOrg: r.credit_org ? String(r.credit_org) : null
		}))
		.filter((l) => !Number.isNaN(l.value))
		.sort((a, b) => (a.day === b.day ? a.created.localeCompare(b.created) : a.day.localeCompare(b.day)));
	return lines
		.map((l, i) => ({
			id: l.id,
			day: l.day,
			value: l.value,
			change: i === 0 ? null : Math.round((l.value - lines[i - 1].value) * 100) / 100,
			reason: l.reason,
			task: l.task,
			doneBy: l.doneBy,
			creditOrg: l.creditOrg
		}))
		.reverse();
}

/**
 * A signed change in an asset's own unit: "+1 token", "−2 tokens", "+$50".
 * @param {number} n
 * @param {{ unit?: string }|null|undefined} asset
 */
export function changeLabel(n, asset) {
	const sign = n < 0 ? '−' : '+';
	const abs = Math.abs(n);
	if (!asset || isMoneyUnit(asset)) return `${sign}${money(abs)}`;
	const shown = Number(abs.toFixed(2));
	return `${sign}${shown.toLocaleString('en-US')} ${unitName(asset.unit, shown)}`;
}

/**
 * Reads what a person typed as a signed amount ("+1", "-2.5", "3"). Null
 * for blank, NaN for something that is not a number.
 * @param {string} v
 */
export function parseEffect(v) {
	const s = String(v ?? '').replace(/[,$\s]/g, '').replace('−', '-');
	if (s === '') return null;
	const n = Number(s);
	return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

/**
 * A value after a change by a signed amount ("Change by −2"): never below
 * nothing, kept in whole hundredths.
 * @param {number|null|undefined} from
 * @param {number} by
 */
export function changedBy(from, by) {
	return Math.max(0, Math.round(((from ?? 0) + by) * 100) / 100);
}

/**
 * The effect a done task still has to write to the log, or null: it has
 * one, it is done, it has not been recorded or left out, and its asset is
 * still there. `anyway` counts one that was left out, to record it after
 * all.
 * @param {import('./tasks.js').Task} t
 * @param {import('./assets.js').Book} book
 * @param {boolean} [anyway]
 * @returns {{ asset: string, name: string, effect: number, from: number, to: number, label: string }|null}
 */
export function pendingEffect(t, book, anyway = false) {
	if (!t.effect || t.effectDone || !t.asset || stateOf(t) !== 'done') return null;
	if (t.effectSkipped && !anyway) return null;
	const a = assetOf(t.asset, book);
	if (!a) return null;
	const from = a.value ?? 0;
	// A value cannot go below nothing.
	const to = Math.max(0, Math.round((from + t.effect) * 100) / 100);
	return { asset: t.asset, name: a.name, effect: t.effect, from, to, label: changeLabel(t.effect, a) };
}

/**
 * The words for a log line's cause: "the task · for the organization
 * · by the one that did it", leaving out what is missing or the same.
 * @param {LogLine} l
 * @param {Record<string, { name?: string }>} orgs
 */
export function causeLine(l, orgs) {
	const name = (/** @type {string|null} */ id) => (id && orgs[id]?.name) || '';
	const credit = name(l.creditOrg);
	const by = l.doneBy && l.doneBy !== l.creditOrg ? name(l.doneBy) : '';
	const who = l.doneBy && l.doneBy === l.creditOrg ? `by ${credit}` : '';
	return [l.reason || (l.change === null ? 'Starting value' : 'Valued'), credit && !who ? `for ${credit}` : '', by ? `by ${by}` : '', who]
		.filter(Boolean)
		.join(' · ');
}
