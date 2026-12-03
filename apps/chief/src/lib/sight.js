/**
 * One step of share or control (stakes and sight, step 6).
 *
 * Robert, 2 Dec: a sphere is your sight, and it sees one step, no
 * further. Picking Kid2 shows Child2, everything Child2 owns, runs and
 * does, and one step out: the organizations Child2 owns part of or
 * manages (Household Group), with their assets and endeavors, marked
 * "through Child2's 1 of 6 shares of Household Group" and set back. It
 * stops there, so Kid2 never grows into the whole system.
 *
 * - An **owner** sees the organization's assets and endeavors.
 * - A **manager of the whole** sees the same.
 * - A **manager of one endeavor** sees that endeavor and its tasks, not
 *   the organization's assets: deciding one thing is not holding them.
 *
 * Count once. In any view each asset is counted once: in full when an
 * organization in view holds it, by share when it is reached only
 * through a share, never both. Control is not benefit, so what is seen
 * only through managing counts nothing. Family counts all of Household
 * Goodwill; Kid2 counts a sixth.
 *
 * Money is not sight. What is shown stops one step out, but a share is
 * worth everything behind it: Child2's sixth of Household Group counts a
 * sixth of all Household Group holds, its half of Thompson Naef
 * included (`heldOutside`), so the figure agrees with her net worth.
 */

/** Kept in step with partners.js. */
const USUAL_SHARES = 10_000;

/**
 * @typedef {{ cls: string, id: string }} Node
 * @typedef {{ owner: Node, owned: Node, role: string, units: number|null, endeavor?: string }} Link
 * @typedef {{ name?: string, units?: number|null, spheres?: string[] }} Org
 * @typedef {{ via: string, role: 'Owner'|'Manager', units: number, endeavor: string }} Through
 *   one way an organization is reached: who in view holds or manages it
 * @typedef {{ all: boolean, inView: Set<string>, reached: Map<string, Through[]> }} Sight
 */

/**
 * What a focus sees: the organizations in view, and those reached one
 * step out from them, with how.
 * @param {Set<string>|null} seen  the spheres in view (the focus and its
 *   branches), or null for All spheres
 * @param {Record<string, Org>} orgs
 * @param {Link[]} links
 * @returns {Sight}
 */
export function sightOf(seen, orgs, links) {
	if (!seen) return { all: true, inView: new Set(Object.keys(orgs)), reached: new Map() };
	const inView = new Set(
		Object.entries(orgs)
			.filter(([, o]) => (o.spheres ?? []).some((s) => seen.has(s)))
			.map(([id]) => id)
	);
	/** @type {Map<string, Through[]>} */
	const reached = new Map();
	for (const l of links) {
		if (l.role !== 'Owner' && l.role !== 'Manager') continue;
		if (l.owner.cls !== 'organization' || l.owned.cls !== 'organization') continue;
		if (!inView.has(l.owner.id) || inView.has(l.owned.id)) continue;
		const list = reached.get(l.owned.id) ?? [];
		list.push({
			via: l.owner.id,
			role: /** @type {'Owner'|'Manager'} */ (l.role),
			units: l.units ?? 0,
			endeavor: l.role === 'Manager' ? (l.endeavor ?? '') : ''
		});
		reached.set(l.owned.id, list);
	}
	return { all: false, inView, reached };
}

/**
 * The ways an organization is reached that see its assets and
 * endeavors: owners and managers of the whole.
 * @param {string} orgId
 * @param {Sight} sight
 */
const wholeReach = (orgId, sight) =>
	(sight.reached.get(orgId) ?? []).filter((t) => t.role === 'Owner' || !t.endeavor);

/**
 * How much of an organization counts in view, 0 to 1: all of it when it
 * is in view, the shares held by organizations in view when it is
 * reached, never more than the whole.
 * @param {string} orgId
 * @param {Sight} sight
 * @param {Record<string, Org>} orgs
 */
export function shareInView(orgId, sight, orgs) {
	if (sight.all || sight.inView.has(orgId)) return 1;
	const total = orgs[orgId]?.units || USUAL_SHARES;
	const held = (sight.reached.get(orgId) ?? [])
		.filter((t) => t.role === 'Owner')
		.reduce((n, t) => n + t.units, 0);
	return Math.min(1, held / total);
}

/**
 * Why something is seen, in words: "through Child2's 1 of 6 shares of
 * Household Group", "through Anna managing Household Group", "through
 * Child2 leading Down Stairs". The first way is named; more are counted.
 * @param {string} orgId
 * @param {Through[]} ways
 * @param {Record<string, Org>} orgs
 * @param {(id: string) => string} [endeavorName]
 */
export function throughLine(orgId, ways, orgs, endeavorName = () => 'one endeavor') {
	if (!ways.length) return '';
	const name = (/** @type {string} */ id) => orgs[id]?.name ?? 'an organization';
	const first = ways.find((t) => t.role === 'Owner') ?? ways.find((t) => !t.endeavor) ?? ways[0];
	const total = orgs[orgId]?.units || USUAL_SHARES;
	const part =
		total === USUAL_SHARES
			? `${Number(((first.units / total) * 100).toFixed(2))}%`
			: `${first.units} of ${total} ${total === 1 ? 'share' : 'shares'}`;
	const said =
		first.role === 'Owner'
			? `through ${name(first.via)}'s ${part} of ${name(orgId)}`
			: first.endeavor
				? `through ${name(first.via)} leading ${endeavorName(first.endeavor)}`
				: `through ${name(first.via)} managing ${name(orgId)}`;
	const more = new Set(ways.map((t) => t.via)).size - 1;
	return more > 0 ? `${said}, and ${more} more` : said;
}

/**
 * How an asset is seen: in full, by a share one step out, or not at all.
 * `holders` are the organizations it ends up with and the part each
 * holds, 0 to 1.
 * @param {{ org: string, part: number }[]} holders
 * @param {Sight} sight
 * @param {Record<string, Org>} orgs
 * @returns {{ direct: boolean, share: number, through: string }}
 */
export function assetSeen(holders, sight, orgs) {
	if (sight.all || holders.some((h) => sight.inView.has(h.org)))
		return { direct: true, share: 1, through: '' };
	let share = 0;
	let through = '';
	for (const h of holders) {
		const ways = wholeReach(h.org, sight);
		if (!ways.length) continue;
		through ||= throughLine(h.org, ways, orgs);
		share += h.part * shareInView(h.org, sight, orgs);
	}
	return { direct: false, share: Math.min(1, share), through };
}

/**
 * @typedef {{
 *   links: Link[],
 *   orgs: Record<string, Org>,
 *   assets: Record<string, { units?: number, letGo?: boolean, parent?: string|null, liquidity?: string }>,
 *   valueOf: (assetId: string) => number|null,
 *   loans: { borrower: string, asset?: string|null, balance: number }[],
 *   assetInView: (assetId: string) => boolean
 * }} Holdings  what `heldOutside` reads
 */

/**
 * What an organization out of view holds, for counting by share: its
 * assets, its debts and how much can never be cashed, following its own
 * shares of other organizations all the way down. What is counted in
 * full already is left out: organizations in view, and assets an
 * organization in view holds. A loop stops rather than spinning.
 * @param {string} orgId
 * @param {Sight} sight
 * @param {Holdings} b
 * @param {Set<string>} [open]
 * @returns {{ value: number, owed: number, never: number }}
 */
export function heldOutside(orgId, sight, b, open = new Set()) {
	const out = { value: 0, owed: 0, never: 0 };
	if (open.has(orgId) || sight.inView.has(orgId)) return out;
	open.add(orgId);
	for (const l of b.links) {
		if (l.role !== 'Owner' || l.owner.cls !== 'organization' || l.owner.id !== orgId) continue;
		if (l.owned.cls === 'asset') {
			const a = b.assets[l.owned.id];
			/* A part is counted through its whole; one held in view is counted already. */
			if (!a || a.letGo || (a.parent && b.assets[a.parent]) || b.assetInView(l.owned.id)) continue;
			const v = b.valueOf(l.owned.id);
			if (v === null) continue;
			const part = l.units === null ? 1 : l.units / (a.units ?? USUAL_SHARES);
			out.value += v * part;
			if (a.liquidity === 'Never cashed') out.never += v * part;
		} else if (!sight.inView.has(l.owned.id)) {
			const share = l.units === null ? 1 : l.units / (b.orgs[l.owned.id]?.units || USUAL_SHARES);
			const sub = heldOutside(l.owned.id, sight, b, open);
			out.value += sub.value * share;
			out.owed += sub.owed * share;
			out.never += sub.never * share;
		}
	}
	for (const l of b.loans) {
		if (l.borrower !== orgId || (l.asset && b.assetInView(l.asset))) continue;
		out.owed += l.balance;
	}
	open.delete(orgId);
	return out;
}

/**
 * Why an endeavor out of view is seen one step out, or '' when it is
 * not: its organization is owned or managed from the view, or the
 * endeavor itself is led from it.
 * @param {{ id: string, organization: string }} e
 * @param {Sight} sight
 * @param {Record<string, Org>} orgs
 * @param {(id: string) => string} [endeavorName]
 */
export function endeavorThrough(e, sight, orgs, endeavorName) {
	if (sight.all) return '';
	const ways = (sight.reached.get(e.organization) ?? []).filter(
		(t) => t.role === 'Owner' || !t.endeavor || t.endeavor === e.id
	);
	return throughLine(e.organization, ways, orgs, endeavorName);
}

/**
 * Why an organization out of view is seen one step out, or ''.
 * @param {string} orgId
 * @param {Sight} sight
 * @param {Record<string, Org>} orgs
 * @param {(id: string) => string} [endeavorName]
 */
export const orgThrough = (orgId, sight, orgs, endeavorName) =>
	sight.all ? '' : throughLine(orgId, sight.reached.get(orgId) ?? [], orgs, endeavorName);
