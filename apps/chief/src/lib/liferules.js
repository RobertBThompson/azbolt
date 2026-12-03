/**
 * Standing Rules: the must-dos and must-not-dos (guidelines, OSHA,
 * boundaries, taxes, laws). Distinct from jot placement rules, which
 * stay in jotrules.js and jot_rules.
 */

import { orgSpheres } from './assets.js';
import { pbDay, toPbDay } from './rows.js';

/**
 * @typedef {'do'|'dont'} RuleKind
 * @typedef {{
 *   title: string,
 *   kind: RuleKind,
 *   orgs: string[],
 *   endeavor: string|null,
 *   watch: string,
 *   guards: string,
 *   notes: string,
 *   at: string
 * }} LifeRule
 */

/** @param {RuleKind|string} kind */
export function kindLabel(kind) {
	return kind === 'dont' ? 'Must not' : 'Must';
}

/**
 * @param {Record<string, any>} r
 * @returns {LifeRule & { id: string }}
 */
export function lifeRuleFromRow(r) {
	const orgs = Array.isArray(r.organizations)
		? r.organizations.map(String).filter(Boolean)
		: r.organizations
			? [String(r.organizations)]
			: [];
	const watch = pbDay(r.watch_date);
	return {
		id: r.id,
		title: String(r.title ?? '').trim(),
		kind: r.kind === 'dont' ? 'dont' : 'do',
		orgs,
		endeavor: r.endeavor || null,
		watch: watch
			? `${watch.getFullYear()}-${String(watch.getMonth() + 1).padStart(2, '0')}-${String(watch.getDate()).padStart(2, '0')}`
			: '',
		guards: String(r.guards ?? ''),
		notes: String(r.notes ?? ''),
		at: String(r.created ?? '')
	};
}

/**
 * @param {Partial<LifeRule> & { title?: string, kind?: RuleKind, orgs?: string[] }} f
 * @param {string} [owner]
 */
export function lifeRuleToRow(f, owner) {
	/** @type {Record<string, any>} */
	const row = {};
	if (f.title !== undefined) row.title = String(f.title).trim();
	if (f.kind !== undefined) row.kind = f.kind === 'dont' ? 'dont' : 'do';
	if (f.orgs !== undefined) row.organizations = f.orgs.filter(Boolean);
	if (f.endeavor !== undefined) row.endeavor = f.endeavor || '';
	if (f.watch !== undefined) {
		const d = f.watch ? pbDay(f.watch) || (f.watch.length === 10 ? new Date(`${f.watch}T00:00:00`) : null) : null;
		row.watch_date = d ? toPbDay(d) : '';
	}
	if (f.guards !== undefined) row.guards = f.guards ?? '';
	if (f.notes !== undefined) row.notes = f.notes ?? '';
	if (owner) row.owner = owner;
	return row;
}

/**
 * Spheres a rule is alive in, through the organizations it is tied to.
 * A rule with no organizations yet is unplaced: it still shows in every
 * focus, so a Level 1 rule does not disappear.
 * @param {LifeRule} rule
 * @param {import('./assets.js').Book} [book]
 */
export function ruleSpheres(rule, book) {
	if (!rule.orgs.length) return [];
	/** @type {string[]} */
	const keys = [];
	for (const org of rule.orgs) keys.push(...orgSpheres(org, book));
	return [...new Set(keys)];
}

/**
 * @param {Record<string, LifeRule>} rules
 * @returns {(LifeRule & { id: string })[]}
 */
export function lifeRuleRows(rules) {
	return Object.entries(rules)
		.map(([id, r]) => ({ id, ...r }))
		.sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
}

/**
 * @param {string} title
 */
export function followThroughName(title) {
	const t = String(title ?? '').trim() || 'this rule';
	return `Follow through: ${t}`;
}
