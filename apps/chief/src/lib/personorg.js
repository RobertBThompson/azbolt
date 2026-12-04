/**
 * Person and Person Org: "The name is the same, but there are two
 * branches in the application."
 *
 * · Person is the contact side, "similar to Facebook or my local vcf
 *   file": how you reach them.
 * · Person Org is the associate side, "similar to LinkedIn type. I don't
 *   look at the person as a friend, but a SSN, for example. An
 *   associate. And so that's why I tie tasks and assets to the Person
 *   Org." It is an individual (C) organization that points at the
 *   person (`organizations.person`).
 *
 * Relationship and bond levels are future Dashboard metrics and are not
 * kept here.
 */

/** Plain labels for the two sides, in the Chief's own words. */
export const BRANCHES = {
	// "Friend" since 4 Dec 2026 (plan section 6): the People card is split
	// Friend | Associate. The key stays `contact`.
	contact: {
		label: 'Friend',
		long: 'Person (friend)',
		meta: 'Like your phone contacts: how you reach them, and how close you are.'
	},
	associate: {
		label: 'Associate',
		long: 'Person Org (associate)',
		meta: 'Like LinkedIn: someone you work with. Tasks and assets are tied to them.'
	}
};

/**
 * @typedef {{ name: string, code?: string, person?: string|null,
 *   members?: { who: string, role?: string }[] }} OrgLike
 */

/**
 * The person an organization stands for, when it is a Person Org.
 * @param {string} orgId
 * @param {{ orgs: Record<string, OrgLike> }} book
 * @returns {string|null}
 */
export function personOfOrg(orgId, book) {
	const o = book.orgs?.[orgId];
	if (!o) return null;
	if (o.person) return o.person;
	if (o.code === 'C') return o.members?.find((m) => m.role === 'self')?.who ?? null;
	return null;
}

/**
 * A person's Person Org (their associate side), or null when they are
 * only a contact so far.
 * @param {string} personId
 * @param {{ orgs: Record<string, OrgLike> }} book
 * @returns {string|null}
 */
export function personOrgOf(personId, book) {
	if (!personId) return null;
	for (const id of Object.keys(book.orgs ?? {})) {
		if (personOfOrg(id, book) === personId) return id;
	}
	return null;
}

/**
 * The fields for a new Person Org that stands for a person: the same
 * name, an individual (C), in the person's spheres.
 * @param {{ id: string, name: string, spheres?: string[] }} person
 */
export function personOrgFields(person) {
	return {
		name: String(person.name ?? '').trim() || 'Someone',
		code: 'C',
		person: person.id,
		spheres: [...(person.spheres ?? [])]
	};
}
