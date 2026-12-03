/**
 * One step of share or control, for the sphere being looked through
 * (stakes and sight, step 6). The rules are in sight.js; this reads the
 * open book, the work and the focus, and answers for one record at a
 * time, so every list says the same thing about the same record.
 *
 * - `assetThrough(id)`: how an asset out of view is reached, or ''.
 * - `assetShare(id)`: how much of it counts here: 1 in view, a share one
 *   step out, 0 otherwise.
 * - `endeavorThrough(e)`, `taskThrough(t)`, `orgThrough(id)`: the same
 *   for an endeavor, a task (through its endeavor) and an organization.
 * - `reachedWorth()`: what the organizations one step out add to Value,
 *   Owed and never cashed, by the shares held from here, counting all
 *   they hold (sight.js, heldOutside).
 *
 * The sight is worked out again on each call: it is a few loops over
 * the links, and the focus or the book may have changed between calls.
 */
import {
	ASSETS,
	LIABILITIES,
	LINKS,
	ORGS,
	SHARE_UNITS,
	effectiveValue,
	ownersOf
} from './assets.js';
import * as rules from './sight.js';
import { branchesWithin } from './spheres.svelte.js';
import { shell } from './state.svelte.js';
import { work } from './work.svelte.js';

/** The sight of the current focus. */
export const seeing = () =>
	rules.sightOf(
		shell.sphere === 'all' ? null : branchesWithin(shell.sphere),
		/** @type {Record<string, rules.Org>} */ (ORGS),
		LINKS
	);

/** @param {string} id */
const endeavorName = (id) => work.endeavors.find((e) => e.id === id)?.name ?? 'one endeavor';

/**
 * The organizations an asset ends up with, and the part each holds,
 * following an asset held inside another up to its holders.
 * @param {string} assetId
 * @param {Set<string>} [seen]
 * @returns {{ org: string, part: number }[]}
 */
export function holdersOf(assetId, seen = new Set()) {
	if (seen.has(assetId)) return [];
	seen.add(assetId);
	const total = ASSETS[assetId]?.units ?? SHARE_UNITS;
	/** @type {{ org: string, part: number }[]} */
	const out = [];
	for (const l of ownersOf({ cls: 'asset', id: assetId })) {
		if (l.role !== 'Owner') continue;
		const part = l.units === null ? 1 : l.units / total;
		if (l.owner.cls === 'organization') out.push({ org: l.owner.id, part });
		else for (const h of holdersOf(l.owner.id, seen)) out.push({ org: h.org, part: part * h.part });
	}
	return out;
}

/** @param {string} assetId */
const assetSeen = (assetId) =>
	rules.assetSeen(holdersOf(assetId), seeing(), /** @type {Record<string, rules.Org>} */ (ORGS));

/** How an asset out of view is reached one step out, or ''. @param {string} id */
export const assetThrough = (id) => assetSeen(id).through;

/** How much of an asset counts in the current focus, 0 to 1. @param {string} id */
export const assetShare = (id) => {
	const s = assetSeen(id);
	return s.direct ? 1 : s.share;
};

/** How much of an organization counts in the current focus, 0 to 1. @param {string} id */
export const orgShare = (id) =>
	rules.shareInView(id, seeing(), /** @type {Record<string, rules.Org>} */ (ORGS));

/**
 * What heldOutside reads, from the open book.
 * @param {rules.Sight} sight
 * @returns {rules.Holdings}
 */
function holdings(sight) {
	const orgs = /** @type {Record<string, rules.Org>} */ (ORGS);
	return {
		links: LINKS,
		orgs,
		assets: ASSETS,
		valueOf: (id) => effectiveValue({ ...ASSETS[id], id }),
		loans: Object.values(LIABILITIES),
		assetInView: (id) => rules.assetSeen(holdersOf(id), sight, orgs).direct
	};
}

/**
 * What an organization one step out is worth from here: all it holds
 * that is not counted in full already, less what it owes, in cents.
 * @param {string} id
 */
export function outsideWorth(id) {
	const sight = seeing();
	const h = rules.heldOutside(id, sight, holdings(sight));
	return Math.round(h.value - h.owed);
}

/**
 * What the organizations reached one step out add, by the shares held
 * from here: their assets, their debts, and how much can never be
 * cashed, in cents. Control alone adds nothing.
 */
export function reachedWorth() {
	const sight = seeing();
	const orgs = /** @type {Record<string, rules.Org>} */ (ORGS);
	const b = holdings(sight);
	const out = { value: 0, owed: 0, never: 0 };
	for (const id of sight.reached.keys()) {
		const share = rules.shareInView(id, sight, orgs);
		if (share <= 0) continue;
		const h = rules.heldOutside(id, sight, b);
		out.value += h.value * share;
		out.owed += h.owed * share;
		out.never += h.never * share;
	}
	return {
		value: Math.round(out.value),
		owed: Math.round(out.owed),
		never: Math.round(out.never)
	};
}

/** @param {{ id: string, organization: string }} e */
export const endeavorThrough = (e) =>
	rules.endeavorThrough(e, seeing(), /** @type {Record<string, rules.Org>} */ (ORGS), endeavorName);

/** A task out of view, reached through its endeavor. @param {{ endeavor: string }} t */
export const taskThrough = (t) => {
	const e = work.endeavors.find((x) => x.id === t.endeavor);
	return e ? endeavorThrough(e) : '';
};

/** @param {string} id */
export const orgThrough = (id) =>
	rules.orgThrough(id, seeing(), /** @type {Record<string, rules.Org>} */ (ORGS), endeavorName);
