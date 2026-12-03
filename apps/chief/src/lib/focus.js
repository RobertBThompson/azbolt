/**
 * Looking through a sphere: a sphere is your sight, not a container.
 *
 * Robert, 2 Dec 2026: "the sphere for me is my sight." Picking one
 * filters the app to what its organizations own, run and do. A sphere
 * can sit inside another as a branch ("Sub Spheres just become Spheres
 * and you can branch these"), and looking through a sphere takes in its
 * branches, all the way down: Family includes Kid1–Kid4. All spheres
 * shows everything.
 *
 * Overlap needs no setting. An organization placed in two spheres shows
 * in both; that is the overlap ("If you have an organization under both,
 * it will be its own overlapping when the filter is selected"). The 50% /
 * 25% overlaps of decision 10 are retired.
 *
 * `quiet` marks what is seen only through something else, set back
 * rather than left out: one step of share or control (build step 6,
 * sight.js). A list says how each of its records is reached with a
 * `throughOf`, and a total how much of each counts with a `shareOf`.
 */

/**
 * Which sphere each branch sits inside: branch id → parent id.
 * @typedef {Record<string, string>} Tree
 */

/**
 * A sphere and every branch under it, however deep. A tree that loops
 * (which the app refuses to save) still ends: a sphere is visited once.
 * @param {string} focus
 * @param {Tree} tree
 * @returns {Set<string>}
 */
export function within(focus, tree) {
	const seen = new Set([focus]);
	let grew = true;
	while (grew) {
		grew = false;
		for (const [child, parent] of Object.entries(tree)) {
			if (seen.has(parent) && !seen.has(child)) {
				seen.add(child);
				grew = true;
			}
		}
	}
	return seen;
}

/**
 * The spheres a sphere sits inside, nearest first: Kid2 → Family.
 * @param {string} key
 * @param {Tree} tree
 * @returns {string[]}
 */
export function lineage(key, tree) {
	/** @type {string[]} */
	const up = [];
	let at = tree[key];
	while (at && !up.includes(at) && at !== key) {
		up.push(at);
		at = tree[at];
	}
	return up;
}

/**
 * The spheres a sphere may be moved inside: any but itself and its own
 * branches, which would make a loop.
 * @param {string} key
 * @param {string[]} all  every sphere's id
 * @param {Tree} tree
 */
export function canSitInside(key, all, tree) {
	const below = within(key, tree);
	return all.filter((k) => !below.has(k));
}

/**
 * Whether a record is in view, from the spheres it is in: 100 when any
 * of them is the focus or one of its branches, otherwise 0. A record in
 * no sphere is in view under All spheres only.
 * @param {string[]} spheres  the spheres the record is in
 * @param {string} focus      a sphere id, or 'all'
 * @param {Tree} tree
 * @returns {number} 100 or 0
 */
export function strength(spheres, focus, tree) {
	if (focus === 'all') return 100;
	const seen = within(focus, tree);
	return spheres.some((s) => seen.has(s)) ? 100 : 0;
}

/**
 * A list as it reads through a focus: what is out of view left out, the
 * rest in the order it came in. What is reached only one step out,
 * through a share or control, stays in, quiet, with `through` saying
 * how ("through Child2's 1 of 6 shares of Household Group").
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {string} focus
 * @param {Tree} tree
 * @param {(item: T) => string} [throughOf]  how a record out of view is
 *   reached one step out, or ''
 * @returns {{ item: T, strength: number, quiet: boolean, through: string }[]}
 */
export function throughFocus(items, spheresOf, focus, tree, throughOf) {
	if (focus === 'all')
		return items.map((item) => ({ item, strength: 100, quiet: false, through: '' }));
	const seen = within(focus, tree);
	/** @type {{ item: T, strength: number, quiet: boolean, through: string }[]} */
	const out = [];
	for (const item of items) {
		if (spheresOf(item).some((s) => seen.has(s))) {
			out.push({ item, strength: 100, quiet: false, through: '' });
			continue;
		}
		const through = throughOf?.(item) ?? '';
		if (through) out.push({ item, strength: 0, quiet: true, through });
	}
	return out;
}

/**
 * A total as it reads through a focus, counting each record once:
 * `focused` is what is in view, in full; `related` is what is reached
 * only one step out, by the share of it that counts here (`shareOf`,
 * 0 to 1). Without a `shareOf` nothing one step out counts.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {(item: T) => number} valueOf
 * @param {string} focus
 * @param {Tree} tree
 * @param {(item: T) => number} [shareOf]
 */
export function focusTotal(items, spheresOf, valueOf, focus, tree, shareOf) {
	let focused = 0;
	let related = 0;
	if (focus === 'all') {
		for (const item of items) focused += valueOf(item);
		return { focused, related };
	}
	const seen = within(focus, tree);
	for (const item of items) {
		if (spheresOf(item).some((s) => seen.has(s))) focused += valueOf(item);
		else if (shareOf) {
			const part = shareOf(item);
			if (part > 0) related += Math.round(valueOf(item) * part);
		}
	}
	return { focused, related };
}

/**
 * The stand-in spheres' branches, so the samples show the idea:
 * Children sits inside Family.
 * @type {Tree}
 */
export const SAMPLE_TREE = { children: 'family' };
