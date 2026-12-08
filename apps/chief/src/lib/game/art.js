/**
 * Kingdom Trail's pictures (Robert's art, docs/chief/game/images, sized
 * into static/game/): which scene a moment of the game is set in, who sits
 * across the table, and the badge for each Sphere level. Pure: the game's
 * rules never depend on a picture, and every picture has words beside it.
 */

const A = (/** @type {string} */ name) => `/game/${name}.webp`;

/** @typedef {{ src: string, alt: string }} Pic */
/** @typedef {'hail'|'rain'|'embers'|'none'} Weather */

/** The title card, for the start. */
export const TITLE = { src: A('title'), alt: 'Kingdom Trail: a work truck on a road at sunrise' };

/** You, by the start you chose. @type {Record<string, Pic>} */
export const YOU = {
	paycheck: { src: A('you-paycheck'), alt: 'A tradesman in a work jacket and knit cap' },
	side: { src: A('you-side'), alt: 'A young woman in a plaid shirt' },
	land: { src: A('you-land'), alt: 'An older man in a work coat' },
	shop: { src: A('you-shop'), alt: 'A shopkeeper in a field jacket' }
};

/** The five Sphere levels: the scene and the badge. */
export const LEVEL_ART = [
	{ scene: A('level-1'), badge: A('badge-1'), alt: 'A homestead: a cabin, a barn and a garden' },
	{ scene: A('level-2'), badge: A('badge-2'), alt: 'A trade yard: a sawmill, a forge and wagons at work' },
	{ scene: A('level-3'), badge: A('badge-3'), alt: 'An enterprise: a busy market square' },
	{ scene: A('level-4'), badge: A('badge-4'), alt: 'A domain: an estate with farms and orchards around it' },
	{ scene: A('level-5'), badge: A('badge-5'), alt: 'A kingdom: a walled city below the mountains' }
];

/** The open road, before the first level. */
export const ROAD = { src: A('trail-road'), alt: 'A man walks a dirt road beside his truck at sunset' };

/**
 * The scene for the season you are in: the level you have reached, or the
 * road before the first.
 * @param {number} reached 0–5
 * @returns {Pic}
 */
export function seasonScene(reached) {
	const l = LEVEL_ART[reached - 1];
	return l ? { src: l.scene, alt: l.alt } : ROAD;
}

/** Who sits across the table, by who they are. */
const THEM = {
	lord: { src: A('them-lord'), alt: 'A landholder in a robe, holding a scroll' },
	smith: { src: A('them-smith'), alt: 'A craftsman in a leather apron' },
	merchant: { src: A('them-merchant'), alt: 'A merchant with scales and a crate of goods' },
	traveler: { src: A('them-traveler'), alt: 'A neighbor in a traveling cloak, holding a scroll' }
};
const THEM_OF = /** @type {Record<string, keyof typeof THEM>} */ ({
	'Body shop': 'smith',
	'Tool owner': 'smith',
	'Plumber friend': 'smith',
	Supplier: 'merchant',
	Distributor: 'merchant',
	Buyer: 'merchant',
	Customer: 'merchant',
	'Big customer': 'merchant',
	Landlord: 'lord',
	'Your lender': 'lord'
});

/**
 * The portrait for a counterpart. Partners, neighbors, the school and
 * family are the traveler.
 * @param {string|undefined} who
 * @returns {Pic}
 */
export const counterpartArt = (who) => THEM[THEM_OF[who ?? ''] ?? 'traveler'];

const SCENES = {
	storm: { src: A('storm-truck'), alt: 'A work truck in a night storm, hail on the ground' },
	night: { src: A('night-truck'), alt: 'A man stands by his truck at night; the windshield is cracked' },
	home: { src: A('home-dusk'), alt: 'A farmhouse at dusk, a truck by the barn' },
	road: ROAD,
	homestead: { src: A('level-1'), alt: LEVEL_ART[0].alt },
	workshop: { src: A('level-2'), alt: LEVEL_ART[1].alt },
	market: { src: A('level-3'), alt: LEVEL_ART[2].alt },
	estate: { src: A('level-4'), alt: LEVEL_ART[3].alt }
};

/** Scenes for particular scenarios, and the weather over them. */
const BY_ID = /** @type {Record<string, [keyof typeof SCENES, Weather]>} */ ({
	hail: ['storm', 'hail'],
	flood: ['storm', 'rain'],
	fire: ['workshop', 'embers'],
	breakdown: ['night', 'none'],
	'c-breakdown': ['night', 'none'],
	illness: ['home', 'none'],
	'family-time': ['home', 'none'],
	gift: ['homestead', 'none'],
	school: ['homestead', 'none'],
	market: ['market', 'none'],
	'late-payment': ['market', 'none'],
	'c-late': ['market', 'none'],
	'title-dispute': ['estate', 'none'],
	guarantee: ['estate', 'none'],
	predatory: ['estate', 'none']
});

/**
 * The scene a scenario is set in, and its weather. By scenario where it
 * has its own; otherwise harmful forces happen at night, good
 * organizations where their kind of work is done, and what happens inside
 * your Sphere on the road.
 * @param {{ id: string, kind: string, counterpart?: string }} s
 * @returns {Pic & { weather: Weather, dim: boolean }}
 */
export function scenarioArt(s) {
	const hit = BY_ID[s.id];
	if (hit) return { ...SCENES[hit[0]], weather: hit[1], dim: s.kind === 'evil' || s.id === 'market' };
	if (s.kind === 'evil') return { ...SCENES.night, weather: 'none', dim: true };
	if (s.kind === 'natural') return { ...SCENES.storm, weather: 'rain', dim: false };
	if (s.kind === 'good') {
		const them = THEM_OF[s.counterpart ?? ''];
		const scene = them === 'merchant' ? 'market' : them === 'smith' ? 'workshop' : them === 'lord' ? 'estate' : 'homestead';
		return { ...SCENES[scene], weather: 'none', dim: false };
	}
	return { ...SCENES.road, weather: 'none', dim: false };
}
