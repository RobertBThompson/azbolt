/**
 * Organizations as choices for a picker, in three groups so a long list
 * stays usable (Robert, 5 Dec 2026: "too many organizations to scroll
 * through"): your own organizations first, then people (their Person
 * Orgs, by the person's name), then outside ones. Alphabetical in each.
 *
 * @param {Record<string, { name?: string, person?: string|null, outside?: boolean }>} orgs
 * @param {{ skip?: string[] }} [opts]
 * @returns {{ value: string, label: string, group: string }[]}
 */
export function orgChoices(orgs, opts = {}) {
	const skip = new Set(opts.skip ?? []);
	const bare = (/** @type {string} */ n) => n.replace(/\s*\(Person\)(\s+\w{4})?$/, '').trim();
	const rank = (/** @type {any} */ o) => (o?.person ? 1 : o?.outside ? 2 : 0);
	const GROUPS = ['Your organizations', 'People', 'Outside'];
	return Object.entries(orgs ?? {})
		.filter(([id]) => !skip.has(id))
		.map(([value, o]) => ({
			value,
			label: o?.person ? bare(String(o?.name ?? '')) : String(o?.name ?? 'Organization'),
			r: rank(o)
		}))
		.sort((a, b) => a.r - b.r || a.label.localeCompare(b.label))
		.map(({ value, label, r }) => ({ value, label, group: GROUPS[r] }));
}
