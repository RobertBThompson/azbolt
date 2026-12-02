/**
 * Owners and managers between organizations (stakes and sight, step 3).
 *
 * Robert, 2 Dec: "Shares doesn't mean control. Neither does Stake.
 * Neither does affiliation. Managers control endeavors and task, owners
 * get the benefits from assets." And control "might be the most
 * important thing, since only people are the living forces."
 *
 * - An **owner** holds shares of an organization: its benefit, and its
 *   losses. An organization is split into its own number of shares
 *   (Household Group: 6), or the usual 10,000.
 * - A **manager** decides for it: the whole organization, or one of its
 *   endeavors only.
 *
 * Three rules, kept here and said plainly when broken:
 * 1. Shares never add up past the whole.
 * 2. No loops: what an organization owns (or manages) may not own (or
 *    manage) it back, directly or through others.
 * 3. Control ends in a person: follow the managers of the whole
 *    organization up, and a person must be reached. A person's own
 *    organization, and yours, decide for themselves.
 */

/** The usual number of shares, as for an asset. Kept in step with assets.js. */
export const USUAL_SHARES = 10_000;

/**
 * @typedef {{ cls: 'organization'|'asset', id: string }} Node
 * @typedef {{ id: string, owner: Node, owned: Node, role: string, units: number|null, endeavor?: string }} Link
 */

/**
 * How many shares an organization is split into.
 * @param {string} orgId
 * @param {Record<string, { name?: string, units?: number|null }>} orgs
 */
export const sharesOf = (orgId, orgs) => orgs[orgId]?.units || USUAL_SHARES;

/** @param {Link} l @param {string} orgId */
const onOrg = (l, orgId) => l.owned.cls === 'organization' && l.owned.id === orgId;

/** Who holds shares of an organization. @param {string} orgId @param {Link[]} links */
export const ownersOfOrg = (orgId, links) =>
	links.filter((l) => l.role === 'Owner' && onOrg(l, orgId) && l.owner.cls === 'organization');

/** Who decides for an organization, or one of its endeavors. @param {string} orgId @param {Link[]} links */
export const managersOfOrg = (orgId, links) =>
	links.filter((l) => l.role === 'Manager' && onOrg(l, orgId) && l.owner.cls === 'organization');

/**
 * The other way round: the organizations this one owns part of or
 * manages.
 * @param {string} orgId
 * @param {Link[]} links
 */
export const holdingsOf = (orgId, links) =>
	links.filter(
		(l) =>
			l.owner.cls === 'organization' &&
			l.owner.id === orgId &&
			l.owned.cls === 'organization' &&
			(l.role === 'Owner' || l.role === 'Manager')
	);

/**
 * Shares of an organization already held, leaving one link out (the one
 * being changed).
 * @param {string} orgId
 * @param {Link[]} links
 * @param {string} [except]
 */
export const sharesTaken = (orgId, links, except = '') =>
	ownersOfOrg(orgId, links)
		.filter((l) => l.id !== except)
		.reduce((n, l) => n + (l.units ?? 0), 0);

/**
 * A share as people read it: "1 of 6 shares, 16.67%".
 * @param {number|null} units
 * @param {number} total
 */
export function shareLine(units, total) {
	if (!units) return 'No share';
	const pct = Number(((units / total) * 100).toFixed(2));
	return total === USUAL_SHARES
		? `${pct}%`
		: `${units} of ${total} ${total === 1 ? 'share' : 'shares'}, ${pct}%`;
}

/**
 * Whether `from` already reaches `to` by links of one role, going from
 * holder to held: from owns something that owns … `to`.
 * @param {string} from
 * @param {string} to
 * @param {Link[]} links
 * @param {string} role
 */
export function reaches(from, to, links, role) {
	const seen = new Set();
	/** @type {string[]} */
	const queue = [from];
	while (queue.length) {
		const at = /** @type {string} */ (queue.shift());
		if (at === to) return true;
		if (seen.has(at)) continue;
		seen.add(at);
		for (const l of links) {
			if (
				l.role === role &&
				l.owner.cls === 'organization' &&
				l.owner.id === at &&
				l.owned.cls === 'organization'
			)
				queue.push(l.owned.id);
		}
	}
	return false;
}

/**
 * Why a new or changed link cannot be saved, in a sentence, or null when
 * it can.
 * @param {{ id?: string, holder: string, held: string, role: 'Owner'|'Manager',
 *           units?: number, total?: number, endeavor?: string }} want
 * @param {Link[]} links
 * @param {Record<string, { name?: string, units?: number|null }>} orgs
 */
export function partnerProblem(want, links, orgs) {
	const name = (/** @type {string} */ id) => orgs[id]?.name ?? 'That organization';
	const others = links.filter((l) => l.id !== (want.id ?? ''));
	if (!want.holder) return 'Choose who.';
	if (want.holder === want.held) return 'An organization cannot own or manage itself.';
	if (
		others.some(
			(l) =>
				l.role === want.role &&
				l.owner.id === want.holder &&
				onOrg(l, want.held) &&
				(l.endeavor ?? '') === (want.endeavor ?? '')
		)
	)
		return want.role === 'Owner'
			? `${name(want.holder)} already holds shares of it. Change that share instead.`
			: `${name(want.holder)} already manages ${want.endeavor ? 'that endeavor' : 'it'}.`;
	if (reaches(want.held, want.holder, others, want.role))
		return `${name(want.held)} already ${want.role === 'Owner' ? 'owns' : 'manages'} ${name(want.holder)}, directly or through others. That would go round in a circle.`;
	if (want.role === 'Owner') {
		const units = want.units ?? 0;
		if (!Number.isInteger(units) || units < 1) return 'Give it at least one whole share.';
		const total = want.total ?? sharesOf(want.held, orgs);
		const free = total - sharesTaken(want.held, others);
		if (units > free)
			return free > 0
				? `Only ${free} of its ${total} shares are left.`
				: `All ${total} of its shares are held already.`;
	}
	return null;
}

/**
 * Whether the total an organization is split into can change: not below
 * the shares already held.
 * @param {string} orgId
 * @param {number} total
 * @param {Link[]} links
 */
export function totalProblem(orgId, total, links) {
	if (!Number.isInteger(total) || total < 1) return 'Split it into at least one whole share.';
	const taken = sharesTaken(orgId, links);
	return total < taken ? `${taken} shares are held already: it cannot be split into fewer.` : null;
}

/**
 * Who in the end decides for an organization: follow the managers of the
 * whole organization upward until people are reached. A person's own
 * organization, and yours, decide for themselves.
 *
 * `none` means no manager is recorded; `living` that a person is reached.
 * Managers of one endeavor only decide for that endeavor, so they are
 * not followed.
 * @param {string} orgId
 * @param {Link[]} links
 * @param {Set<string>} people  the organizations that are a living person
 * @returns {{ living: boolean, none: boolean, people: string[] }}
 */
export function whoDecides(orgId, links, people) {
	if (people.has(orgId)) return { living: true, none: false, people: [orgId] };
	const whole = managersOfOrg(orgId, links).filter((l) => !l.endeavor);
	if (!whole.length) return { living: false, none: true, people: [] };
	/** @type {Set<string>} */
	const found = new Set();
	const seen = new Set([orgId]);
	/** @type {string[]} */
	const queue = whole.map((l) => l.owner.id);
	while (queue.length) {
		const at = /** @type {string} */ (queue.shift());
		if (seen.has(at)) continue;
		seen.add(at);
		if (people.has(at)) {
			found.add(at);
			continue;
		}
		for (const l of managersOfOrg(at, links)) if (!l.endeavor) queue.push(l.owner.id);
	}
	return { living: found.size > 0, none: false, people: [...found] };
}
