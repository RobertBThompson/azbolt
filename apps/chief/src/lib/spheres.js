/**
 * F0 Shell — spheres.
 *
 * A sphere is an area of a life, not an entity in it: Family, Business,
 * Church, Career, Hobby, Children, Spouse. It is the lens a Chief is
 * looking through at a given moment, and the thing the app is really
 * about — spheres overlap, compete for the same hours, and run up
 * against each other, and deciding between them is the Chief's central
 * dilemma rather than a filing detail.
 *
 * A sphere is emphatically not an organization. An organization is a
 * person or a grouping of people and need not include the Chief at all;
 * "Spouse" is a sphere, while "Wife" and "Chief and Wife" are
 * organizations inside it.
 *
 * 'all' is both every sphere at once and the absence of one. A jot that
 * has not been placed is in All spheres, which is why there is no separate
 * "unsphered" state anywhere in the app: the default is a real answer,
 * not a blank waiting to be filled.
 *
 * This list is the prototype's stand-in. Real spheres are personal and
 * will be records a Chief writes, not a set shipped in the binary — the
 * seven below are illustrative, not canonical.
 *
 * Each carries three redundant channels, as every context signal in
 * Chief does: a muted hue, a swatch shape, and the name in mono caps.
 * Colour alone never has to survive colour-blindness or sunlight.
 *
 * Each also says, in a line, what it is for: a sphere is defined by its
 * purpose, not by who is in it (Nephi's two sets of plates held the
 * same people and the same years).
 *
 * @type {Record<string, { name: string, swatch: string, blurb: string }>}
 */
export const SPHERES = {
	all: { name: 'ALL SPHERES', swatch: 'var(--sph-all)', blurb: 'Every sphere at once' },
	family: { name: 'FAMILY', swatch: 'var(--sph-family)', blurb: 'The household as a whole' },
	spouse: { name: 'SPOUSE', swatch: 'var(--sph-spouse)', blurb: 'The two of you' },
	children: {
		name: 'CHILDREN',
		swatch: 'var(--sph-children)',
		blurb: 'Each of them, and all of them'
	},
	church: { name: 'CHURCH', swatch: 'var(--sph-church)', blurb: 'Callings, service, congregation' },
	career: { name: 'CAREER', swatch: 'var(--sph-career)', blurb: 'Your own work and standing' },
	business: { name: 'BUSINESS', swatch: 'var(--sph-business)', blurb: 'What you own and run' },
	hobby: { name: 'HOBBY', swatch: 'var(--sph-hobby)', blurb: 'Time that answers to nobody' }
};

/**
 * Spheres a person can be placed in are not limited to the list above.
 * A contact may belong to an area of life the Chief does not otherwise
 * deal in — "Australian Rugby" — and inventing one should cost nothing
 * more than typing it.
 *
 * A sphere with no colour of its own gets a stable one derived from
 * its name, so the same sphere looks the same everywhere without that
 * having to be stored.
 *
 * @param {string} key
 * @returns {{ name: string, swatch: string, blurb: string, custom: boolean }}
 */
export function derivedSphere(key) {
	// Muted, in the same saturation and lightness band as the set above,
	// so an invented sphere never looks louder than a real one.
	const HUES = ['#7a6a86', '#6b7f8c', '#8a6a5c', '#6f8060', '#87707f', '#6e7a95'];
	let h = 0;
	for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
	return {
		name: key.toUpperCase(),
		swatch: HUES[h % HUES.length],
		blurb: '',
		custom: true
	};
}
