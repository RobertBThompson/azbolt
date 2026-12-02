/**
 * The People tab's cards (Robert, 2 Dec 2026).
 *
 * "All cards are organizations." Every person is an organization of
 * their own, so a person's card is their organization, under their name,
 * and the person behind it is the next layer down ("the top layer is a
 * LinkedIn type layer, the layer below is a Facebook/texting personal
 * layer"). The Chief's own comes first, then people, then every other
 * organization, each by name.
 *
 * A person with no organization yet (signed out on the samples, or one
 * kept before every person had one) still gets a card, opening their
 * personal page, so nobody is missing from the list.
 */

/**
 * @typedef {{ id: string, name: string, code: string, spheres: string[], self: boolean, person?: string, blurb?: string }} CardOrg
 * @typedef {{ id: string, name: string, meta?: string, spheres?: string[], organization?: string,
 *             relationship?: string, role?: string, phone?: string, email?: string }} CardPerson
 * @typedef {{
 *   key: string, kind: 'you'|'person'|'organization', name: string, spheres: string[],
 *   org: CardOrg|null, person: CardPerson|null, href: string
 * }} Card
 */

/** @param {string} a @param {string} b */
const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });

/**
 * @param {CardOrg[]} orgs
 * @param {CardPerson[]} people
 * @returns {Card[]}
 */
export function cardsOf(orgs, people) {
	const folk = new Map(people.map((p) => [p.id, p]));
	const behind = new Map(people.filter((p) => p.organization).map((p) => [p.organization, p]));
	/** @type {Card[]} */
	const you = [];
	/** @type {Card[]} */
	const persons = [];
	/** @type {Card[]} */
	const bodies = [];
	const placed = new Set();
	for (const o of orgs) {
		const p = (o.person && folk.get(o.person)) || behind.get(o.id) || null;
		if (p) placed.add(p.id);
		const card = {
			key: o.id,
			kind: /** @type {Card['kind']} */ (o.self ? 'you' : p ? 'person' : 'organization'),
			name: p ? p.name : o.name,
			spheres: o.spheres,
			org: o,
			person: p,
			href: `/organizations/${o.id}`
		};
		(o.self ? you : p ? persons : bodies).push(card);
	}
	for (const p of people) {
		if (placed.has(p.id)) continue;
		persons.push({
			key: p.id,
			kind: 'person',
			name: p.name,
			spheres: p.spheres ?? [],
			org: null,
			person: p,
			href: `/people/${p.id}`
		});
	}
	persons.sort((a, b) => byName(a.name, b.name));
	bodies.sort((a, b) => byName(a.name, b.name));
	return [...you, ...persons, ...bodies];
}

/** The three ways to look at the list, in the order they are offered. */
export const SHOWS = /** @type {const} */ (['Everyone', 'People', 'Organizations']);

/**
 * @param {Card[]} cards
 * @param {typeof SHOWS[number]} show
 */
export function shown(cards, show) {
	if (show === 'People') return cards.filter((c) => c.kind === 'person');
	if (show === 'Organizations') return cards.filter((c) => c.kind !== 'person');
	return cards;
}
