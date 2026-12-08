/**
 * Bulk Import staging (Homepage spec §8.2, §8.4). Pure.
 *
 * Rows start blank. Each has a draft id that never changes and the
 * record id it will be created with, made up front, so sending a row
 * again after a lost answer finds the record already made instead of
 * making a second. Reading and checking the cells is the CSV importer's
 * (csv-import.js: the same columns, relation lookups by name, and
 * "already there" / "repeated" checks), so the two agree.
 */
import { buildRows, matchColumns, parseCsv, specOf, toCsv } from '../csv-import.js';
import { newRecordId } from '../outbox.js';

/** The collections Bulk Import makes records in, in the order they depend on each other. */
export const IMPORT_KEYS = ['people', 'organizations', 'asset_categories', 'assets', 'endeavors', 'tasks'];
export const importSpecs = () =>
	IMPORT_KEYS.map((k) => specOf(k)).filter((s) => s !== null).map((s) => /** @type {import('../csv-import.js').Spec} */ (s));

/**
 * @typedef {{ rid: string, id: string, cells: Record<string, string>, made?: string, failed?: string }} Row
 *   `rid` the draft row's own id; `id` the record id it will be made with;
 *   `made` the record's id once it is; `failed` why it was not.
 * @typedef {ReturnType<typeof buildRows>['rows'][number]} Built
 */

let seq = 0;
/** @param {() => string} [makeId] @returns {Row} */
export const blankRow = (makeId = newRecordId) => ({ rid: `r${Date.now().toString(36)}${(seq++).toString(36)}`, id: makeId(), cells: {} });

/** @param {number} n @param {() => string} [makeId] */
export const blankRows = (n, makeId) => Array.from({ length: n }, () => blankRow(makeId));

/** The columns to start with: required ones, then the ones most rows use. @param {import('../csv-import.js').Spec} spec */
export function startColumns(spec) {
	const common = new Set(['Name', 'First name', 'Last name', 'Category', 'Organization', 'Type', 'Stage', 'Due date', 'Value', 'Email', 'Phone', 'Asset']);
	return spec.cols.filter((c) => c.required || common.has(c.header)).map((c) => c.header);
}

/** @param {Row} r @param {string[]} headers */
export const isEmpty = (r, headers) => headers.every((h) => !String(r.cells[h] ?? '').trim());

/**
 * Pastes a block of cells (tabs between cells, lines between rows, as a
 * spreadsheet copies them) starting at one cell, adding rows as needed.
 * @param {Row[]} rows
 * @param {string[]} headers the columns in view, in order
 * @param {number} atRow
 * @param {number} atCol
 * @param {string} text
 * @param {() => string} [makeId]
 * @returns {Row[]}
 */
export function pasteBlock(rows, headers, atRow, atCol, text, makeId) {
	const table = parseCsv(text);
	const out = rows.map((r) => ({ ...r, cells: { ...r.cells } }));
	table.forEach((line, i) => {
		while (out.length <= atRow + i) out.push(blankRow(makeId));
		const row = out[atRow + i];
		if (row.made) return;
		line.forEach((cell, j) => {
			const h = headers[atCol + j];
			if (h) row.cells[h] = cell;
		});
	});
	return out;
}

/**
 * A file (or pasted block with a header line) as rows, by its headers.
 * `mapping` says, for each of its headers, which column it fills ('' to
 * leave it out); by default the importer's own header matching.
 * @param {import('../csv-import.js').Spec} spec
 * @param {string} text
 * @param {string[]} [mapping]
 * @param {() => string} [makeId]
 */
export function fromTable(spec, text, mapping, makeId) {
	const [headers = [], ...body] = parseCsv(text);
	const m = matchColumns(spec, headers);
	const map = mapping ?? m.cols.map((c) => c?.header ?? '');
	const rows = body
		.filter((line) => !String(line[0] ?? '').startsWith('#'))
		.map((line) => {
			const r = blankRow(makeId);
			headers.forEach((_, i) => {
				if (map[i]) r.cells[map[i]] = line[i] ?? '';
			});
			return r;
		});
	return { fileHeaders: headers, mapping: map, rows, used: [...new Set(map.filter(Boolean))] };
}

/**
 * Checks the rows that have anything in them. Each row's result is by its
 * draft id; empty rows are counted and left alone.
 * @param {import('../csv-import.js').Spec} spec
 * @param {string[]} headers
 * @param {Row[]} rows
 * @param {import('../csv-import.js').Lookups} lookups
 */
export function check(spec, headers, rows, lookups) {
	const live = rows.filter((r) => !r.made && !isEmpty(r, headers));
	const built = buildRows(spec, [headers, ...live.map((r) => headers.map((h) => String(r.cells[h] ?? '')))], lookups, { skipExisting: true });
	/** @type {Record<string, Built>} */
	const byRow = {};
	live.forEach((r, i) => {
		const b = built.rows[i];
		if (b) byRow[r.rid] = { ...b, payload: { ...b.payload, id: r.id } };
	});
	const results = Object.values(byRow);
	return {
		fatal: built.fatal,
		byRow,
		ready: results.filter((b) => b.status === 'ok').length,
		problems: results.filter((b) => b.status === 'error').length,
		duplicates: results.filter((b) => b.status === 'duplicate').length,
		empty: rows.filter((r) => !r.made && isEmpty(r, headers)).length,
		made: rows.filter((r) => r.made).length
	};
}

/**
 * The rows that did not go in, as a CSV to fix and bring back: the same
 * columns, and why, last.
 * @param {string[]} headers
 * @param {Row[]} rows
 * @param {Record<string, Built>} byRow
 */
export function rejectsCsv(headers, rows, byRow) {
	const bad = rows.filter((r) => !r.made && (r.failed || (byRow[r.rid] && byRow[r.rid].status !== 'ok')));
	const why = (/** @type {Row} */ r) => r.failed || [...(byRow[r.rid]?.errors ?? []), byRow[r.rid]?.reason ?? ''].filter(Boolean).join(' ');
	return toCsv([[...headers, 'Problem'], ...bad.map((r) => [...headers.map((h) => String(r.cells[h] ?? '')), why(r)])]);
}
