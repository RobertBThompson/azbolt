/**
 * Share and work (stakes and sight, step 6): two read-only figures, both
 * in dollars, so they add up with everything else.
 *
 * - **Share**: what the organizations in view hold of other
 *   organizations, by their shares. Child2: a sixth of Household Group,
 *   which holds Household Goodwill.
 * - **Work**: what the tasks they did added, from the rises logged with
 *   who did them. Child2: the token from sweeping the kitchen.
 *
 * And the projection: what the open tasks in view would add, and how
 * much of that counts here. "3 open tasks would add $300 to Household
 * Goodwill; $50 of it counts here."
 *
 * "Pride" was Robert's example; the figures are general. The same two
 * numbers say what a partner holds in a business and what their work
 * added to it.
 */

/** Kept in step with partners.js. */
const USUAL_SHARES = 10_000;

/**
 * @typedef {import('./sight.js').Sight} Sight
 * @typedef {import('./sight.js').Link} Link
 * @typedef {import('./sight.js').Org} Org
 */

/**
 * Shares the organizations in view hold of other organizations, largest
 * first.
 * @param {Sight} sight
 * @param {Link[]} links
 * @param {Record<string, Org>} orgs
 * @param {(orgId: string) => number} worthOf  an organization's net worth, in cents
 * @returns {{ holder: string, held: string, units: number, total: number, worth: number }[]}
 */
export function sharesHeld(sight, links, orgs, worthOf) {
	const out = [];
	for (const l of links) {
		if (l.role !== 'Owner') continue;
		if (l.owner.cls !== 'organization' || l.owned.cls !== 'organization') continue;
		if (l.owner.id === l.owned.id) continue;
		if (!sight.all && !sight.inView.has(l.owner.id)) continue;
		const total = orgs[l.owned.id]?.units || USUAL_SHARES;
		const units = l.units ?? 0;
		out.push({
			holder: l.owner.id,
			held: l.owned.id,
			units,
			total,
			worth: Math.round((worthOf(l.owned.id) * units) / total)
		});
	}
	return out.sort((a, b) => b.worth - a.worth);
}

/**
 * What the tasks done by organizations in view added, by who did them,
 * most first.
 * @param {Sight} sight
 * @param {{ doneBy: string, added: number }[]} rises
 * @returns {{ org: string, tasks: number, added: number }[]}
 */
export function workDone(sight, rises) {
	/** @type {Map<string, { org: string, tasks: number, added: number }>} */
	const by = new Map();
	for (const r of rises) {
		if (!r.doneBy || (!sight.all && !sight.inView.has(r.doneBy))) continue;
		const w = by.get(r.doneBy) ?? { org: r.doneBy, tasks: 0, added: 0 };
		w.tasks += 1;
		w.added += r.added;
		by.set(r.doneBy, w);
	}
	return [...by.values()].sort((a, b) => b.added - a.added);
}

/**
 * What the open tasks in view would add, asset by asset, and how much of
 * it counts here.
 * @param {{ asset: string, adds: number, share: number }[]} open  each
 *   open task's asset, what it would add in cents, and how much of that
 *   asset counts here (0 to 1)
 * @returns {{ asset: string, tasks: number, adds: number, here: number }[]}
 */
export function projection(open) {
	/** @type {Map<string, { asset: string, tasks: number, adds: number, here: number }>} */
	const by = new Map();
	for (const t of open) {
		if (t.adds <= 0) continue;
		const p = by.get(t.asset) ?? { asset: t.asset, tasks: 0, adds: 0, here: 0 };
		p.tasks += 1;
		p.adds += t.adds;
		p.here += t.adds * t.share;
		by.set(t.asset, p);
	}
	/* Rounded once, at the end, so three sixths of $100 are $50. */
	return [...by.values()]
		.map((p) => ({ ...p, here: Math.round(p.here) }))
		.sort((a, b) => b.adds - a.adds);
}
