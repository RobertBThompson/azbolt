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
 * `quiet` stays on what a list gives back: it marks what is seen only
 * through something else, set back rather than left out. Nothing is
 * quiet yet; one step of share or control (build step 6) will be.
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
 * rest in the order it came in.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {string} focus
 * @param {Tree} tree
 * @returns {{ item: T, strength: number, quiet: boolean }[]}
 */
export function throughFocus(items, spheresOf, focus, tree) {
	if (focus === 'all') return items.map((item) => ({ item, strength: 100, quiet: false }));
	const seen = within(focus, tree);
	return items
		.filter((item) => spheresOf(item).some((s) => seen.has(s)))
		.map((item) => ({ item, strength: 100, quiet: false }));
}

/**
 * A total as it reads through a focus. `related` stays for what will be
 * seen only through something else; it is 0 until then.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {(item: T) => number} valueOf
 * @param {string} focus
 * @param {Tree} tree
 */
export function focusTotal(items, spheresOf, valueOf, focus, tree) {
	let focused = 0;
	for (const { item } of throughFocus(items, spheresOf, focus, tree)) focused += valueOf(item);
	return { focused, related: 0 };
}

/**
 * The stand-in spheres' branches, so the samples show the idea:
 * Children sits inside Family.
 * @type {Tree}
 */
export const SAMPLE_TREE = { children: 'family' };
