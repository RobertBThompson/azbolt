/**
 * Bulk import (temporary): fill records from Excel CSV files.
 *
 * One spec per collection the user types data into. Each says which
 * columns a CSV may have, how to read them (Excel's quirks included), and
 * how relations are written: by the human name of the record they point at
 * ("Household Group", "Family"), never by id. Everything here is pure: the
 * page reads the files and talks to PocketBase, this file turns text into
 * validated rows and, with the two functions it is handed, into records.
 *
 * The older importer (/import) was removed on 9 Dec 2026. This file stays:
 * the bulk import and bulk edits under Settings read CSV with it.
 */

import { ORG_TYPES, KIND_OF_CODE } from './orgtypes.js';
import { PLAN_SECTIONS } from './plans.js';
import { ASSET_CATEGORIES, slug } from './assets.js';

/* ── Reading text ───────────────────────────────────────────────────── */

/** @param {unknown} s */
export const norm = (s) => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
/** Letters and digits only, for matching headers and choices. @param {unknown} s */
const flatKey = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/**
 * The separator Excel used: a comma, or a semicolon or tab in some
 * regions. Decided from the first line, outside quotes.
 * @param {string} text
 */
export function detectDelimiter(text) {
	let inQ = false;
	const count = { ',': 0, ';': 0, '\t': 0 };
	for (const ch of text) {
		if (ch === '"') inQ = !inQ;
		else if (!inQ && (ch === '\n' || ch === '\r')) break;
		else if (!inQ && ch in count) count[/** @type {',' | ';' | '\t'} */ (ch)] += 1;
	}
	if (count['\t'] > count[','] && count['\t'] >= count[';']) return '\t';
	if (count[';'] > count[',']) return ';';
	return ',';
}

/**
 * CSV text as rows of cells. Handles a UTF-8 byte-order mark, CRLF, LF or
 * CR line ends, quoted cells holding commas, quotes ("" is one quote) and
 * line breaks. Rows with every cell empty are dropped.
 * @param {string} input
 * @returns {string[][]}
 */
export function parseCsv(input) {
	const text = String(input ?? '').replace(/^\uFEFF/, '');
	const sep = detectDelimiter(text);
	/** @type {string[][]} */
	const rows = [];
	/** @type {string[]} */
	let row = [];
	let cell = '';
	let inQ = false;
	let wasQuoted = false;
	const endCell = () => {
		row.push(wasQuoted ? cell : cell.trim());
		cell = '';
		wasQuoted = false;
	};
	const endRow = () => {
		endCell();
		if (row.some((c) => c.trim() !== '')) rows.push(row.map((c) => c.trim()));
		row = [];
	};
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		if (inQ) {
			if (ch === '"') {
				if (text[i + 1] === '"') {
					cell += '"';
					i += 1;
				} else inQ = false;
			} else if (ch === '\r') {
				if (text[i + 1] === '\n') i += 1;
				cell += '\n';
			} else cell += ch;
		} else if (ch === '"' && cell.trim() === '') {
			inQ = true;
			wasQuoted = true;
			cell = '';
		} else if (ch === sep) endCell();
		else if (ch === '\r') {
			if (text[i + 1] === '\n') i += 1;
			endRow();
		} else if (ch === '\n') endRow();
		else cell += ch;
	}
	if (cell !== '' || row.length) endRow();
	return rows;
}

/**
 * CSV text from rows: cells with a comma, quote or line break are quoted.
 * @param {string[][]} rows
 */
export const toCsv = (rows) =>
	rows
		.map((r) => r.map((c) => (/[",\r\n;]/.test(c) || /^\s|\s$/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(','))
		.join('\r\n') + '\r\n';

/**
 * A number as typed in Excel: "$1,234.50", "(500)", "12%", "-3". Null when
 * blank, NaN when it is not a number.
 * @param {string} s
 * @returns {number|null}
 */
export function parseNumber(s) {
	let t = String(s ?? '').trim();
	if (!t) return null;
	let neg = false;
	if (/^\(.*\)$/.test(t)) {
		neg = true;
		t = t.slice(1, -1);
	}
	t = t.replace(/[$€£\s%]/g, '');
	if (t.startsWith('-')) {
		neg = !neg;
		t = t.slice(1);
	} else if (t.startsWith('+')) t = t.slice(1);
	if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
	if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
	const n = Number(t);
	return neg ? -n : n;
}

/** Dollars as whole cents, without float drift. @param {number} n */
export const toCents = (n) => Math.round(Math.round(n * 1e6) / 1e4);

/**
 * Yes/no as people type them. Null when blank, undefined when unclear.
 * @param {string} s
 * @returns {boolean|null|undefined}
 */
export function parseBool(s) {
	const t = norm(s);
	if (!t) return null;
	if (['yes', 'y', 'true', 't', '1', 'x', '✓', 'on'].includes(t)) return true;
	if (['no', 'n', 'false', 'f', '0', 'off'].includes(t)) return false;
	return undefined;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * @param {number} y
 * @param {number} m 1 to 12
 * @param {number} d
 * @returns {Date|null}
 */
function real(y, m, d) {
	if (y < 100) y += y < 70 ? 2000 : 1900;
	const dt = new Date(y, m - 1, d);
	return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
}

/**
 * A date as Excel writes it: 2026-12-02, 12/2/2026 (month first, unless
 * the first number can only be a day), 2-Dec-2026, Dec 2, 2026, "today", or
 * a bare Excel serial number. Null when blank, undefined when not a date.
 * @param {string} s
 * @param {Date} [now]
 * @returns {Date|null|undefined}
 */
export function parseDate(s, now = new Date()) {
	const t = String(s ?? '').trim();
	if (!t) return null;
	if (/^today$/i.test(t)) return new Date(now.getFullYear(), now.getMonth(), now.getDate());
	let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T ].*)?$/.exec(t);
	if (m) return real(+m[1], +m[2], +m[3]) ?? undefined;
	m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:\s.*)?$/.exec(t);
	if (m) {
		const a = +m[1];
		const b = +m[2];
		return (a > 12 && b <= 12 ? real(+m[3], b, a) : real(+m[3], a, b)) ?? undefined;
	}
	m = /^(\d{1,2})[\s-]+([A-Za-z]{3,9})\.?,?[\s-]+(\d{2}|\d{4})$/.exec(t);
	if (m) {
		const mi = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
		return mi < 0 ? undefined : (real(+m[3], mi + 1, +m[1]) ?? undefined);
	}
	m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2}|\d{4})$/.exec(t);
	if (m) {
		const mi = MONTHS.indexOf(m[1].slice(0, 3).toLowerCase());
		return mi < 0 ? undefined : (real(+m[3], mi + 1, +m[2]) ?? undefined);
	}
	if (/^\d{5}$/.test(t) && +t > 20000 && +t < 80000) {
		const d = new Date(Date.UTC(1899, 11, 30) + +t * 86400000);
		return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
	}
	return undefined;
}

/** A day as PocketBase stores it. @param {Date} d */
export const pbDate = (d) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} 00:00:00.000Z`;

/* ── The specs ──────────────────────────────────────────────────────── */

/**
 * @typedef {{ value: string, label: string, aliases?: string[] }} Choice
 * @typedef {{
 *   header: string, field: string|null, type: 'text'|'email'|'int'|'number'|'money'|'date'|'bool'|'select'|'ref'|'refs',
 *   required?: boolean, help: string, example?: string, choices?: Choice[], ref?: string,
 *   self?: boolean, default?: string, aliases?: string[]
 * }} Col
 * @typedef {{ lookups: Lookups, v: Record<string, any>, payload: Record<string, any>, post: Record<string, any>,
 *   state: any, err: (m: string) => void, warn: (m: string) => void, skip: (m: string) => void }} Ctx
 * @typedef {{
 *   key: string, collection: string, label: string, hint: string, cols: Col[], nameCol?: string,
 *   dedupe: (r: Record<string, any>) => string, finish?: (c: Ctx) => void
 * }} Spec
 */

/**
 * @typedef {{ line: number, cells: string[], payload: Record<string, any>, post: Record<string, any>, errors: string[], warnings: string[], status: 'ok'|'error'|'duplicate', reason: string }} BuiltRow
 * @typedef {{ headers: string[], match: { cols: (Col|null)[], unknown: string[], duplicate: string[], missing: string[] }, rows: BuiltRow[], fatal: string }} Built
 * @typedef {{ created: { line: number, id: string }[], skipped: { line: number, reason: string }[], failed: { line: number, message: string }[], notes: { line: number, message: string }[] }} RunResult
 */

/** @param {string[]} list @returns {Choice[]} */
const plain = (list) => list.map((value) => ({ value, label: value }));
const STAGES = /** @type {Choice[]} */ ([
	{ value: 'now', label: 'Now' },
	{ value: 'soon', label: 'Soon' },
	{ value: 'later', label: 'Later' },
	{ value: 'done', label: 'Done' }
]);
const LEVELS = /** @type {Choice[]} */ ([
	{ value: 'low', label: 'Low' },
	{ value: 'medium', label: 'Medium' },
	{ value: 'high', label: 'High' }
]);
const CADENCES = /** @type {Choice[]} */ ([
	{ value: 'daily', label: 'Daily' },
	{ value: 'weekly', label: 'Weekly' },
	{ value: 'monthly', label: 'Monthly' }
]);
const ORG_CHOICES = /** @type {Choice[]} */ (
	Object.values(ORG_TYPES).map((t) => ({
		value: t.code,
		label: t.name,
		aliases: t.code === 'C' ? ['person', 'individual'] : t.code === 'B' ? ['company'] : t.code === 'CO' ? ['household', 'family', 'group', 'trust'] : t.code === 'CN' ? ['ward', 'congregation'] : []
	}))
);

/** @param {...unknown} parts */
const K = (...parts) => parts.map((p) => norm(p)).join('|');
/** @param {unknown} d */
const day = (d) => String(d ?? '').slice(0, 10);

/** @type {Spec[]} */
export const SPECS = [
	{
		key: 'spheres',
		collection: 'spheres',
		label: 'Spheres',
		hint: 'Areas of life, like Family or Business. A sub-sphere names its parent.',
		nameCol: 'Name',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'The sphere’s name.', example: 'Family' },
			{ header: 'Parent sphere', field: 'parent', type: 'ref', ref: 'spheres', self: true, help: 'Optional. Makes this a sub-sphere of another (may be a row in this file).', example: '' },
			{ header: 'Color', field: 'color', type: 'text', help: 'Optional, like #3b6fd4.' },
			{ header: 'Icon', field: 'icon', type: 'text', help: 'Optional.' },
			{ header: 'Archived', field: 'archived', type: 'bool', help: 'Yes or No.' }
		],
		dedupe: (r) => K(r.name)
	},
	{
		key: 'sphere_overlaps',
		collection: 'sphere_overlaps',
		label: 'Sphere overlaps',
		hint: 'How close two spheres are: 50% or 25%.',
		cols: [
			{ header: 'Sphere A', field: 'sphere_a', type: 'ref', ref: 'spheres', required: true, help: 'A sphere name.', example: 'Family' },
			{ header: 'Sphere B', field: 'sphere_b', type: 'ref', ref: 'spheres', required: true, help: 'Another sphere name.', example: 'Spouse' },
			{ header: 'Overlap', field: 'overlap', type: 'select', required: true, choices: [{ value: '50', label: '50%' }, { value: '25', label: '25%' }], help: '50 or 25.', example: '50' }
		],
		dedupe: (r) => [String(r.sphere_a), String(r.sphere_b)].sort().join('|'),
		finish: (c) => {
			if (c.payload.sphere_a && c.payload.sphere_a === c.payload.sphere_b) c.err('A sphere cannot overlap itself.');
		}
	},
	{
		key: 'people',
		collection: 'people',
		label: 'People',
		hint: 'Contacts. Spheres are separated by semicolons.',
		cols: [
			{ header: 'First name', field: 'first_name', type: 'text', required: true, help: 'Given name.', example: 'Anna' },
			{ header: 'Last name', field: 'last_name', type: 'text', help: 'Family name.', example: 'Lee' },
			{ header: 'Email', field: 'email', type: 'email', help: 'Optional.', example: 'anna@example.com' },
			{ header: 'Phone', field: 'phone', type: 'text', help: 'Optional.' },
			{ header: 'Role', field: 'role', type: 'text', help: 'What they do, optional.' },
			{ header: 'Relationship', field: 'relationship', type: 'text', help: 'How you know them, optional.', example: 'Friend' },
			{ header: 'Contact cadence', field: 'cadence', type: 'text', help: 'How often to be in touch, optional.' },
			{ header: 'Spheres', field: 'spheres', type: 'refs', ref: 'spheres', help: 'Sphere names separated by ;', example: 'Family; Church' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' },
			{ header: 'Archived', field: 'archived', type: 'bool', help: 'Yes or No.' }
		],
		dedupe: (r) => K(r.first_name, r.last_name)
	},
	{
		key: 'organizations',
		collection: 'organizations',
		label: 'Organizations',
		hint: 'Includes person organizations (Type: Individual, with the Person column). Mark at most one as the Chief.',
		nameCol: 'Name',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'The organization’s name.', example: 'Household Group' },
			{ header: 'Type', field: 'code', type: 'select', choices: ORG_CHOICES, default: 'Common Organization', help: 'Individual, Business, Common Organization, Common Committee, Decentralized Organization, Decentralized Branches, Project Group, Decentralized Charity or Church. Blank is Common Organization.', example: 'Business' },
			{ header: 'Spheres', field: 'spheres', type: 'refs', ref: 'spheres', help: 'Sphere names separated by ;', example: 'Family' },
			{ header: 'Person', field: 'person', type: 'ref', ref: 'people', help: 'For a person organization: the person (first and last name).', example: '' },
			{ header: 'Chief organization', field: 'is_chief', type: 'bool', help: 'Yes for your own organization. At most one.' },
			{ header: 'Divided into', field: 'stake_units', type: 'int', help: 'Optional: split into this many equal shares (like 6).', example: '' },
			{ header: 'Description', field: 'blurb', type: 'text', help: 'A line about it, optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' },
			{ header: 'Archived', field: 'archived', type: 'bool', help: 'Yes or No.' }
		],
		dedupe: (r) => K(r.name),
		finish: (c) => {
			c.payload.kind = KIND_OF_CODE[c.payload.code] ?? 'other';
		}
	},
	{
		key: 'asset_categories',
		collection: 'asset_categories',
		label: 'Asset categories',
		hint: 'Your own categories, beyond the built-in ones. Assets can also create one as they go.',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'The category name.', example: 'Musical instruments' },
			{ header: 'Retired', field: 'retired', type: 'bool', help: 'Yes to hide it from new assets.' }
		],
		dedupe: (r) => K(r.slug ?? slug(String(r.name ?? ''))),
		finish: (c) => {
			const s = slug(String(c.payload.name ?? ''));
			if (!s) return c.err('The name needs letters or numbers.');
			c.payload.slug = s;
			if (ASSET_CATEGORIES.some((x) => x.id === s)) c.skip('Already a built-in category.');
		}
	},
	{
		key: 'assets',
		collection: 'assets',
		label: 'Assets',
		hint: 'Things of value. Value and Value date make a starting line in the value log. Who owns it comes from Asset ownership.',
		nameCol: 'Name',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'The asset’s name.', example: 'Family piano' },
			{ header: 'Category', field: 'category', type: 'text', required: true, help: 'A built-in or custom category name (a new name is created). Money is Money.', example: 'Equipment' },
			{ header: 'Stage', field: 'stage', type: 'select', choices: STAGES, default: 'now', help: 'Now, Soon, Later or Done. Blank is Now.', example: 'now' },
			{ header: 'Unit', field: 'unit', type: 'text', help: 'What its value is counted in. Blank is US dollars; tokens never mix into money totals.', example: '' },
			{ header: 'Value', field: null, type: 'number', help: 'Current value in its unit (dollars unless Unit says otherwise). Optional.', example: '1200' },
			{ header: 'Value date', field: null, type: 'date', help: 'When that value was true. Blank is today.', example: '' },
			{ header: 'Description', field: 'blurb', type: 'text', help: 'A line about it, optional.' },
			{ header: 'Location', field: 'storage', type: 'text', help: 'Where it is, optional.' },
			{ header: 'Parent asset', field: 'parent', type: 'ref', ref: 'assets', self: true, help: 'Optional: the asset this is a part of (may be a row in this file).' },
			{ header: 'Counted as', field: 'value_mode', type: 'select', choices: [{ value: 'whole', label: 'Whole' }, { value: 'parts', label: 'Parts' }], help: 'Whole (default) or Parts.' },
			{ header: 'Quantity', field: 'quantity', type: 'int', help: 'How many, optional.' },
			{ header: 'Tangibility', field: 'tangibility', type: 'select', choices: plain(['Tangible', 'Intangible']), help: 'Tangible or Intangible, optional.' },
			{ header: 'Liquidity', field: 'liquidity', type: 'select', choices: plain(['Liquid', 'Not liquid']), help: 'Liquid or Not liquid, optional.' },
			{ header: 'Money kind', field: 'money_kind', type: 'select', choices: [{ value: 'bank', label: 'Bank' }, { value: 'savings', label: 'Savings' }, { value: 'brokerage', label: 'Brokerage' }, { value: 'crypto_wallet', label: 'Crypto wallet' }, { value: 'cash', label: 'Cash' }], help: 'For a Money asset: Bank, Savings, Brokerage, Crypto wallet or Cash.' },
			{ header: 'Re-score reminder', field: 'review_cadence', type: 'select', choices: CADENCES, help: 'Daily, Weekly or Monthly, optional.' },
			{ header: 'Divided into', field: 'stake_units', type: 'int', help: 'Optional: split into this many equal shares (like 6).' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.name, r.category),
		finish: (c) => {
			const name = norm(c.payload.category);
			const typed = String(c.payload.category ?? '').trim();
			const built = ASSET_CATEGORIES.find((x) => norm(x.name) === name || x.id === name);
			const custom = c.lookups.records('asset_categories').find((x) => norm(x.name) === name || x.slug === name);
			if (name === 'money') c.payload.category = 'money';
			else if (built) c.payload.category = built.id;
			else if (custom) c.payload.category = custom.slug;
			else {
				const s = slug(typed);
				if (!s) return c.err('The category needs letters or numbers.');
				c.payload.category = s;
				c.post.newCategory = { slug: s, name: typed };
				c.warn(`“${typed}” is new, so a category is added.`);
			}
			const unit = norm(c.payload.unit);
			c.payload.unit = !unit || ['usd', 'dollar', 'dollars', '$'].includes(unit) ? '' : unit.replace(/[^a-z0-9_-]/g, '-').slice(0, 20);
			c.payload.stage = c.payload.stage || 'now';
			c.payload.let_go = c.payload.stage === 'done';
			if (c.v.Value !== null && c.v.Value !== undefined) {
				c.post.valuation = { amount_cents: toCents(c.v.Value), as_of: c.v['Value date'] ? pbDate(c.v['Value date']) : pbDate(new Date()), reason: 'Starting value' };
			}
		}
	},
	{
		key: 'endeavors',
		collection: 'endeavors',
		label: 'Endeavors',
		hint: 'Goals or projects, each in one organization.',
		nameCol: 'Name',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'The endeavor’s name.', example: 'Launch the website' },
			{ header: 'Organization', field: 'organization', type: 'ref', ref: 'organizations', required: true, help: 'The organization it is for.', example: 'Azbolt' },
			{ header: 'Outcome', field: 'outcome', type: 'text', help: 'What done looks like, optional.' },
			{ header: 'Stage', field: 'state', type: 'select', choices: STAGES, default: 'now', help: 'Now, Soon, Later or Done. Blank is Now.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.name, r.organization)
	},
	{
		key: 'milestones',
		collection: 'milestones',
		label: 'Milestones',
		hint: 'Steps inside an endeavor. If two endeavors share a name, write “Name · Organization”.',
		cols: [
			{ header: 'Endeavor', field: 'endeavor', type: 'ref', ref: 'endeavors', required: true, help: 'The endeavor’s name.', example: 'Launch the website' },
			{ header: 'Title', field: 'title', type: 'text', required: true, help: 'The step.', example: 'Pick a host' },
			{ header: 'Done', field: 'done', type: 'bool', help: 'Yes or No.' },
			{ header: 'Due date', field: 'due', type: 'date', help: 'Optional.' },
			{ header: 'Order', field: 'sort', type: 'int', help: 'Optional sort number.' }
		],
		dedupe: (r) => K(r.endeavor, r.title)
	},
	{
		key: 'tasks',
		collection: 'tasks',
		label: 'Tasks',
		hint: 'Things to do. Give an organization, an endeavor, or both. A task that repeats can lose value on its asset when missed.',
		nameCol: 'Name',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'What needs to happen.', example: 'Review the plan' },
			{ header: 'Organization', field: 'organization', type: 'ref', ref: 'organizations', help: 'The organization it is for. Optional when an endeavor is given.', example: 'Azbolt' },
			{ header: 'Endeavor', field: 'endeavor', type: 'ref', ref: 'endeavors', help: 'Optional. “Name · Organization” if two share a name.' },
			{ header: 'Stage', field: 'state', type: 'select', choices: STAGES, default: 'now', help: 'Now, Soon, Later or Done. Blank is Now.' },
			{ header: 'Due date', field: 'due', type: 'date', help: 'Optional.' },
			{ header: 'Done by', field: 'done_by', type: 'ref', ref: 'organizations', help: 'The organization that does it, when not the one it is for.' },
			{ header: 'About person', field: 'who', type: 'ref', ref: 'people', help: 'The person it is about (first and last name), optional.' },
			{ header: 'Priority', field: 'priority', type: 'select', choices: [{ value: 'high', label: 'High' }, { value: 'normal', label: 'Normal' }, { value: 'low', label: 'Low' }], help: 'High, Normal or Low.' },
			{ header: 'Effort', field: 'effort', type: 'select', choices: LEVELS, help: 'Low, Medium or High.' },
			{ header: 'Impact', field: 'impact', type: 'select', choices: LEVELS, help: 'Low, Medium or High.' },
			{ header: 'Asset', field: 'asset', type: 'ref', ref: 'assets', help: 'An asset it affects, optional.' },
			{ header: 'Expected effect', field: null, type: 'number', help: 'Change to the asset when done, like 1 or -2 (its own unit). Needs an Asset.' },
			{ header: 'Repeat', field: 'repeat', type: 'select', choices: CADENCES, help: 'Daily, Weekly or Monthly. Blank does not repeat.' },
			{ header: 'If missed', field: null, type: 'number', help: 'What a missed one takes off the asset, like 1. Needs Repeat and Asset.' },
			{ header: 'Waiting on', field: 'waiting_on', type: 'text', help: 'Who or what holds it up, optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.name, r.organization, r.endeavor, day(r.due)),
		finish: (c) => {
			const { payload, v } = c;
			const e = payload.endeavor ? c.lookups.byId('endeavors', payload.endeavor) : null;
			if (e) {
				if (payload.organization && payload.organization !== e.organization) {
					c.err(`That endeavor belongs to ${c.lookups.nameOf('organizations', e.organization)}, not ${c.lookups.nameOf('organizations', payload.organization)}.`);
				}
				payload.organization = e.organization;
			}
			if (!payload.organization) c.err('Give an organization or an endeavor.');
			payload.state = payload.state || 'now';
			payload.when = '';
			const eff = v['Expected effect'];
			if (eff !== null && eff !== undefined) {
				if (!payload.asset) c.err('Expected effect needs an Asset.');
				else payload.effect_cents = toCents(eff);
			}
			const miss = v['If missed'];
			if (miss !== null && miss !== undefined) {
				if (!payload.repeat || !payload.asset) c.warn('If missed only counts when the task repeats and has an Asset.');
				payload.miss_cents = -Math.abs(toCents(miss));
			}
		}
	},
	{
		key: 'org_links',
		collection: 'org_links',
		label: 'Organization ownership and control',
		hint: 'One organization owning or controlling another. Share may be 1/6, 25% or blank.',
		cols: [
			{ header: 'Owner or controller', field: 'from_org', type: 'ref', ref: 'organizations', required: true, help: 'The organization that owns or controls.', example: 'Child2' },
			{ header: 'Owned or controlled', field: 'to_org', type: 'ref', ref: 'organizations', required: true, help: 'The organization that is owned or controlled.', example: 'Household Group' },
			{ header: 'Role', field: 'role', type: 'select', required: true, choices: [{ value: 'Owner', label: 'Owner' }, { value: 'Control', label: 'Control', aliases: ['manager', 'manages', 'controls'] }, { value: 'Guarantor', label: 'Guarantor' }, { value: 'Member', label: 'Member' }, { value: 'other', label: 'Other' }], help: 'Owner, Control, Guarantor, Member or Other.', example: 'Owner' },
			{ header: 'Share', field: null, type: 'text', help: 'For an Owner: 1/6, 25% or blank (not recorded).', example: '1/6' },
			{ header: 'Started', field: 'started', type: 'date', help: 'Optional.' },
			{ header: 'Ended', field: 'ended', type: 'date', help: 'Optional.' },
			{ header: 'Note', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.from_org, r.to_org, r.role),
		finish: (c) => linkFinish(c, 'organizations', 'to_org')
	},
	{
		key: 'asset_links',
		collection: 'asset_links',
		label: 'Asset ownership and control',
		hint: 'An organization owning or controlling an asset. Share may be 1/6, 25% or blank.',
		cols: [
			{ header: 'Organization', field: 'from_org', type: 'ref', ref: 'organizations', required: true, help: 'The organization that owns or controls it.', example: 'Household Group' },
			{ header: 'Asset', field: 'to_asset', type: 'ref', ref: 'assets', required: true, help: 'The asset.', example: 'Family piano' },
			{ header: 'Role', field: 'role', type: 'select', required: true, choices: [{ value: 'Owner', label: 'Owner' }, { value: 'Control', label: 'Control', aliases: ['manager', 'manages', 'controls'] }, { value: 'Guarantor', label: 'Guarantor' }, { value: 'other', label: 'Other' }], help: 'Owner, Control, Guarantor or Other.', example: 'Owner' },
			{ header: 'Share', field: null, type: 'text', help: 'For an Owner: 1/6, 25% or blank (not recorded).', example: '100%' },
			{ header: 'Started', field: 'started', type: 'date', help: 'Optional.' },
			{ header: 'Ended', field: 'ended', type: 'date', help: 'Optional.' },
			{ header: 'Note', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.from_org, r.to_asset, r.role),
		finish: (c) => linkFinish(c, 'assets', 'to_asset')
	},
	{
		key: 'valuations',
		collection: 'valuations',
		label: 'Value log',
		hint: 'Lines in an asset’s value history, newest by date. Tokens and points go in their own unit.',
		cols: [
			{ header: 'Asset', field: 'asset', type: 'ref', ref: 'assets', required: true, help: 'The asset’s name.', example: 'Family piano' },
			{ header: 'Value', field: 'amount_cents', type: 'money', required: true, help: 'The value then, in the asset’s unit (dollars, tokens…).', example: '1200' },
			{ header: 'As of', field: 'as_of', type: 'date', default: 'today', help: 'The date. Blank is today.', example: '2026-12-01' },
			{ header: 'Reason', field: 'reason', type: 'text', help: 'Why it changed, optional.', example: 'Appraised' },
			{ header: 'Task', field: 'task', type: 'ref', ref: 'tasks', help: 'The task behind it, optional.' },
			{ header: 'Done by', field: 'done_by', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'Credited to', field: 'credit_org', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'Source', field: 'source', type: 'text', help: 'Optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.asset, day(r.as_of), r.amount_cents, r.reason),
		finish: (c) => {
			c.payload.currency = 'USD';
		}
	},
	{
		key: 'liabilities',
		collection: 'liabilities',
		label: 'Liabilities',
		hint: 'Loans, leases and other obligations.',
		nameCol: 'Name',
		cols: [
			{ header: 'Name', field: 'name', type: 'text', required: true, help: 'What it is.', example: 'Van loan' },
			{ header: 'Type', field: 'type', type: 'select', choices: plain(['Loan Note', 'Lease', 'Contract', 'Contingent', 'Other']), default: 'Other', help: 'Loan Note, Lease, Contract, Contingent or Other. Blank is Other.', example: 'Loan Note' },
			{ header: 'Borrower', field: 'borrower', type: 'ref', ref: 'organizations', required: true, help: 'The organization that owes it.', example: 'Azbolt' },
			{ header: 'Lender', field: 'lender', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'Asset', field: 'asset', type: 'ref', ref: 'assets', help: 'The asset it is for, optional.' },
			{ header: 'Starting amount', field: 'start_cents', type: 'money', help: 'Dollars, optional.', example: '20000' },
			{ header: 'Interest rate (%)', field: 'rate', type: 'number', help: 'Like 6.5, optional.' },
			{ header: 'Payment', field: 'payment_cents', type: 'money', help: 'Dollars per period, optional.', example: '350' },
			{ header: 'Frequency', field: 'frequency', type: 'select', choices: plain(['Monthly', 'Quarterly', 'Yearly']), default: 'Monthly', help: 'Monthly, Quarterly or Yearly. Blank is Monthly.' },
			{ header: 'Months', field: 'months', type: 'int', help: 'Length in months, optional.' },
			{ header: 'Started', field: 'started', type: 'date', help: 'Optional.' },
			{ header: 'Due day', field: 'due_day', type: 'int', help: 'Day of the month payments are due, optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.name, r.borrower),
		finish: (c) => {
			c.payload.currency = 'USD';
		}
	},
	{
		key: 'cash_entries',
		collection: 'cash_entries',
		label: 'Payments and income',
		hint: 'Money coming in and going out. Dates repeat by Frequency.',
		cols: [
			{ header: 'Organization', field: 'org', type: 'ref', ref: 'organizations', required: true, help: 'Whose it is.', example: 'Azbolt' },
			{ header: 'Label', field: 'label', type: 'text', required: true, help: 'What it is.', example: 'Hosting' },
			{ header: 'Type', field: 'type', type: 'select', required: true, choices: [{ value: 'Cash In', label: 'Cash In', aliases: ['income', 'in'] }, { value: 'Cash Receivable', label: 'Cash Receivable', aliases: ['receivable'] }, { value: 'Cash Projected', label: 'Cash Projected', aliases: ['projected income'] }, { value: 'Actual Expense', label: 'Actual Expense', aliases: ['expense', 'out'] }, { value: 'Accrued Expense', label: 'Accrued Expense' }, { value: 'Projected Expense', label: 'Projected Expense' }, { value: 'Payable', label: 'Payable', aliases: ['bill'] }], help: 'Cash In, Cash Receivable, Cash Projected, Actual Expense, Accrued Expense, Projected Expense or Payable (Income and Expense also work).', example: 'Actual Expense' },
			{ header: 'Date', field: 'date', type: 'date', required: true, help: 'When it happens or began.', example: '2026-12-15' },
			{ header: 'Frequency', field: 'frequency', type: 'select', choices: plain(['Once', 'Monthly', 'Quarterly', 'Yearly']), default: 'Once', help: 'Once, Monthly, Quarterly or Yearly. Blank is Once.' },
			{ header: 'Amount', field: 'amount_cents', type: 'money', help: 'Dollars.', example: '25' },
			{ header: 'Payment kind', field: 'payment_kind', type: 'select', choices: [{ value: 'loan', label: 'Loan payment' }, { value: 'bill', label: 'Bill' }, { value: 'insurance', label: 'Insurance' }, { value: 'upkeep', label: 'Upkeep' }, { value: 'income', label: 'Coming in' }], help: 'Loan payment, Bill, Insurance, Upkeep or Coming in.' },
			{ header: 'From account', field: 'from_account', type: 'ref', ref: 'assets', help: 'A money asset it is paid from.' },
			{ header: 'To account', field: 'to_account', type: 'ref', ref: 'assets', help: 'A money asset it goes into.' },
			{ header: 'Payee', field: 'payee_org', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'Covered asset', field: 'covered_asset', type: 'ref', ref: 'assets', help: 'The asset it keeps up, optional.' },
			{ header: 'Liability', field: 'liability', type: 'ref', ref: 'liabilities', help: 'The liability it pays, optional.' },
			{ header: 'Paid on', field: 'paid_on', type: 'date', help: 'Optional.' },
			{ header: 'Category', field: 'category', type: 'text', help: 'Optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.org, r.label, day(r.date), r.amount_cents),
		finish: (c) => {
			c.payload.currency = 'USD';
		}
	},
	{
		key: 'claims',
		collection: 'claims',
		label: 'Claims and proof',
		hint: 'Proof attached to an asset: title, receipt, insurance and so on.',
		cols: [
			{ header: 'Asset', field: 'asset', type: 'ref', ref: 'assets', required: true, help: 'The asset’s name.', example: 'Family piano' },
			{ header: 'Kind', field: 'kind', type: 'select', required: true, choices: plain(['Ownership token', 'Title / provenance', 'Agreement', 'Statement', 'Storage record', 'Insurance', 'Movement authorization', 'Receipt']), help: 'Ownership token, Title / provenance, Agreement, Statement, Storage record, Insurance, Movement authorization or Receipt.', example: 'Receipt' },
			{ header: 'Detail', field: 'detail', type: 'text', help: 'Optional.' },
			{ header: 'Verified', field: 'verified', type: 'bool', help: 'Yes or No.' },
			{ header: 'Stored as', field: 'storage_type', type: 'select', choices: plain(['file', 'url', 'token']), help: 'file, url or token, optional.' },
			{ header: 'Where', field: 'locator', type: 'text', help: 'A link or place, optional.' }
		],
		dedupe: (r) => K(r.asset, r.kind, r.detail)
	},
	{
		key: 'reporting',
		collection: 'reporting',
		label: 'Reporting lines',
		hint: 'Who reports to whom.',
		cols: [
			{ header: 'Person', field: 'who', type: 'ref', ref: 'people', required: true, help: 'First and last name.', example: 'Anna Lee' },
			{ header: 'Reports to', field: 'reports_to', type: 'ref', ref: 'people', help: 'A person in People, optional.' },
			{ header: 'Reports to (text)', field: 'reports_to_text', type: 'text', help: 'A name not in People, optional.' },
			{ header: 'Role', field: 'as', type: 'text', help: 'Their role, optional.' },
			{ header: 'Organization', field: 'organization', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'Since', field: 'since', type: 'date', help: 'Optional.' },
			{ header: 'Ended', field: 'ended', type: 'date', help: 'Optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.who, r.reports_to, r.reports_to_text, r.organization, r.as)
	},
	{
		key: 'plans',
		collection: 'plans',
		label: 'Perfection Plans',
		hint: 'A title and purpose. Paragraphs: one per line inside the cell (Alt+Enter in Excel), each as “Section: text” (Summary, What it does, Who runs it, Ownership, Operations or Near-term goals) or just text.',
		cols: [
			{ header: 'Title', field: 'title', type: 'text', required: true, help: 'The plan’s title.', example: 'What Family is becoming' },
			{ header: 'Purpose', field: 'purpose', type: 'text', help: 'One or two sentences.' },
			{ header: 'Sphere', field: 'sphere', type: 'ref', ref: 'spheres', help: 'Optional.' },
			{ header: 'Organization', field: 'organization', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'Paragraphs', field: null, type: 'text', help: 'One per line: “Summary: …”.' }
		],
		dedupe: (r) => K(r.title, r.sphere, r.organization),
		finish: (c) => {
			const text = String(c.v.Paragraphs ?? '');
			const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
			c.payload.paragraphs = lines.map((l, i) => {
				const m = /^([^:]{2,24}):\s*(.+)$/.exec(l);
				const sec = m ? PLAN_SECTIONS.find((s) => norm(s.label) === norm(m[1]) || s.key === norm(m[1])) : null;
				return { id: `p${i + 1}`, section: sec ? sec.key : '', text: sec && m ? m[2] : l, pushed: null };
			});
		}
	},
	{
		key: 'rules',
		collection: 'rules',
		label: 'Rules',
		hint: 'Do and don’t rules.',
		cols: [
			{ header: 'Title', field: 'title', type: 'text', required: true, help: 'The rule.', example: 'Review spending on Sundays' },
			{ header: 'Kind', field: 'kind', type: 'select', required: true, choices: [{ value: 'do', label: 'Do', aliases: ['yes'] }, { value: 'dont', label: 'Don’t', aliases: ['don\'t', 'do not', 'never', 'no'] }], help: 'Do or Don’t.', example: 'Do' },
			{ header: 'Organizations', field: 'organizations', type: 'refs', ref: 'organizations', help: 'Names separated by ;' },
			{ header: 'Endeavor', field: 'endeavor', type: 'ref', ref: 'endeavors', help: 'Optional.' },
			{ header: 'Watch date', field: 'watch_date', type: 'date', help: 'Optional.' },
			{ header: 'Guards', field: 'guards', type: 'text', help: 'What it protects, optional.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.title)
	},
	{
		key: 'jot_rules',
		collection: 'jot_rules',
		label: 'Jot rules',
		hint: 'Keywords that suggest an organization, people or assets when you jot.',
		cols: [
			{ header: 'Keyword', field: 'keyword', type: 'text', required: true, help: 'A word to watch for.', example: 'piano' },
			{ header: 'Organization', field: 'organization', type: 'ref', ref: 'organizations', help: 'Optional.' },
			{ header: 'People', field: 'people', type: 'refs', ref: 'people', help: 'Names separated by ;' },
			{ header: 'Assets', field: 'assets', type: 'refs', ref: 'assets', help: 'Names separated by ;' },
			{ header: 'Off', field: 'off', type: 'bool', help: 'Yes to switch it off.' },
			{ header: 'Notes', field: 'notes', type: 'text', help: 'Optional.' }
		],
		dedupe: (r) => K(r.keyword)
	}
];

/**
 * Share on an ownership or control link: "1/6", "25%" or blank. A fraction
 * divides the thing owned into that many units (once) and counts this link
 * in them; a percentage is out of 100 until the thing is divided.
 * @param {Ctx} c
 * @param {string} targetColl organizations | assets
 * @param {string} field
 */
function linkFinish(c, targetColl, field) {
	const { payload } = c;
	const text = String(c.v.Share ?? '').trim();
	if (payload.role !== 'Owner') {
		payload.units = 0;
		if (text) c.warn('Share is only used for an Owner, so it is left out.');
		return;
	}
	payload.units = 0;
	if (!text) return;
	const target = payload[field] ? c.lookups.byId(targetColl, payload[field]) : null;
	if (!target) return;
	const tkey = `${targetColl}:${target.id}`;
	const total = c.state.totals.has(tkey) ? c.state.totals.get(tkey) : Number(target.stake_units) > 0 ? Number(target.stake_units) : 0;
	const frac = /^(\d+)\s*(?:\/|of)\s*(\d+)$/i.exec(text);
	if (frac) {
		const a = +frac[1];
		const b = +frac[2];
		if (!b || a > b) return c.err(`“${text}” is not a share of a whole.`);
		if (!total) {
			c.state.totals.set(tkey, b);
			c.post.setTotal = { collection: targetColl, id: target.id, units: b };
			payload.units = a;
		} else if (total === b) payload.units = a;
		else if ((a * total) % b === 0) payload.units = (a * total) / b;
		else return c.err(`${c.lookups.nameOf(targetColl, target.id)} is divided into ${total}, so ${text} does not fit.`);
		return;
	}
	const n = parseNumber(text);
	if (n === null || Number.isNaN(n) || n < 0 || n > 100 || !/%$/.test(text) && !/^\d+(\.\d+)?$/.test(text)) return c.err(`Share “${text}” is not 1/6 or 25%.`);
	payload.units = total ? Math.round((n / 100) * total) : Math.round(n * 100);
	if (total && Math.abs((n / 100) * total - payload.units) > 1e-9) c.warn(`Rounded to ${payload.units} of ${total}.`);
}

/** @param {string} key */
export const specOf = (key) => SPECS.find((s) => s.key === key) ?? null;

/**
 * The section a file name points at ("chief-tasks.csv", "Org links.csv"),
 * which settles files whose headers fit more than one section.
 * @param {string} filename
 * @returns {Spec|null}
 */
export function specFromFilename(filename) {
	const base = flatKey(String(filename).replace(/\.[^.]+$/, '')).replace(/^chief/, '').replace(/\d+$/, '');
	return SPECS.find((s) => flatKey(s.key) === base || flatKey(s.label) === base) ?? null;
}

/** Collections a spec looks things up in, itself included. @param {Spec} spec */
export function needs(spec) {
	const out = new Set([spec.collection]);
	for (const c of spec.cols) if (c.ref) out.add(c.ref);
	if (spec.key === 'assets') out.add('asset_categories');
	if (spec.key === 'org_links') out.add('organizations');
	if (spec.key === 'asset_links') out.add('assets');
	if (spec.key === 'tasks') out.add('endeavors');
	return [...out];
}

/* ── Looking records up by name ─────────────────────────────────────── */

const NOUN = /** @type {Record<string, string>} */ ({
	spheres: 'sphere',
	organizations: 'organization',
	people: 'person',
	endeavors: 'endeavor',
	assets: 'asset',
	tasks: 'task',
	liabilities: 'liability'
});

/**
 * The names a record answers to. Endeavors also answer to the label the
 * app draws, "Name · Organization", to tell twins apart.
 * @param {string} coll
 * @param {Record<string, any>} r
 * @param {(org: string) => string} orgName
 */
function namesOf(coll, r, orgName) {
	if (coll === 'people') return [norm(`${r.first_name ?? ''} ${r.last_name ?? ''}`)];
	if (coll === 'endeavors') return [norm(r.name), norm(`${r.name} · ${orgName(r.organization)}`)];
	return [norm(r.name ?? r.title ?? '')];
}

/**
 * @typedef {ReturnType<typeof makeLookups>} Lookups
 */
/**
 * @param {Record<string, Record<string, any>[]>} data records by collection
 */
export function makeLookups(data) {
	/** @param {string} c */
	const records = (c) => data[c] ?? [];
	/** @param {string} org */
	const orgName = (org) => String(records('organizations').find((o) => o.id === org)?.name ?? '');
	return {
		records,
		/** @param {string} coll @param {string} id */
		byId: (coll, id) => records(coll).find((r) => r.id === id) ?? null,
		/** @param {string} coll @param {string} id */
		nameOf: (coll, id) => {
			const r = records(coll).find((x) => x.id === id);
			return r ? (coll === 'people' ? `${r.first_name} ${r.last_name ?? ''}`.trim() : String(r.name ?? r.title ?? id)) : id;
		},
		/**
		 * @param {string} coll
		 * @param {string} name
		 * @param {(r: Record<string, any>) => boolean} [scope] narrows twins
		 * @returns {{ id: string }|{ error: string }}
		 */
		find(coll, name, scope) {
			const key = norm(name);
			const noun = NOUN[coll] ?? coll;
			const byId = records(coll).find((r) => r.id === name.trim());
			if (byId) return { id: byId.id };
			let hits = records(coll).filter((r) => namesOf(coll, r, orgName).includes(key));
			if (hits.length > 1 && scope) {
				const narrowed = hits.filter(scope);
				if (narrowed.length) hits = narrowed;
			}
			if (hits.length === 1) return { id: hits[0].id };
			if (!hits.length) return { error: `No ${noun} named “${name.trim()}”.` };
			return { error: `${hits.length} ${NOUN[coll] === 'person' ? 'people' : noun + 's'} are named “${name.trim()}”${coll === 'endeavors' ? '; write it as “Name · Organization”' : ''}.` };
		}
	};
}

/* ── Reading a file against a spec ──────────────────────────────────── */

/**
 * Which column each header is. Headers match by friendly name or field
 * name, ignoring case, spaces and punctuation.
 * @param {Spec} spec
 * @param {string[]} headers
 */
export function matchColumns(spec, headers) {
	/** @type {(Col|null)[]} */
	const cols = [];
	/** @type {string[]} */
	const unknown = [];
	/** @type {string[]} */
	const duplicate = [];
	const seen = new Set();
	for (const h of headers) {
		const k = flatKey(h);
		const col = spec.cols.find((c) => flatKey(c.header) === k || (c.field && flatKey(c.field) === k) || (c.aliases ?? []).some((a) => flatKey(a) === k));
		if (!col) {
			cols.push(null);
			if (h.trim()) unknown.push(h);
		} else if (seen.has(col.header)) {
			cols.push(null);
			duplicate.push(h);
		} else {
			seen.add(col.header);
			cols.push(col);
		}
	}
	const missing = spec.cols.filter((c) => c.required && !seen.has(c.header)).map((c) => c.header);
	return { cols, unknown, duplicate, missing };
}

/**
 * The section a file belongs to, from its headers: the spec with the most
 * matching columns that has every required one. Null when none fits.
 * @param {string[]} headers
 * @returns {Spec|null}
 */
export function detectSpec(headers) {
	let best = null;
	let bestScore = 0;
	for (const spec of SPECS) {
		const m = matchColumns(spec, headers);
		if (m.missing.length) continue;
		const score = m.cols.filter(Boolean).length;
		if (score > bestScore) {
			best = spec;
			bestScore = score;
		}
	}
	return best;
}

/**
 * @param {Col} col
 * @param {string} raw
 * @returns {{ value?: any, error?: string }}
 */
function readCell(col, raw) {
	switch (col.type) {
		case 'text':
			return { value: raw };
		case 'email':
			return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? { value: raw } : { error: `“${raw}” is not an email address.` };
		case 'int':
		case 'number':
		case 'money': {
			const n = parseNumber(raw);
			if (n === null || Number.isNaN(n)) return { error: `“${raw}” is not a number.` };
			if (col.type === 'int' && !Number.isInteger(n)) return { error: `“${raw}” should be a whole number.` };
			return { value: n };
		}
		case 'date': {
			const d = parseDate(raw);
			return d ? { value: d } : { error: `“${raw}” is not a date. Use 2026-12-31 or 12/31/2026.` };
		}
		case 'bool': {
			const b = parseBool(raw);
			return b === undefined || b === null ? { error: `“${raw}” should be Yes or No.` } : { value: b };
		}
		case 'select': {
			const k = flatKey(raw);
			const hit = (col.choices ?? []).find((c) => flatKey(c.value) === k || flatKey(c.label) === k || (c.aliases ?? []).some((a) => flatKey(a) === k));
			return hit ? { value: hit.value } : { error: `“${raw}” is not one of: ${(col.choices ?? []).map((c) => c.label).join(', ')}.` };
		}
		default:
			return { value: raw };
	}
}

/**
 * Turns a parsed file into rows ready to import, each with its payload,
 * its problems, and whether it would be skipped as already there.
 * @param {Spec} spec
 * @param {string[][]} table header row first
 * @param {Lookups} lookups
 * @param {{ skipExisting?: boolean }} [opts]
 */
export function buildRows(spec, table, lookups, opts = {}) {
	const skipExisting = opts.skipExisting !== false;
	const [headers, ...body] = table;
	const m = matchColumns(spec, headers);
	/** @type {{ line: number, cells: string[], payload: Record<string, any>, post: Record<string, any>, errors: string[], warnings: string[], status: 'ok'|'error'|'duplicate', reason: string }[]} */
	const rows = [];
	if (m.missing.length) return { headers, match: m, rows, fatal: `Missing column${m.missing.length > 1 ? 's' : ''}: ${m.missing.join(', ')}.` };
	const nameIdx = spec.nameCol ? m.cols.findIndex((c) => c?.header === spec.nameCol) : -1;
	const state = {
		totals: new Map(),
		seen: new Set(),
		names: new Set(body.map((r) => (nameIdx >= 0 ? norm(r[nameIdx]) : '')).filter(Boolean))
	};
	const existing = new Set(lookups.records(spec.collection).map((r) => spec.dedupe(r)));
	if (spec.key === 'asset_categories') for (const c of ASSET_CATEGORIES) existing.add(K(c.id));
	let line = 1;
	for (const cells of body) {
		line += 1;
		if (String(cells[0] ?? '').startsWith('#')) continue;
		/** @type {string[]} */
		const errors = [];
		/** @type {string[]} */
		const warnings = [];
		let skipReason = '';
		/** @type {Record<string, any>} */
		const payload = {};
		/** @type {Record<string, any>} */
		const post = {};
		/** @type {Record<string, any>} */
		const v = {};
		/** @type {Record<string, any>} */
		const raws = {};
		m.cols.forEach((col, i) => {
			if (col) raws[col.header] = String(cells[i] ?? '').trim();
		});
		for (const col of spec.cols) {
			let raw = raws[col.header] ?? '';
			if (!raw && col.default !== undefined) raw = col.default;
			if (!raw) {
				if (col.required) errors.push(`${col.header} is required.`);
				v[col.header] = null;
				continue;
			}
			if (col.type === 'ref' || col.type === 'refs') {
				const orgHit = col.ref === 'endeavors' && raws.Organization ? lookups.find('organizations', raws.Organization) : null;
				const orgId = orgHit && 'id' in orgHit ? orgHit.id : '';
				const scope = orgId ? (/** @type {Record<string, any>} */ r) => r.organization === orgId : undefined;
				const parts = col.type === 'refs' ? String(raw).split(';').map((s) => s.trim()).filter(Boolean) : [raw];
				/** @type {string[]} */
				const ids = [];
				for (const p of parts) {
					const hit = lookups.find(/** @type {string} */ (col.ref), p, scope);
					if ('id' in hit) ids.push(hit.id);
					else if (col.self && col.type === 'ref' && state.names.has(norm(p))) {
						if (norm(p) === norm(raws[spec.nameCol ?? ''] ?? '')) errors.push(`${col.header}: it cannot be its own parent.`);
						else post.self = { field: col.field, name: p };
					} else errors.push(`${col.header}: ${hit.error}`);
				}
				if (col.type === 'refs') payload[/** @type {string} */ (col.field)] = ids;
				else if (ids.length) payload[/** @type {string} */ (col.field)] = ids[0];
				v[col.header] = col.type === 'refs' ? ids : (ids[0] ?? null);
				continue;
			}
			const got = readCell(col, raw);
			if (got.error) {
				errors.push(`${col.header}: ${got.error}`);
				continue;
			}
			v[col.header] = got.value;
			if (!col.field) continue;
			if (col.type === 'money') payload[col.field] = toCents(got.value);
			else if (col.type === 'date') payload[col.field] = pbDate(got.value);
			else payload[col.field] = got.value;
		}
		if (!errors.length) {
			spec.finish?.({
				lookups,
				v,
				payload,
				post,
				state,
				err: (msg) => errors.push(msg),
				warn: (msg) => warnings.push(msg),
				skip: (msg) => (skipReason = skipReason || msg)
			});
		}
		/** @type {'ok'|'error'|'duplicate'} */
		let status = errors.length ? 'error' : 'ok';
		let reason = '';
		if (status === 'ok' && skipReason) {
			status = 'duplicate';
			reason = skipReason;
		}
		if (status === 'ok' && skipExisting) {
			const key = spec.dedupe(payload);
			if (existing.has(key)) {
				status = 'duplicate';
				reason = 'Already there.';
			} else if (state.seen.has(key)) {
				status = 'duplicate';
				reason = 'Repeated in this file.';
			}
			state.seen.add(key);
		}
		rows.push({ line, cells, payload, post, errors, warnings, status, reason });
	}
	return { headers, match: m, rows, fatal: '' };
}

/** @param {{ errors: string[], reason: string }} r */
export const rowMessage = (r) => (r.errors.length ? r.errors.join(' ') : r.reason);

/* ── Templates ──────────────────────────────────────────────────────── */

/**
 * A template file: friendly headers, optionally a help row (its first
 * cell starts with # so an upload ignores it) and an example row.
 * @param {Spec} spec
 * @param {{ help?: boolean, example?: boolean }} [opts]
 */
export function templateCsv(spec, opts = {}) {
	/** @type {string[][]} */
	const rows = [spec.cols.map((c) => c.header)];
	if (opts.help) rows.push(spec.cols.map((c, i) => `${i === 0 ? '# ' : ''}${c.required ? 'Required. ' : ''}${c.help}`));
	if (opts.example) rows.push(spec.cols.map((c) => c.example ?? ''));
	return toCsv(rows);
}

/* ── Doing it ───────────────────────────────────────────────────────── */

/** @param {any} e */
export function errorText(e) {
	const data = e?.response?.data ?? e?.data?.data;
	const first = data && typeof data === 'object' ? Object.entries(data)[0] : null;
	const said = /** @type {any} */ (first?.[1]);
	return said?.message ? (said.code?.startsWith?.('chief_') ? said.message : `${first?.[0]}: ${said.message}`) : (e?.response?.message ?? e?.message ?? 'Could not save.');
}

/**
 * Creates the rows that are ready, in file order, and reports what
 * happened to every row. Parents named in the same file are linked after
 * all the rows exist.
 * @param {Spec} spec
 * @param {ReturnType<typeof buildRows>['rows']} rows
 * @param {{
 *   owner: string,
 *   lookups: Lookups,
 *   create: (collection: string, data: Record<string, any>) => Promise<{ id: string }>,
 *   update: (collection: string, id: string, data: Record<string, any>) => Promise<unknown>
 * }} io
 */
export async function runRows(spec, rows, io) {
	/** @type {{ line: number, id: string }[]} */
	const created = [];
	/** @type {{ line: number, reason: string }[]} */
	const skipped = [];
	/** @type {{ line: number, message: string }[]} */
	const failed = [];
	/** @type {{ line: number, message: string }[]} */
	const notes = [];
	const idsByName = new Map();
	const madeCategories = new Set();
	const dividedNow = new Set();
	/** @type {{ line: number, id: string, field: string, name: string }[]} */
	const later = [];
	const nameKey = spec.cols.find((c) => c.header === spec.nameCol)?.field ?? '';
	for (const row of rows) {
		if (row.status !== 'ok') {
			skipped.push({ line: row.line, reason: rowMessage(row) || 'Skipped.' });
			continue;
		}
		try {
			const cat = row.post.newCategory;
			if (cat && !madeCategories.has(cat.slug)) {
				await io.create('asset_categories', { slug: cat.slug, name: cat.name, retired: false, owner: io.owner });
				madeCategories.add(cat.slug);
			}
			const div = row.post.setTotal;
			if (div && !dividedNow.has(`${div.collection}:${div.id}`)) {
				await io.update(div.collection, div.id, { stake_units: div.units });
				dividedNow.add(`${div.collection}:${div.id}`);
			}
			const rec = await io.create(spec.collection, { ...row.payload, owner: io.owner });
			created.push({ line: row.line, id: rec.id });
			if (nameKey) idsByName.set(norm(row.payload[nameKey]), rec.id);
			if (row.post.self) later.push({ line: row.line, id: rec.id, ...row.post.self });
			if (row.post.valuation) {
				try {
					await io.create('valuations', { asset: rec.id, currency: 'USD', ...row.post.valuation, owner: io.owner });
				} catch (e) {
					notes.push({ line: row.line, message: `Created, but its starting value was not saved: ${errorText(e)}` });
				}
			}
		} catch (e) {
			failed.push({ line: row.line, message: errorText(e) });
		}
	}
	for (const l of later) {
		const target = idsByName.get(norm(l.name));
		if (!target) {
			notes.push({ line: l.line, message: `Created, but “${l.name}” was not created, so the link is missing.` });
			continue;
		}
		try {
			await io.update(spec.collection, l.id, { [l.field]: target });
		} catch (e) {
			notes.push({ line: l.line, message: `Created, but the link to “${l.name}” was not saved: ${errorText(e)}` });
		}
	}
	return { created, skipped, failed, notes };
}
