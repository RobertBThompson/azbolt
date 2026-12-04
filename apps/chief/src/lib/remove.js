/**
 * What still points at a record, and the words to say so.
 *
 * Used before a delete: children PocketBase will cascade with the parent
 * are ignored, and anything else is listed so the Chief can move or
 * remove it first rather than seeing a silent failure.
 */

import { RELATIONS } from './seed.js';

/** @type {Record<string, { one: string, many: string }>} */
export const LABELS = {
	people: { one: 'person', many: 'people' },
	organizations: { one: 'organization', many: 'organizations' },
	org_links: { one: 'organization link', many: 'organization links' },
	sphere_overlaps: { one: 'sphere overlap', many: 'sphere overlaps' },
	spheres: { one: 'sphere', many: 'spheres' },
	assets: { one: 'asset', many: 'assets' },
	valuations: { one: 'valuation', many: 'valuations' },
	asset_links: { one: 'ownership link', many: 'ownership links' },
	claims: { one: 'claim', many: 'claims' },
	liabilities: { one: 'liability', many: 'liabilities' },
	cash_entries: { one: 'cash entry', many: 'cash entries' },
	endeavors: { one: 'endeavor', many: 'endeavors' },
	tasks: { one: 'task', many: 'tasks' },
	milestones: { one: 'milestone', many: 'milestones' },
	jots: { one: 'jot', many: 'jots' },
	reporting: { one: 'reporting link', many: 'reporting links' },
	jot_rules: { one: 'placement rule', many: 'placement rules' },
	jot_suggestions: { one: 'placement suggestion', many: 'placement suggestions' }
};

/**
 * Pointers that PocketBase deletes with the parent (cascadeDelete), so
 * they do not block removing it.
 * @type {Record<string, { collection: string, field: string }[]>}
 */
export const CASCADE = {
	people: [{ collection: 'reporting', field: 'who' }],
	organizations: [
		{ collection: 'org_links', field: 'from_org' },
		{ collection: 'org_links', field: 'to_org' },
		{ collection: 'asset_links', field: 'from_org' },
		{ collection: 'reporting', field: 'from_org' }
	],
	assets: [
		{ collection: 'valuations', field: 'asset' },
		{ collection: 'claims', field: 'asset' },
		{ collection: 'asset_links', field: 'to_asset' }
	],
	endeavors: [{ collection: 'milestones', field: 'endeavor' }],
	jots: [{ collection: 'jot_suggestions', field: 'jot' }]
};

/** Pointers not listed in seed.js RELATIONS, but that can still block a delete. */
const EXTRA = [
	{ collection: 'jots', field: 'task' },
	{ collection: 'jot_suggestions', field: 'organization' },
	{ collection: 'jot_suggestions', field: 'person' },
	{ collection: 'jot_suggestions', field: 'asset' },
	{ collection: 'jot_suggestions', field: 'rule' }
];

/** @returns {{ collection: string, field: string }[]} */
export function pointers() {
	/** @type {{ collection: string, field: string }[]} */
	const list = [];
	for (const [collection, fields] of Object.entries(RELATIONS)) {
		for (const field of fields) list.push({ collection, field });
	}
	return [...list, ...EXTRA];
}

/** @param {Record<string, any>} row @param {string} field @param {string} id */
export function holds(row, field, id) {
	const v = row[field];
	if (Array.isArray(v)) return v.includes(id);
	return v === id;
}

/** A short name for a row, for the message. @param {string} collection @param {Record<string, any>} row */
export function rowTitle(collection, row) {
	if (!row || typeof row !== 'object') return '';
	if (collection === 'people') {
		return [row.first_name, row.last_name].filter(Boolean).join(' ') || row.name || '';
	}
	if (typeof row.name === 'string' && row.name) return row.name;
	if (typeof row.title === 'string' && row.title) return row.title;
	if (typeof row.label === 'string' && row.label) return row.label;
	if (typeof row.keyword === 'string' && row.keyword) return row.keyword;
	if (typeof row.text === 'string' && row.text) {
		const t = row.text.trim();
		return t.length > 40 ? `${t.slice(0, 37)}...` : t;
	}
	if (typeof row.kind === 'string' && row.kind) return row.kind;
	return '';
}

/**
 * Everything in `rows` that still points at `id`.
 * @param {Record<string, Record<string, any>[]>} rows
 * @param {string} id
 * @returns {{ collection: string, field: string, ids: string[], titles: string[] }[]}
 */
export function usageFromRows(rows, id) {
	/** @type {{ collection: string, field: string, ids: string[], titles: string[] }[]} */
	const found = [];
	for (const { collection, field } of pointers()) {
		const hits = (rows[collection] ?? []).filter((r) => holds(r, field, id));
		if (!hits.length) continue;
		found.push({
			collection,
			field,
			ids: hits.map((r) => r.id),
			titles: hits.map((r) => rowTitle(collection, r))
		});
	}
	return found;
}

/**
 * Pointers that will not go away when this kind of record is deleted.
 * @param {string} kind collection being removed
 * @param {ReturnType<typeof usageFromRows>} usage
 */
export function blockingUsage(kind, usage) {
	const drop = new Set((CASCADE[kind] ?? []).map((c) => `${c.collection}:${c.field}`));
	return usage.filter((u) => !drop.has(`${u.collection}:${u.field}`));
}

/** @param {string[]} parts */
export function joinAnd(parts) {
	if (parts.length === 0) return '';
	if (parts.length === 1) return parts[0];
	if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
	return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

/**
 * Plain English for what still links to a record. Empty when nothing does.
 * @param {ReturnType<typeof usageFromRows>} usage
 */
export function describeUsage(usage) {
	if (!usage.length) return '';
	const parts = usage.map((u) => {
		const n = u.ids.length;
		const word = (LABELS[u.collection] ?? { one: u.collection, many: u.collection })[n === 1 ? 'one' : 'many'];
		const names = u.titles.slice(0, 3).join(', ');
		const more = u.titles.length > 3 ? `, and ${u.titles.length - 3} more` : '';
		return names ? `${n} ${word} (${names}${more})` : `${n} ${word}`;
	});
	const one = usage.length === 1 && usage[0].ids.length === 1;
	return `${joinAnd(parts)} still ${one ? 'links' : 'link'} to this. Remove or move ${one ? 'it' : 'those'} first.`;
}

/** Where a record opens, when it has its own page. @param {string} collection @param {string} id */
export function recordHref(collection, id) {
	const path = ({
		people: `/people/${id}`,
		organizations: `/organizations/${id}`,
		assets: `/records/assets/${id}`,
		endeavors: `/work/endeavors/${id}`,
		tasks: `/work/tasks/${id}`,
		jots: `/jot/${id}/sphere`,
		jot_rules: `/jot/rules/${id}`,
		liabilities: `/records/money/liabilities/${id}`,
		org_links: `/records/ownership/${id}`,
		asset_links: `/records/ownership/${id}`,
		plans: `/sphere/plans/${id}`
	})[collection];
	return path ?? '';
}

/**
 * Optional links that can be cleared without breaking the other record.
 * Identity links (a person organization's pointer at its person) and
 * required homes (an endeavor's organization) are not on this list.
 * @type {Set<string>}
 */
export const UNLINKABLE = new Set([
	'jots:people',
	'jots:assets',
	'jots:organization',
	'jot_rules:people',
	'jot_rules:assets',
	'jot_rules:organization',
	'jot_suggestions:person',
	'jot_suggestions:organization',
	'jot_suggestions:asset',
	'jot_suggestions:rule',
	'tasks:who',
	'reporting:reports_to',
	'reporting:to_org',
	'reporting:organization',
	'assets:parent'
]);

/** @param {string} collection @param {string} field */
export const isUnlinkable = (collection, field) => UNLINKABLE.has(`${collection}:${field}`);

/** Why this record still points at the one being deleted. */
const WHY = {
	'jots:people': 'This jot names them',
	'jots:assets': 'This jot names the asset',
	'jots:organization': 'This jot is filed with it',
	'tasks:who': 'This task is about them',
	'tasks:organization': 'This task belongs to it',
	'tasks:endeavor': 'This task is on this endeavor',
	'endeavors:organization': 'This endeavor belongs to it',
	'organizations:person': 'This is their organization',
	'reporting:reports_to': 'They report to this person',
	'reporting:to_org': 'They report to this one',
	'jot_rules:people': 'This rule names them',
	'jot_rules:assets': 'This rule names the asset',
	'jot_rules:organization': 'This rule files jots with it',
	'assets:parent': 'This sits inside it',
	'people:spheres': 'This person is in the sphere',
	'organizations:spheres': 'This organization is in the sphere'
};

/** @param {string} collection @param {string} field */
export function linkWhy(collection, field) {
	return WHY[/** @type {keyof typeof WHY} */ (`${collection}:${field}`)] || 'Still linked to this';
}

/**
 * @typedef {{ collection: string, field: string, id: string, title: string, href: string, canUnlink: boolean, why: string }} UsageItem
 */

/**
 * One row per linked record, with a page link when there is one.
 * @param {ReturnType<typeof usageFromRows>} usage
 * @returns {UsageItem[]}
 */
export function usageItems(usage) {
	return usage.flatMap((u) =>
		u.ids.map((id, i) => ({
			collection: u.collection,
			field: u.field,
			id,
			title: u.titles[i] || (LABELS[u.collection] ?? { one: u.collection }).one,
			href: recordHref(u.collection, id),
			canUnlink: isUnlinkable(u.collection, u.field),
			why: linkWhy(u.collection, u.field)
		}))
	);
}

/** @param {UsageItem[]} items */
export const allUnlinkable = (items) => items.length > 0 && items.every((i) => i.canUnlink);

/**
 * Patches that take `id` off optional links, and the links that must stay.
 * @param {string} id
 * @param {ReturnType<typeof usageFromRows>} usage
 * @param {Record<string, Record<string, any>[]>} rows
 * @returns {{ patches: { collection: string, id: string, patch: Record<string, any> }[], leftover: ReturnType<typeof usageFromRows> }}
 */
export function unlinkPatches(id, usage, rows) {
	/** @type {{ collection: string, id: string, patch: Record<string, any> }[]} */
	const patches = [];
	/** @type {ReturnType<typeof usageFromRows>} */
	const leftover = [];
	for (const u of usage) {
		if (!isUnlinkable(u.collection, u.field)) {
			leftover.push(u);
			continue;
		}
		for (const rid of u.ids) {
			const row = (rows[u.collection] ?? []).find((r) => r.id === rid);
			if (!row) continue;
			const v = row[u.field];
			patches.push({
				collection: u.collection,
				id: rid,
				patch: { [u.field]: Array.isArray(v) ? v.filter((x) => x !== id) : '' }
			});
		}
	}
	return { patches, leftover };
}
