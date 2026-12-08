/**
 * Bulk Edits: which fields of which records can be changed in bulk, and
 * how a typed value is read and checked (Homepage spec §8.1).
 *
 * Only fields a person already edits on the record's own screen, read and
 * written on the record's own row, so nothing here can reach a field the
 * app does not already let them change. Relations are chosen by id from a
 * list, never typed. Pure: the choices for relations and categories are
 * passed in.
 */

/**
 * @typedef {'text'|'email'|'select'|'date'|'number'|'ref'} FieldType
 * @typedef {{ value: string, label: string }} Option
 * @typedef {{
 *   key: string, label: string, type: FieldType, required?: boolean,
 *   options?: Option[], ref?: 'organizations'|'people'|'assets',
 *   stage?: boolean, wide?: boolean
 * }} Field
 *   `key` is the row field (or `value`, an asset's value, kept in its
 *   value log). `stage` marks the field that moves records in and out of
 *   Now, which asks for one more confirmation past ten records.
 * @typedef {{ key: string, label: string, noun: string, nameOf: (r: Record<string, any>) => string, fields: Field[], filters: ('stage'|'state')[] }} Kind
 */

export const STAGE_OPTIONS = /** @type {Option[]} */ ([
	{ value: 'now', label: 'Now' },
	{ value: 'soon', label: 'Soon' },
	{ value: 'later', label: 'Later' },
	{ value: 'done', label: 'Done' }
]);
const PRIORITY = /** @type {Option[]} */ ([
	{ value: 'high', label: 'High' },
	{ value: 'normal', label: 'Normal' }
]);

/**
 * The collections Bulk Edits works on and their fields. Category,
 * organization, person and asset choices are filled in by `withOptions`.
 * @type {Kind[]}
 */
export const KINDS = [
	{
		key: 'assets',
		label: 'Assets',
		noun: 'asset',
		nameOf: (r) => String(r.name ?? ''),
		filters: ['stage'],
		fields: [
			{ key: 'name', label: 'Name', type: 'text', required: true, wide: true },
			{ key: 'category', label: 'Category', type: 'select', required: true },
			{ key: 'stage', label: 'Stage', type: 'select', options: STAGE_OPTIONS, required: true, stage: true },
			{ key: 'value', label: 'Value ($)', type: 'number' },
			{ key: 'storage', label: 'Location', type: 'text' },
			{ key: 'blurb', label: 'Description', type: 'text', wide: true },
			{ key: 'notes', label: 'Notes', type: 'text', wide: true }
		]
	},
	{
		key: 'tasks',
		label: 'Tasks',
		noun: 'task',
		nameOf: (r) => String(r.name ?? ''),
		filters: ['state'],
		fields: [
			{ key: 'name', label: 'Name', type: 'text', required: true, wide: true },
			{ key: 'state', label: 'Stage', type: 'select', options: STAGE_OPTIONS, required: true, stage: true },
			{ key: 'due', label: 'Due', type: 'date' },
			{ key: 'organization', label: 'Organization', type: 'ref', ref: 'organizations', required: true },
			{ key: 'asset', label: 'Asset', type: 'ref', ref: 'assets' },
			{ key: 'who', label: 'Person', type: 'ref', ref: 'people' },
			{ key: 'priority', label: 'Priority', type: 'select', options: PRIORITY },
			{ key: 'waiting_on', label: 'Waiting on', type: 'text' },
			{ key: 'notes', label: 'Notes', type: 'text', wide: true }
		]
	},
	{
		key: 'people',
		label: 'People',
		noun: 'person',
		nameOf: (r) => `${r.first_name ?? ''} ${r.last_name ?? ''}`.trim(),
		filters: ['stage'],
		fields: [
			{ key: 'first_name', label: 'First name', type: 'text', required: true },
			{ key: 'last_name', label: 'Last name', type: 'text' },
			{ key: 'stage', label: 'Stage', type: 'select', options: STAGE_OPTIONS.slice(0, 3), required: true, stage: true },
			{ key: 'email', label: 'Email', type: 'email', wide: true },
			{ key: 'phone', label: 'Phone', type: 'text' },
			{ key: 'role', label: 'Role', type: 'text' },
			{ key: 'relationship', label: 'Relationship', type: 'text' },
			{ key: 'notes', label: 'Notes', type: 'text', wide: true }
		]
	},
	{
		key: 'organizations',
		label: 'Organizations',
		noun: 'organization',
		nameOf: (r) => String(r.name ?? ''),
		filters: ['stage'],
		fields: [
			{ key: 'name', label: 'Name', type: 'text', required: true, wide: true },
			{ key: 'stage', label: 'Stage', type: 'select', options: STAGE_OPTIONS.slice(0, 3), required: true, stage: true },
			{ key: 'blurb', label: 'Description', type: 'text', wide: true },
			{ key: 'notes', label: 'Notes', type: 'text', wide: true }
		]
	}
];

/** @param {string} key */
export const kindOf = (key) => KINDS.find((k) => k.key === key) ?? KINDS[0];

/**
 * A kind with its choices filled in.
 * @param {Kind} kind
 * @param {{ categories?: Option[], organizations?: Option[], people?: Option[], assets?: Option[] }} lists
 * @returns {Kind}
 */
export function withOptions(kind, lists) {
	return {
		...kind,
		fields: kind.fields.map((f) =>
			f.key === 'category' && kind.key === 'assets'
				? { ...f, options: lists.categories ?? [] }
				: f.type === 'ref' && f.ref
					? { ...f, options: lists[f.ref] ?? [] }
					: f
		)
	};
}

/**
 * A stored value as the text a cell shows: dates as YYYY-MM-DD, empty as ''.
 * @param {Field} f
 * @param {unknown} v
 */
export function cellText(f, v) {
	if (v === null || v === undefined) return '';
	if (f.type === 'date') return String(v).slice(0, 10);
	return String(v);
}

/**
 * Reads what was typed in a cell. `value` is what is written (a date as
 * the server stores it, a number as a number); `error` says why it cannot
 * be. An empty cell is an explicit clear, allowed only when the field is
 * not required.
 * @param {Field} f
 * @param {string} text
 * @returns {{ value?: any, error?: string }}
 */
export function readValue(f, text) {
	const t = String(text ?? '').trim();
	if (!t) return f.required ? { error: `${f.label} cannot be empty.` } : { value: f.type === 'number' ? null : '' };
	switch (f.type) {
		case 'email':
			return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t) ? { value: t } : { error: `“${t}” is not an email address.` };
		case 'number': {
			const n = Number(t.replace(/[$,\s]/g, ''));
			return Number.isFinite(n) ? { value: n } : { error: `“${t}” is not a number.` };
		}
		case 'date':
			return /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(new Date(`${t}T00:00:00Z`).getTime())
				? { value: `${t} 00:00:00.000Z` }
				: { error: `“${t}” is not a date (YYYY-MM-DD).` };
		case 'select':
		case 'ref': {
			const hit = (f.options ?? []).find((o) => o.value === t);
			return hit ? { value: t } : { error: `“${t}” is not one of the choices for ${f.label}.` };
		}
		default:
			return { value: t };
	}
}

/**
 * The text a value shows as in the review (a choice by its label).
 * @param {Field} f
 * @param {string} text
 */
export function shown(f, text) {
	if (!text) return '(empty)';
	if (f.type === 'select' || f.type === 'ref') return (f.options ?? []).find((o) => o.value === text)?.label ?? text;
	return text;
}
