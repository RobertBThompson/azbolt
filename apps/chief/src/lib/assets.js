import { ORGS } from './data.js';
import { isMoneyCategory, isPaymentTied, monthlyAmount, tiedNetByOrg } from './money.js';

/**
 * The asset book — everything behind the Asset tab, in one place.
 *
 * Shaped like the Layer 4 ERD (asset_categories, assets, ownerships,
 * liabilities) so that replacing these fixtures with live rows is a
 * change of source and not of screens. Cash and asset events have no
 * confirmed table yet; they follow the lexicon's field lists.
 *
 * The rules the screens rely on live here rather than in the screens:
 *
 *   · Everything is an asset if it is not a person. A person is never an
 *     asset; the contract that binds one is.
 *   · Every asset has a place for a value, and net worth is assets minus
 *     liabilities. A value nobody has recorded is unknown, never zero:
 *     totals are the known value, with a count of what has none.
 *   · An asset can be owned by an asset, but every chain has to end at
 *     an organization. One that does not is flagged, not hidden.
 *   · A liability is debt against a specific asset, owed to a specific
 *     organization.
 *   · Net cash is Cash In minus Actual Expense. It is not profit.
 *
 * Every screen reads its numbers from the functions below, so the hub,
 * the lists and the detail pages cannot disagree with each other. Each
 * of them takes the book it reads (see SAMPLE_BOOK at the end) as its
 * last argument, and defaults to the sample book.
 */

/* ── Money and dates ────────────────────────────────────────────────── */

const DAY = 86_400_000;

const USD = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Rounded to the cent, as a magnitude. The epsilon keeps 1.005 from
 * becoming 1.00 through binary floating point.
 * @param {number} n
 */
const toCents = (n) => Math.round((Math.abs(n) + Number.EPSILON) * 100) / 100;

/**
 * An amount to the cent: "$1,240.00", "−$83.17". Money is never rounded
 * to the dollar where it is read as a record; see `short` for the one
 * place a compact figure is wanted.
 * @param {number|null|undefined} n
 */
export function money(n) {
	if (n === null || n === undefined || !Number.isFinite(n)) return '—';
	const c = toCents(n);
	const sign = n < 0 && c !== 0 ? '−' : '';
	return `${sign}$${USD.format(c)}`;
}

/**
 * For the three-up stat strip, where a seven-figure sum does not fit.
 * Compact on purpose: whole dollars below $10K, then K and M. Everywhere
 * an amount is read as a record, use `money`, which keeps the cents.
 * @param {number|null|undefined} n
 */
export function short(n) {
	if (n === null || n === undefined || !Number.isFinite(n)) return '—';
	const a = Math.abs(n);
	const sign = n < 0 && Math.round(a) !== 0 ? '−' : '';
	if (a >= 1e6) return `${sign}$${(a / 1e6).toFixed(2).replace(/\.?0+$/, '')}M`;
	if (a >= 1e4) return `${sign}$${Math.round(a / 1e3)}K`;
	return `${sign}$${Math.round(a).toLocaleString('en-US')}`;
}

/**
 * Always carries its sign, and the cents: "+$4,872.00", "−$310.50".
 * @param {number} n
 */
export const signed = (n) => `${n < 0 && toCents(n) !== 0 ? '−' : '+'}${money(Math.abs(n))}`;

/**
 * `short` with its sign, for a net figure in the stat strip beside two
 * compact ones.
 * @param {number} n
 */
export const shortSigned = (n) =>
	`${n < 0 && Math.round(Math.abs(n)) !== 0 ? '−' : '+'}${short(Math.abs(n))}`;

/**
 * What a typed amount says, checked. An amount is a positive number with
 * at most two decimals; commas and a leading $ are allowed because people
 * type them. Nothing is guessed: an empty field is not an amount.
 *
 * @param {string|null|undefined} text
 * @returns {{ ok: true, value: number } | { ok: false, reason: string }}
 */
export function parseAmount(text) {
	const s = String(text ?? '')
		.trim()
		.replace(/^\$/, '')
		.replace(/,/g, '');
	if (!s) return { ok: false, reason: 'Enter an amount.' };
	if (!/^\d*(\.\d*)?$/.test(s) || s === '.')
		return { ok: false, reason: 'Use numbers only, like 1240.50.' };
	if (/\.\d{3,}$/.test(s)) return { ok: false, reason: 'Use at most two decimals, like 1240.50.' };
	const value = Number(s);
	if (!Number.isFinite(value)) return { ok: false, reason: 'Use numbers only, like 1240.50.' };
	if (value <= 0) return { ok: false, reason: 'The amount has to be more than zero.' };
	return { ok: true, value };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** @param {Date} d */
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * A date as a person would say it from today: "Today", "Friday",
 * "3 days ago", "20 Nov", "Aug 2025".
 * @param {Date} d
 * @param {Date} [now]
 */
export function dayLabel(d, now = new Date()) {
	const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY);
	if (diff === 0) return 'Today';
	if (diff === 1) return 'Tomorrow';
	if (diff === -1) return 'Yesterday';
	if (diff > 1 && diff < 7) return WEEKDAYS[d.getDay()];
	if (diff < -1 && diff > -14) return `${-diff} days ago`;
	if (d.getFullYear() === now.getFullYear()) return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
	return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * "Today" mid-sentence is "today"; "3 Aug" and "Friday" stay as they are.
 * @param {string} label
 */
export const inSentence = (label) =>
	['Today', 'Tomorrow', 'Yesterday'].includes(label) ? label.toLowerCase() : label;

/**
 * Fixture dates are stored as an age in days, so the prototype reads as
 * current whenever it is opened instead of drifting into the past.
 * @param {number} n
 * @param {Date} [now]
 */
const daysAgo = (n, now = new Date()) => new Date(startOfDay(now).getTime() - n * DAY);

/** @param {string} name */
export const slug = (name) =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');

/* ── Categories ─────────────────────────────────────────────────────── */

/**
 * A list the Chief edits, not an enum. This is the lexicon's set, plus
 * Art, which is the kind of thing a Chief adds for themselves.
 */
const CATEGORY_NAMES = [
	'Real estate',
	'Vehicle',
	'Equipment',
	'Art',
	'Money',
	'Cash account',
	'Savings account',
	'Investment',
	'Stock',
	'Copyright',
	'Patent',
	'Trademark',
	'Contract',
	'MOU',
	'Company goodwill',
	'Accounts receivable',
	'Prepaid expense',
	'Product',
	'Services',
	'Skills',
	'Consulting',
	'Labor',
	'Inventory',
	'Office space',
	'Office supplies',
	'Department'
];

/** @type {{ id: string, name: string }[]} */
export const ASSET_CATEGORIES = CATEGORY_NAMES.map((name) => ({ id: slug(name), name }));

/**
 * @param {string} id
 * @param {{ categories: { id: string, name: string }[] }} [book]
 */
export const categoryName = (id, book = currentBook()) =>
	book.categories.find((c) => c.id === id)?.name ?? id;

/* ── Assets ─────────────────────────────────────────────────────────── */

/**
 * @typedef {'Ownership token'|'Title / provenance'|'Agreement'|'Statement'|
 *           'Storage record'|'Insurance'|'Movement authorization'|'Receipt'} ClaimKind
 * @typedef {{ kind: ClaimKind, detail: string, verified: boolean, link?: string }} Claim
 */

/** The kinds of proof a claim can be. Receipt is proof of purchase. */
export const CLAIM_KINDS = [
	'Ownership token',
	'Title / provenance',
	'Agreement',
	'Statement',
	'Storage record',
	'Insurance',
	'Movement authorization',
	'Receipt'
];

/**
 * @typedef {'now'|'soon'|'later'|'done'} AssetStage
 *
 * @typedef {{
 *   name: string, category: string, blurb: string,
 *   value: number|null, valuedDaysAgo: number|null,
 *   quantity: number, rights: string, period: string,
 *   tangibility: 'Tangible'|'Intangible',
 *   liquidity: 'Liquid'|'Not liquid',
 *   inventory: 'Inventory'|'Not inventory',
 *   notes: string, claims: Claim[],
 *   endeavors: string[], storage: string,
 *   movement?: string, letGo?: boolean,
 *   stage?: AssetStage, stageSetDaysAgo?: number|null,
 *   parent?: string|null, valueMode?: ValueMode,
 *   group?: string|null,
 *   licensedFrom?: string|null, licenseTerms?: string, licenseEnds?: Date|null,
 *   moneyKind?: string, reviewCadence?: string,
 *   unit?: string, stakeUnits?: number|null
 * }} Asset
 *   `unit` is what the value is counted in: 'usd' (the default) or
 *   another unit such as 'tokens', which never mixes into money totals.
 *   `stakeUnits` is how many units it is divided into for stakes
 *   ("1 of 6"); null is 10,000.
 *   moneyKind and reviewCadence belong to Money assets (decision 32).
 *
 * `parent` and `valueMode` are decision 6. An asset may sit inside
 * another (a work in a collection, a room in a house), to any depth.
 * The value comes from exactly one place, never both:
 *   'whole'  (the default) the asset's own valuation covers it and all of
 *            its parts. A part's own figure is shown on the part, and is
 *            not added again.
 *   'parts'  the asset has no figure of its own: it is the sum of its
 *            parts. An own value recorded anyway is not counted.
 * A lease or contract is never a part: it is its own Contract asset.
 *
 * An asset has no spheres of its own (decision 16): it is in the spheres
 * of the organizations that own it. See assetSpheres.
 *
 * @typedef {'whole'|'parts'} ValueMode
 */

/** Claims that speak to who holds the thing, as opposed to where it is. */
const OWNERSHIP_CLAIMS = ['Ownership token', 'Title / provenance', 'Agreement', 'Statement'];

/** @type {Record<string, Asset>} */
export const ASSETS = {
	'family-home': {
		name: 'Family home',
		category: 'real-estate',
		blurb: 'Primary residence.',
		value: 485000,
		valuedDaysAgo: 120,
		quantity: 1,
		rights: 'Owned',
		period: 'Since June 2021',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Title / provenance', detail: 'Deed recorded', verified: true },
			{ kind: 'Insurance', detail: 'Homeowner policy · active', verified: true }
		],
		endeavors: ['build-family'],
		storage: ''
	},
	'family-car': {
		name: 'Family car',
		category: 'vehicle',
		blurb: 'Used for both family and work — one record, not two.',
		value: 24500,
		valuedDaysAgo: 60,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Title / provenance', detail: 'Title on file', verified: true },
			{ kind: 'Insurance', detail: 'Auto policy · active', verified: true }
		],
		endeavors: [],
		storage: ''
	},
	'delivery-van': {
		name: 'Delivery van',
		category: 'vehicle',
		blurb: 'Carries the build-out crew and their materials.',
		value: 31000,
		valuedDaysAgo: 200,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Title / provenance', detail: 'Title held by the lender', verified: true },
			{ kind: 'Insurance', detail: 'Commercial policy · active', verified: true }
		],
		endeavors: ['build'],
		storage: ''
	},
	'storage-racking': {
		stage: 'soon',
		stageSetDaysAgo: 12,
		name: 'Storage racking',
		category: 'equipment',
		blurb: 'Leased, not owned: Azbolt runs it and answers for it.',
		value: 18600,
		valuedDaysAgo: 30,
		quantity: 42,
		rights: 'Leased',
		period: '36 months from February',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Agreement', detail: 'Lease agreement · signed', verified: true },
			{ kind: 'Storage record', detail: 'Installed at the storage site', verified: true }
		],
		endeavors: ['build'],
		storage: 'Installed · storage site'
	},
	'azbolt-operating': {
		name: 'Azbolt operating account',
		category: 'money',
		moneyKind: 'bank',
		reviewCadence: 'weekly',
		blurb: 'Where the company is paid and pays from.',
		value: 42300,
		valuedDaysAgo: 2,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Intangible',
		liquidity: 'Liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Statement', detail: 'Latest statement on file', verified: true }],
		endeavors: [],
		storage: ''
	},
	'household-savings': {
		name: 'Household savings',
		category: 'money',
		moneyKind: 'savings',
		reviewCadence: 'monthly',
		blurb: 'Set aside; not for running costs.',
		value: 18900,
		valuedDaysAgo: 12,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Intangible',
		liquidity: 'Liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Statement', detail: 'Latest statement on file', verified: true }],
		endeavors: [],
		storage: ''
	},

	'capital-one-5246': {
		name: 'Capital One 5246',
		category: 'money',
		blurb: 'Household checking.',
		value: 6840,
		valuedDaysAgo: 3,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Intangible',
		liquidity: 'Liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Statement', detail: 'Latest statement on file', verified: true }],
		endeavors: [],
		storage: '',
		moneyKind: 'bank',
		reviewCadence: 'weekly'
	},
	'ethereum-wallet': {
		stage: 'later',
		name: 'Ethereum Wallet',
		category: 'money',
		blurb: 'Crypto wallet held with the household accounts.',
		value: 4120,
		valuedDaysAgo: 20,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Intangible',
		liquidity: 'Liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Statement', detail: 'Latest statement on file', verified: true }],
		endeavors: [],
		storage: '',
		moneyKind: 'crypto_wallet',
		reviewCadence: 'weekly'
	},
	'build-suite-code': {
		name: 'Build Suite source code',
		category: 'copyright',
		blurb: 'The software itself, and the right to license it.',
		value: 150000,
		valuedDaysAgo: 90,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Intangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Agreement', detail: 'Assignment to Azbolt · signed', verified: true }],
		endeavors: ['build', 'website'],
		storage: ''
	},
	'carmen-contract': {
		name: 'Operations contract — Carmen Ruiz',
		category: 'contract',
		blurb: 'A person is never an asset. The contract that binds one is.',
		value: null,
		valuedDaysAgo: null,
		quantity: 1,
		rights: 'Contracted',
		period: 'January to December',
		tangibility: 'Intangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Agreement', detail: 'Signed agreement', verified: true }],
		endeavors: ['build'],
		storage: ''
	},
	// The lease is its own asset (decision 6), not a part of the racking:
	// it is what Azbolt actually holds. Nobody has put a value on it yet.
	'racking-lease': {
		stage: 'soon',
		name: 'Storage racking lease',
		category: 'contract',
		blurb: 'The right to use the racking for 36 months. The racking itself is the lessor’s.',
		value: null,
		valuedDaysAgo: null,
		quantity: 1,
		rights: 'Contracted',
		period: '36 months from February',
		tangibility: 'Intangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [{ kind: 'Agreement', detail: 'Lease agreement · signed', verified: true }],
		endeavors: ['build'],
		storage: ''
	},
	'nfta-014': {
		stage: 'later',
		name: 'NFTA artwork #014',
		category: 'art',
		blurb: 'Tangible artwork with a tokenised claim.',
		value: 48000,
		valuedDaysAgo: 102,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Ownership token', detail: 'Verified · wallet linked', verified: true },
			{ kind: 'Title / provenance', detail: '2 documents', verified: true },
			{ kind: 'Storage record', detail: 'Secure facility', verified: true },
			{ kind: 'Insurance', detail: 'Active policy', verified: true },
			{ kind: 'Movement authorization', detail: 'No open movement', verified: false }
		],
		endeavors: [],
		storage: 'Secure storage · no transit'
	},
	'nfta-022': {
		stage: 'later',
		name: 'NFTA artwork #022',
		category: 'art',
		blurb: 'Held inside the Studio collection.',
		parent: 'studio-collection',
		value: 39000,
		valuedDaysAgo: 102,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Ownership token', detail: 'Verified · wallet linked', verified: true },
			{ kind: 'Storage record', detail: 'Secure facility', verified: true },
			{ kind: 'Movement authorization', detail: 'Requested · not yet approved', verified: false }
		],
		endeavors: [],
		storage: 'Secure storage · movement requested',
		movement: 'Movement pending'
	},
	'studio-collection': {
		stage: 'later',
		name: 'Studio collection',
		category: 'art',
		blurb: 'Four linked works held together, valued as one.',
		valueMode: 'whole',
		value: 64000,
		valuedDaysAgo: 425,
		quantity: 4,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [
			{ kind: 'Title / provenance', detail: 'Partially documented', verified: false },
			{ kind: 'Storage record', detail: 'Secure facility', verified: true }
		],
		endeavors: [],
		storage: 'Secure storage'
	},
	'car-insurance': {
		name: 'Car insurance policy',
		category: 'contract',
		blurb: 'Coverage on the family car.',
		value: 0,
		valuedDaysAgo: 40,
		quantity: 1,
		rights: 'Held',
		period: 'Annual',
		tangibility: 'Intangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [],
		endeavors: [],
		storage: ''
	},
	'upright-piano': {
		stage: 'later',
		stageSetDaysAgo: 40,
		name: 'Upright piano',
		category: 'equipment',
		blurb: '',
		value: 3200,
		valuedDaysAgo: 300,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [],
		endeavors: [],
		storage: 'In the front room'
	},
	'office-printer': {
		name: 'Office printer',
		category: 'equipment',
		blurb: 'Sold when the office went paperless.',
		value: 0,
		valuedDaysAgo: 20,
		quantity: 1,
		rights: 'Owned',
		period: '',
		tangibility: 'Tangible',
		liquidity: 'Not liquid',
		inventory: 'Not inventory',
		notes: '',
		claims: [],
		endeavors: [],
		storage: '',
		stage: 'done',
		letGo: true
	}
};

/**
 * @typedef {Asset & {
 *   id: string, ownValue: number|null, covered: boolean, rollup: ValueSum|null,
 *   counted: ValueSum
 * }} AssetRow
 *   `value` is what the asset is worth by its value mode (for 'parts', the
 *   known sum of its parts, or null when none is known); `ownValue` is
 *   the figure recorded on it. `covered` is true for a part, whose value
 *   is already inside its parent's: totals skip it. `rollup` is the parts
 *   sum, for a 'parts' asset only. `counted` is what the asset adds to an
 *   all-in total (see `assetRow`).
 */

/** @param {Asset|null|undefined} a @returns {ValueMode} */
export const valueModeOf = (a) => (a?.valueMode === 'parts' ? 'parts' : 'whole');

/**
 * The asset this one is a part of, if that is an asset still held. A
 * parent that is missing or let go leaves the part standing on its own.
 * @param {string} id
 * @param {Book} [book]
 * @returns {string|null}
 */
export function parentOf(id, book = currentBook()) {
	const p = assetOf(id, book)?.parent;
	if (!p || p === id) return null;
	const pa = assetOf(p, book);
	return pa && isHeld(pa) ? p : null;
}

/**
 * The parts still held directly inside an asset.
 * @param {string} id
 * @param {Book} [book]
 * @returns {string[]}
 */
export const partsOf = (id, book = currentBook()) =>
	Object.keys(book.assets).filter((k) => k !== id && isHeld(book.assets[k]) && parentOf(k, book) === id);

/**
 * How much of a part is held apart from its parent: the Owner units its
 * own organizations hold, out of 10,000 (0 to 1). A part with no Owner
 * link of its own is held with its parent (0). Unrecorded units hold
 * nothing measurable, so they count as 0 here.
 * @param {string} id
 * @param {Book} [book]
 */
export function heldApart(id, book = currentBook()) {
	if (parentOf(id, book) === null) return 0;
	const units = book.assetLinks
		.filter((l) => l.owned === id && l.role === 'Owner' && l.owner.cls === 'organization')
		.reduce((n, l) => n + (l.units ?? 0), 0);
	return Math.min(units, SHARE_UNITS) / SHARE_UNITS;
}

/**
 * An asset's own figure by its value mode, before anything held apart is
 * taken out: its valuation for 'whole', the sum of its parts' figures for
 * 'parts'. Unknown counts as 0 here; `rollup` is where unknowns are counted.
 * @param {string} id
 * @param {Book} book
 * @param {Set<string>} seen
 * @returns {number}
 */
function grossOf(id, book, seen) {
	const a = assetOf(id, book);
	if (!a || !isHeld(a) || seen.has(id)) return 0;
	const next = new Set(seen).add(id);
	if (valueModeOf(a) === 'whole') return typeof a.value === 'number' && Number.isFinite(a.value) ? a.value : 0;
	return partsOf(id, book).reduce((n, p) => n + grossOf(p, book, next), 0);
}

/**
 * What is inside a whole-valued figure but belongs to someone else: each
 * part's share held apart, and the held-apart pieces inside the rest.
 * @param {string} id
 * @param {Book} book
 * @param {Set<string>} seen
 * @returns {number}
 */
function carvedOut(id, book, seen) {
	if (seen.has(id)) return 0;
	const next = new Set(seen).add(id);
	let out = 0;
	for (const p of partsOf(id, book)) {
		const f = heldApart(p, book);
		out += f * grossOf(p, book, next) + (1 - f) * carvedOut(p, book, next);
	}
	return out;
}

/**
 * What an asset is worth to whoever holds it, as a ValueSum, never
 * counting anything twice (decision 6):
 *   'whole'  its valuation, less whatever of its parts is held apart by
 *            other organizations (they count that themselves);
 *   'parts'  the sum of its parts, each less the share held apart.
 * A 'parts' asset with no parts has nothing to add up, so it is one item
 * without a value. A loop in the parents stops where it comes back.
 * @param {string} id
 * @param {Book} [book]
 * @param {Set<string>} [seen]
 * @returns {ValueSum & { ids: string[], missing: string[] }}
 */
export function rollup(id, book = currentBook(), seen = new Set()) {
	const out = { total: 0, valued: 0, unvalued: 0, ids: /** @type {string[]} */ ([]), missing: /** @type {string[]} */ ([]) };
	const a = assetOf(id, book);
	if (!a || !isHeld(a) || seen.has(id)) return out;
	const next = new Set(seen).add(id);
	if (valueModeOf(a) === 'whole') {
		if (typeof a.value === 'number' && Number.isFinite(a.value)) {
			out.total = Math.max(0, a.value - carvedOut(id, book, seen));
			out.valued = 1;
			out.ids.push(id);
		} else if (isMoneyCategory(a.category)) {
			// A bank account without a balance is not "an asset without a value".
			out.ids.push(id);
		} else {
			out.unvalued = 1;
			out.missing.push(id);
		}
		return out;
	}
	const parts = partsOf(id, book);
	if (!parts.length) {
		out.unvalued = 1;
		out.missing.push(id);
		return out;
	}
	for (const p of parts) {
		const keep = 1 - heldApart(p, book);
		if (keep <= 0) continue;
		const r = rollup(p, book, next);
		out.total += r.total * keep;
		out.valued += r.valued;
		out.unvalued += r.unvalued;
		out.ids.push(...r.ids);
		out.missing.push(...r.missing);
	}
	return out;
}

/**
 * An asset as a row: its value by its mode, whether it is a part, and
 * what of it goes into an all-in total.
 * @param {string} id
 * @param {Book} [book]
 * @returns {AssetRow}
 */
export function assetRow(id, book = currentBook()) {
	const a = /** @type {Asset} */ (assetOf(id, book));
	const parts = valueModeOf(a) === 'parts';
	const r = rollup(id, book);
	const sum = { total: r.total, valued: r.valued, unvalued: r.unvalued };
	const part = parentOf(id, book) !== null;
	const apart = heldApart(id, book);
	return {
		id,
		...a,
		ownValue: a.value,
		value: parts ? (r.valued ? r.total : null) : a.value,
		covered: part && apart === 0,
		rollup: parts ? sum : null,
		// A top-level asset counts its net figure; a part counts only the
		// share held apart from its parent (the rest is in the parent's).
		counted: !part
			? sum
			: apart > 0
				? { total: r.total * apart, valued: r.valued, unvalued: r.unvalued }
				: { total: 0, valued: 0, unvalued: 0 }
	};
}

/** The same four stages as tasks (decision 36). */
/** @type {{ key: AssetStage, label: string }[]} */
export const ASSET_STAGES = [
	{ key: 'now', label: 'Now' },
	{ key: 'soon', label: 'Soon' },
	{ key: 'later', label: 'Later' },
	{ key: 'done', label: 'Done' }
];

const STAGE_KEYS = ASSET_STAGES.map((s) => s.key);

/** @param {unknown} s @returns {s is AssetStage} */
export const isAssetStage = (s) => STAGE_KEYS.includes(/** @type {AssetStage} */ (s));

/** @param {string} s */
export const stageLabel = (s) => ASSET_STAGES.find((x) => x.key === s)?.label ?? 'Now';

/**
 * An asset's focus stage. A let-go record is Done, even if no stage was
 * stored. Anything unknown is Now.
 * @param {{ stage?: string|null, letGo?: boolean }|null|undefined} a
 * @returns {AssetStage}
 */
export const stageOf = (a) => {
	if (!a) return 'now';
	if (a.letGo) return 'done';
	return isAssetStage(a.stage) ? a.stage : 'now';
};

/**
 * Still held: not Done and not let-go (decision 36).
 * @param {{ stage?: string|null, letGo?: boolean }|null|undefined} a
 */
export const isHeld = (a) => Boolean(a) && stageOf(a) !== 'done';

/**
 * Assets still held, with their history.
 * @param {Book} [book]
 * @returns {AssetRow[]}
 */
export function activeAssets(book = currentBook()) {
	return Object.entries(book.assets)
		.filter(([, a]) => isHeld(a))
		.map(([id]) => assetRow(id, book));
}

/**
 * One asset, or null. Never another asset in its place.
 * @param {string|null|undefined} id
 * @param {Book} [book]
 * @returns {Asset|null}
 */
export const assetOf = (id, book = currentBook()) =>
	id && Object.hasOwn(book.assets, id) ? book.assets[id] : null;

/**
 * @typedef {{ total: number, valued: number, unvalued: number }} ValueSum
 *   `total` is the sum of the values that are known. `unvalued` counts
 *   the items with no value at all — they are never added in as zero.
 *   A recorded 0 is a value, and is counted in `valued`.
 */

/**
 * Adds up a list without counting anything twice (decision 6): a part
 * (`covered`) is already inside its parent's figure and is skipped, and
 * a 'parts' asset counts its parts (`rollup`), not a figure of its own.
 * Asset rows bring `counted`, which already says this; plain `{ value }`
 * items are simply added.
 * Anything counted in another unit (tokens) is left out: it is never money.
 * @param {{ value?: number|null, covered?: boolean, rollup?: ValueSum|null, counted?: ValueSum, unit?: string }[]} list
 * @returns {ValueSum}
 */
export function sumValue(list) {
	let total = 0;
	let valued = 0;
	let unvalued = 0;
	for (const a of list) {
		if (!isMoneyUnit(a)) continue;
		const c = a.counted ?? (a.covered ? { total: 0, valued: 0, unvalued: 0 } : a.rollup);
		if (c) {
			total += c.total;
			valued += c.valued;
			unvalued += c.unvalued;
		} else if (typeof a.value === 'number' && Number.isFinite(a.value)) {
			total += a.value;
			valued += 1;
		} else unvalued += 1;
	}
	return { total, valued, unvalued };
}

/**
 * A total in words that cannot pass for complete when it is not:
 * "$48,000.00", or "$1,200.00 known value · 1 without a value", or
 * "2 without a value" when nothing in it has one.
 * @param {ValueSum} s
 * @param {(n: number) => string} [fmt]
 */
export function valueText(s, fmt = money) {
	if (!s.unvalued) return fmt(s.total);
	const missing = `${s.unvalued} without a value`;
	return s.valued ? `${fmt(s.total)} known value · ${missing}` : missing;
}

/**
 * Verified, Insured, Stored — read off the claims, never set by hand.
 * @param {Asset} a
 */
export function statuses(a) {
	const out = [];
	if (a.claims.some((c) => c.verified && OWNERSHIP_CLAIMS.includes(c.kind))) out.push('Verified');
	if (a.claims.some((c) => c.verified && c.kind === 'Insurance')) out.push('Insured');
	if (a.claims.some((c) => c.verified && c.kind === 'Storage record')) out.push('Stored');
	return out;
}

/** @param {Asset} a */
export const isVerified = (a) => statuses(a).includes('Verified');

/**
 * Categories that hold something, with their count and sum, then the empty ones.
 * @param {Book} [book]
 */
export function categorySummary(book = currentBook()) {
	const assets = activeAssets(book);
	const rows = book.categories.map((c) => {
		const inIt = assets.filter((a) => a.category === c.id);
		return {
			...c,
			count: inIt.length,
			value: sumValue(inIt),
			attention: inIt.filter((a) => attention(a.id, book).length).length
		};
	});
	return { used: rows.filter((r) => r.count > 0), empty: rows.filter((r) => r.count === 0) };
}

/* ── Ownership ──────────────────────────────────────────────────────── */

/**
 * The join between assets and organizations, and between organizations.
 * Either end may be an organization or an asset; the owned end may never
 * be a person, because a person is never an asset.
 *
 * `units` is the share held, out of SHARE_UNITS (10,000) — basis points,
 * so 2.25% is 225 units and every hundredth of a percent is a whole
 * number. Only an Owner link holds units; a Manager or Guarantor answers
 * for the thing without holding any of it.
 *
 * `currentValue` is never stored. For an asset link it is the asset's
 * value times the share; for an organization link it is the share of
 * that organization's net worth, which `linkValue` works out.
 *
 * @typedef {{ cls: 'organization'|'asset', id: string }} Node
 * @typedef {'Owner'|'Control'|'Guarantor'} OwnerType
 * @typedef {{
 *   id: string, owner: Node, owned: Node, role: OwnerType,
 *   units: number|null, startValue: number|null, currentValue: number|null,
 *   disposable: number|null, since: string, claims: number,
 *   rowId?: string|null, started?: string, ended?: string,
 *   parts?: number|null, of?: number|null, note?: string
 * }} Link
 *   A stake (wave 13) is an Owner link or a controlling one. `parts` and
 *   `of` are the stored count and the held side's total ("1 of 6") when
 *   it is divided into its own units; `units` is always out of 10,000.
 */

/**
 * The roles a link can carry. Owner and Control are the two that matter:
 * Control is who decides and manages (wave 14 merged the old Manager into
 * it), kept apart from ownership, with no share.
 */
export const OWNER_TYPES = ['Owner', 'Control', 'Guarantor'];

/** Every asset and organization is divided into this many share units. */
export const SHARE_UNITS = 10_000;

/**
 * Whether an asset's value is money (US dollars). Tokens and any other
 * unit are counted on their own and never added to money totals.
 * @param {{ unit?: string }|null|undefined} a
 */
export const isMoneyUnit = (a) => !a?.unit || a.unit === 'usd';

/**
 * An asset's value with its unit: "$1,200" or "6 tokens".
 * @param {{ unit?: string, value?: number|null }|null|undefined} a
 * @param {(n: number) => string} [fmt] how money is shown
 */
export function valueWithUnit(a, fmt = money) {
	if (!a || a.value === null || a.value === undefined) return 'No value yet';
	if (isMoneyUnit(a)) return fmt(a.value);
	const n = Number(a.value.toFixed(2));
	return `${n.toLocaleString('en-US')} ${unitName(a.unit, n)}`;
}

/**
 * A unit's plain name: 'tokens' → "tokens" (or "token" for one).
 * @param {string|undefined} unit
 * @param {number} [n]
 */
export function unitName(unit, n = 2) {
	if (!unit || unit === 'usd') return 'US dollars';
	const word = unit.replace(/[-_]/g, ' ');
	return n === 1 && word.endsWith('s') ? word.slice(0, -1) : word;
}

/** The units an asset's value can be counted in. Extend here. */
export const ASSET_UNITS = [
	{ key: 'usd', label: 'US dollars' },
	{ key: 'tokens', label: 'Tokens' }
];

/**
 * Share units as a percentage: 5000 → "50%", 225 → "2.25%", null → "—".
 * @param {number|null|undefined} units
 */
export function pct(units) {
	if (units === null || units === undefined || !Number.isFinite(units)) return '—';
	return `${Number(((units / SHARE_UNITS) * 100).toFixed(2))}%`;
}

/**
 * A typed percentage as share units: "50" → 5000, "2.25%" → 225. Null
 * when it is not a number from 0 to 100 with at most two decimals.
 * @param {string|null|undefined} text
 * @returns {number|null}
 */
export function unitsFromPct(text) {
	const s = String(text ?? '')
		.trim()
		.replace(/%$/, '')
		.trim();
	if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
	const units = Math.round(Number(s) * 100);
	return units >= 0 && units <= SHARE_UNITS ? units : null;
}

/**
 * What is known about a link between two organizations beyond the bare
 * fact of it. The fact itself is ORGS.controlledBy, so the Directory and
 * the Ownership view are reading the same relationship and cannot drift.
 * The value is not here: it is worked out from the share (decision 4).
 * @type {Record<string, Partial<Link>>}
 */
const ORG_LINK_DETAIL = {
	'tn>azbolt': {
		role: 'Owner',
		units: 10000,
		startValue: 50000,
		since: 'January 2021',
		claims: 3
	},
	'tn>save': { role: 'Control', since: 'March 2022', claims: 1 },
	'azbolt>storage': { role: 'Control', since: 'February', claims: 0 },
	'ward>council': { role: 'Control', since: 'Standing', claims: 0 }
};

/**
 * @typedef {{
 *   owner: string, owned: string, role: OwnerType, units: number|null,
 *   startValue: number|null, since: string, claims: number, rowId?: string|null,
 *   started?: string, ended?: string, parts?: number|null, of?: number|null,
 *   note?: string
 * }} OrgShare
 */

/**
 * The Chief's own organization (decision 3): the individual organization
 * the person running Chief stands behind. "Your net worth" is its net
 * worth; everything else tracked is shown beside it, smaller.
 */
export const CHIEF_ORG = 'robert-org';

/**
 * Organizations held by more than one organization, which a single
 * controlledBy cannot say. People never own directly (decision 3): each
 * stands behind an individual organization, and that organization holds
 * the share. The household is an organization of its own (decision 14),
 * held half and half, like a joint account.
 * @type {OrgShare[]}
 */
const ORG_SHARES = [
	{
		owner: 'robert-org',
		owned: 'household',
		role: 'Owner',
		units: 5000,
		startValue: null,
		since: 'June 2004',
		claims: 1
	},
	{
		owner: 'june-org',
		owned: 'household',
		role: 'Owner',
		units: 5000,
		startValue: null,
		since: 'June 2004',
		claims: 1
	},
	{
		owner: 'household',
		owned: 'tn',
		role: 'Owner',
		units: 10000,
		startValue: null,
		since: 'January 2021',
		claims: 2
	}
];

/**
 * @typedef {{
 *   owner: Node, owned: string, role: OwnerType, units: number|null,
 *   startValue: number|null, since: string, claims: number,
 *   rowId?: string|null, started?: string, ended?: string,
 *   parts?: number|null, of?: number|null, note?: string
 * }} AssetLink
 *   `rowId` is the stored row behind a live link, which is what editing
 *   and ending it change; `started` is its start as a date input's value.
 */

/**
 * How many of an asset's 10,000 Owner units nobody has recorded yet
 * (decision 5). A new or changed Owner share may take at most this many;
 * PocketBase checks the same rule on every save (decision 25). `skip` is
 * the link being edited, which does not count against itself.
 * @param {string} assetId
 * @param {Book} [book]
 * @param {AssetLink|null} [skip]
 */
export function ownerUnitsLeft(assetId, book = currentBook(), skip = null) {
	const held = book.assetLinks
		.filter((l) => l !== skip && l.owned === assetId && l.role === 'Owner')
		.reduce((n, l) => n + (l.units ?? 0), 0);
	return Math.max(0, SHARE_UNITS - held);
}

/**
 * How many of an organization's 10,000 Owner units no other organization
 * holds (decision 31): the same rule as for an asset, for shares between
 * organizations. `skipId` leaves out the link being edited.
 * @param {string} orgId
 * @param {Book} [book]
 * @param {string|null} [skipId]
 */
export function orgUnitsLeft(orgId, book = currentBook(), skipId = null) {
	const held = links(book)
		.filter((l) => l.id !== skipId && l.owned.cls === 'organization' && l.owned.id === orgId && l.role === 'Owner')
		.reduce((n, l) => n + (l.units ?? 0), 0);
	return Math.max(0, SHARE_UNITS - held);
}

/**
 * Asset links. `currentValue` is left out on purpose: for an asset it is
 * the asset's own value times the share, and storing it twice is how the
 * two would come to disagree.
 * @type {AssetLink[]}
 */
const ASSET_LINKS = [
	{
		owner: { cls: 'organization', id: 'tn' },
		owned: 'family-home',
		role: 'Owner',
		units: 10000,
		startValue: 410000,
		since: 'June 2021',
		claims: 2
	},
	{
		owner: { cls: 'organization', id: 'tn' },
		owned: 'family-car',
		role: 'Owner',
		units: 10000,
		startValue: 31000,
		since: 'May 2024',
		claims: 2
	},
	{
		owner: { cls: 'organization', id: 'tn' },
		owned: 'household-savings',
		role: 'Owner',
		units: 10000,
		startValue: 5000,
		since: 'January 2022',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'tn' },
		owned: 'capital-one-5246',
		role: 'Owner',
		units: 10000,
		startValue: 6840,
		since: 'March 2024',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'tn' },
		owned: 'ethereum-wallet',
		role: 'Owner',
		units: 10000,
		startValue: 4120,
		since: 'August 2025',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'azbolt' },
		owned: 'delivery-van',
		role: 'Owner',
		units: 10000,
		startValue: 38000,
		since: 'February 2025',
		claims: 2
	},
	{
		owner: { cls: 'organization', id: 'azbolt' },
		owned: 'storage-racking',
		role: 'Control',
		units: null,
		startValue: null,
		since: 'February',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'azbolt' },
		owned: 'racking-lease',
		role: 'Owner',
		units: 10000,
		startValue: null,
		since: 'February',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'azbolt' },
		owned: 'azbolt-operating',
		role: 'Owner',
		units: 10000,
		startValue: 10000,
		since: 'January 2021',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'azbolt' },
		owned: 'build-suite-code',
		role: 'Owner',
		units: 10000,
		startValue: 20000,
		since: 'June 2025',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'azbolt' },
		owned: 'carmen-contract',
		role: 'Owner',
		units: 10000,
		startValue: null,
		since: 'January',
		claims: 1
	},
	{
		owner: { cls: 'organization', id: 'ame' },
		owned: 'nfta-014',
		role: 'Owner',
		units: 10000,
		startValue: 36000,
		since: 'January',
		claims: 2
	},
	{
		owner: { cls: 'organization', id: 'ame' },
		owned: 'studio-collection',
		role: 'Owner',
		units: 10000,
		startValue: 58000,
		since: 'September 2025',
		claims: 1
	},
];

/**
 * @param {Book} book
 * @returns {Link[]}
 */
function buildLinks(book) {
	/** @type {Link[]} */
	const out = [];
	for (const [id, o] of Object.entries(book.orgs)) {
		if (!o.controlledBy) continue;
		const d = book.orgLinks[`${o.controlledBy}>${id}`] ?? {};
		out.push({
			id: `${o.controlledBy}-${id}`,
			owner: { cls: 'organization', id: o.controlledBy },
			owned: { cls: 'organization', id },
			role: d.role ?? 'Control',
			units: d.role === 'Owner' ? (d.units ?? null) : null,
			startValue: d.startValue ?? null,
			currentValue: null,
			disposable: null,
			since: d.since ?? '',
			claims: d.claims ?? 0
		});
	}
	for (const l of book.orgShares) {
		out.push({
			id: l.rowId ?? `${l.owner}-${l.owned}`,
			owner: { cls: 'organization', id: l.owner },
			owned: { cls: 'organization', id: l.owned },
			role: l.role,
			units: l.role === 'Owner' ? l.units : null,
			startValue: l.startValue,
			currentValue: null,
			disposable: null,
			since: l.since,
			claims: l.claims,
			rowId: l.rowId ?? null,
			started: l.started ?? '',
			ended: l.ended ?? '',
			parts: l.parts ?? null,
			of: l.of ?? null,
			note: l.note ?? ''
		});
	}
	for (const l of book.assetLinks) {
		const a = assetOf(l.owned, book);
		const share = l.role !== 'Owner' || l.units === null ? null : l.units / SHARE_UNITS;
		// By its value mode; a part's value is in its parent's (decision 6).
		const r = a ? rollup(l.owned, book) : null;
		const v = r && r.valued ? r.total : null;
		// An unknown value stays unknown here too: never a share of zero.
		const worth = share === null || v == null ? null : v * share;
		out.push({
			id: l.rowId ?? `${l.owner.id}-${l.owned}`,
			owner: l.owner,
			owned: { cls: 'asset', id: l.owned },
			role: l.role,
			units: l.role === 'Owner' ? l.units : null,
			startValue: l.startValue,
			// A manager holds no share of the value; an owner holds theirs.
			currentValue: worth,
			disposable: a?.liquidity === 'Liquid' ? worth : null,
			since: l.since,
			claims: l.claims,
			rowId: l.rowId ?? null,
			started: l.started ?? '',
			ended: l.ended ?? '',
			parts: l.parts ?? null,
			of: l.of ?? null,
			note: l.note ?? ''
		});
	}
	return uniqueIds(out);
}

/**
 * Every link gets its own id, so a screen never opens one link in place
 * of another (decision 29). A stored link is known by its row id. A
 * sample link is known by its two ends; when the same two ends are joined
 * twice (an Owner and a Manager), the later one also carries its role,
 * and a number after that if it must.
 * @param {Link[]} list
 * @returns {Link[]}
 */
export function uniqueIds(list) {
	/** @type {Set<string>} */
	const seen = new Set();
	return list.map((l) => {
		let id = l.id;
		if (seen.has(id)) id = `${l.id}-${String(l.role).toLowerCase()}`;
		for (let n = 2; seen.has(id); n++) id = `${l.id}-${String(l.role).toLowerCase()}-${n}`;
		seen.add(id);
		return id === l.id ? l : { ...l, id };
	});
}

/** Links are derived from a book, once per book. */
/** @type {WeakMap<Book, Link[]>} */
const LINK_CACHE = new WeakMap();

/**
 * Every ownership link in a book: organization to organization, and
 * organization or asset to asset.
 * @param {Book} [book]
 * @returns {Link[]}
 */
export function links(book = currentBook()) {
	let out = LINK_CACHE.get(book);
	if (!out) {
		out = buildLinks(book);
		LINK_CACHE.set(book, out);
	}
	return out;
}

/**
 * @param {string|null|undefined} id
 * @param {Book} [book]
 */
export const linkOf = (id, book = currentBook()) => links(book).find((l) => l.id === id) ?? null;

/**
 * @param {Node} n
 * @param {Book} [book]
 */
export function nodeName(n, book = currentBook()) {
	return n.cls === 'organization'
		? (book.orgs[n.id]?.name ?? n.id)
		: (assetOf(n.id, book)?.name ?? n.id);
}

/** Where a node's own record lives. Organizations are in the Directory. */
/** @param {Node} n */
export function nodeHref(n) {
	return n.cls === 'organization' ? `/organizations/${n.id}` : `/records/assets/${n.id}`;
}

/**
 * @param {Node} n
 * @param {Book} [book]
 */
export const ownersOf = (n, book = currentBook()) =>
	links(book).filter((l) => l.owned.cls === n.cls && l.owned.id === n.id);

/**
 * @param {Node} n
 * @param {Book} [book]
 */
export const ownedBy = (n, book = currentBook()) =>
	links(book).filter((l) => l.owner.cls === n.cls && l.owner.id === n.id);

/**
 * Follows an asset's Owner links upward until organizations are reached,
 * and a part with no Owner link of its own up through its parent.
 * Empty means the chain never gets to one — which is the thing the
 * lexicon says may not be left standing. A Manager or Guarantor answers
 * for an asset without holding it, so neither counts as a way up.
 *
 * @param {string} assetId
 * @param {Book} [book]
 * @param {Set<string>} [seen]
 * @returns {string[]} organization ids
 */
export function controllingOrgs(assetId, book = currentBook(), seen = new Set()) {
	if (seen.has(assetId)) return [];
	seen.add(assetId);
	/** @type {string[]} */
	const out = [];
	for (const l of ownersOf({ cls: 'asset', id: assetId }, book)) {
		if (l.role !== 'Owner') continue;
		if (l.owner.cls === 'organization') out.push(l.owner.id);
		else out.push(...controllingOrgs(l.owner.id, book, seen));
	}
	// A part with no holder of its own is held with its parent (decision 6).
	const parent = parentOf(assetId, book);
	if (!out.length && parent) out.push(...controllingOrgs(parent, book, seen));
	return [...new Set(out)];
}

/**
 * The spheres an organization works in (decision 16). One that names none
 * of its own is in the spheres of the organizations that own or control
 * it — one step up, never further, so a sphere is never more than two
 * links from what it describes.
 * @param {string} org
 * @param {Book} [book]
 * @returns {string[]}
 */
export function orgSpheres(org, book = currentBook()) {
	const own = book.orgs[org]?.spheres ?? [];
	if (own.length) return [...own];
	const above = [
		...book.orgShares.filter((l) => l.owned === org && l.role !== 'Guarantor').map((l) => l.owner),
		book.orgs[org]?.controlledBy ?? ''
	].filter((o) => o && o !== org);
	return [...new Set(above.flatMap((o) => book.orgs[o]?.spheres ?? []))];
}

/**
 * The spheres an asset is in: those of the organizations that hold it
 * (a part held with its parent, its parent's). An asset stores none.
 * @param {string} id
 * @param {Book} [book]
 * @returns {string[]}
 */
export function assetSpheres(id, book = currentBook()) {
	return [...new Set(controllingOrgs(id, book).flatMap((o) => orgSpheres(o, book)))];
}

/**
 * Who to name as the owner on an asset's own page: the direct holder,
 * which may be another asset.
 * @param {string} assetId
 * @param {Book} [book]
 */
export function ownerLine(assetId, book = currentBook()) {
	const direct = ownersOf({ cls: 'asset', id: assetId }, book);
	const parent = parentOf(assetId, book);
	if (!direct.length && parent) return `Held with ${nodeName({ cls: 'asset', id: parent }, book)}`;
	if (!direct.length) return 'No owner recorded';
	return direct
		.map((l) =>
			l.role === 'Owner' ? nodeName(l.owner, book) : `${nodeName(l.owner, book)} · ${l.role}`
		)
		.join(', ');
}

/**
 * Why an asset needs attention, in words. Attention is a count with
 * reasons, never a badge with no explanation.
 *
 * @param {string} assetId
 * @param {Book} [book]
 * @returns {string[]}
 */
export function attention(assetId, book = currentBook()) {
	const a = assetOf(assetId, book);
	if (!a || !isHeld(a)) return [];
	/** @type {string[]} */
	const why = [];
	if (!controllingOrgs(assetId, book).length) {
		const others = ownersOf({ cls: 'asset', id: assetId }, book).filter((l) => l.role !== 'Owner');
		why.push(
			others.length
				? `No owner — ${nodeName(others[0].owner, book)} ${others[0].role === 'Control' ? 'only controls it' : `is only its ${others[0].role.toLowerCase()}`}`
				: 'No owner — it has to end up with an organization'
		);
	}
	const parent = parentOf(assetId, book);
	// A part of a whole-valued asset is covered by its parent's figure.
	const covered = parent !== null && valueModeOf(assetOf(parent, book)) === 'whole';
	if (valueModeOf(a) === 'parts') {
		const r = rollup(assetId, book);
		if (!partsOf(assetId, book).length) why.push('Sum of parts, but it has no parts');
		else if (r.unvalued) why.push(`${r.unvalued} ${r.unvalued === 1 ? 'part' : 'parts'} without a value`);
		if (a.value !== null) why.push('Has its own value as well as its parts — only the parts count');
	} else if (a.value === null) {
		if (!covered && !isMoneyCategory(a.category)) why.push('No value recorded');
	} else if (a.valuedDaysAgo !== null && a.valuedDaysAgo > 365 && !isMoneyCategory(a.category)) {
		why.push(`Valuation ${Math.round(a.valuedDaysAgo / 30.4)} months old`);
	}
	if (a.movement) why.push(a.movement);
	return why;
}

/** @param {Book} [book] */
export const needingAttention = (book = currentBook()) =>
	activeAssets(book).filter((a) => attention(a.id, book).length);

/**
 * The whole graph as indented rows: organizations nobody else holds at
 * the root, what each holds beneath it. Assets with no chain to an
 * organization come back separately, so the tree can say so.
 *
 * @param {Book} [book]
 * @returns {{ rows: { node: Node, link: Link|null, depth: number }[], loose: AssetRow[] }}
 */
export function ownershipTree(book = currentBook()) {
	/** @type {{ node: Node, link: Link|null, depth: number }[]} */
	const rows = [];
	/** @param {Node} node @param {Link|null} link @param {number} depth @param {Set<string>} path */
	const walk = (node, link, depth, path) => {
		const key = `${node.cls}:${node.id}`;
		if (path.has(key)) return;
		rows.push({ node, link, depth });
		const next = new Set(path).add(key);
		const kids = ownedBy(node, book).sort((a, b) => a.owned.cls.localeCompare(b.owned.cls) * -1);
		for (const k of kids) walk(k.owned, k, depth + 1, next);
	};
	const roots = Object.keys(book.orgs).filter((id) => {
		const n = /** @type {Node} */ ({ cls: 'organization', id });
		return ownedBy(n, book).length > 0 && ownersOf(n, book).length === 0;
	});
	for (const id of roots) walk({ cls: 'organization', id }, null, 0, new Set());
	return { rows, loose: activeAssets(book).filter((a) => !controllingOrgs(a.id, book).length) };
}

/* ── Liabilities ────────────────────────────────────────────────────── */

/**
 * Debt against an asset, owed by an organization. The balance is not
 * stored: it falls out of the start amount, the rate, the payment and
 * how many payments have fallen due (`balanceOf`), which are the columns
 * the table actually has. Until payments are recorded one by one, every
 * scheduled payment is taken as made on its due date.
 *
 * @typedef {{
 *   name: string, type: string, lender: string|null, asset: string|null,
 *   borrower: string, startAmount: number, rate: number,
 *   payment: number, frequency: 'Monthly'|'Quarterly'|'Yearly', months: number,
 *   started: string, dueDay: number, notes: string
 * }} Liability
 */

export const LOAN_TYPES = ['Loan Note', 'Lease', 'Contract', 'Contingent', 'Other'];

/** @type {Record<string, Liability>} */
export const LIABILITIES = {
	'house-note': {
		name: 'House note',
		type: 'Loan Note',
		lender: 'bank',
		asset: 'family-home',
		borrower: 'tn',
		startAmount: 360000,
		rate: 6.25,
		payment: 2216,
		frequency: 'Monthly',
		months: 360,
		started: 'June 2021',
		dueDay: 1,
		notes: ''
	},
	'business-loan': {
		name: 'Business loan',
		type: 'Loan Note',
		lender: 'bank',
		asset: 'delivery-van',
		borrower: 'azbolt',
		startAmount: 32000,
		rate: 7.9,
		payment: 640,
		frequency: 'Monthly',
		months: 60,
		started: 'February 2025',
		dueDay: 20,
		notes: ''
	},
	'car-loan': {
		name: 'Car loan',
		type: 'Loan Note',
		lender: 'bank',
		asset: 'family-car',
		borrower: 'tn',
		startAmount: 18500,
		rate: 5.9,
		payment: 425,
		frequency: 'Monthly',
		months: 48,
		started: 'March 2024',
		dueDay: 15,
		notes: ''
	},
	'equipment-lease': {
		name: 'Equipment lease',
		type: 'Lease',
		lender: null,
		asset: 'storage-racking',
		borrower: 'azbolt',
		startAmount: 17400,
		rate: 0,
		payment: 1450,
		frequency: 'Quarterly',
		months: 36,
		started: 'February',
		dueDay: 15,
		notes: ''
	}
};

/** @typedef {Liability & { id: string, balance: number, paid: number }} LiabilityRow */

/**
 * What is left on a liability once every payment due by `now` has been
 * made: the start amount grown at the periodic rate, less the payments
 * and what they would have earned. Never below zero; a payment that does
 * not quite amortize leaves the remainder showing after the term.
 * @param {Liability} l
 * @param {Date} [now]
 * @returns {{ balance: number, paid: number }}
 */
export function balanceOf(l, now = new Date()) {
	const step = monthsPer(l.frequency);
	const start = startOf(l.started, now);
	const from = start ? new Date(start.year, start.month, 1) : startOfDay(now);
	const paid = dueDates(l, from, startOfDay(now), now).length;
	const r = (l.rate / 100) * (step / 12);
	const left =
		r === 0
			? l.startAmount - l.payment * paid
			: l.startAmount * (1 + r) ** paid - (l.payment * ((1 + r) ** paid - 1)) / r;
	return { balance: Math.max(0, Math.round(left * 100) / 100), paid };
}

/**
 * @param {string} id
 * @param {Liability} l
 * @param {Date} now
 * @returns {LiabilityRow}
 */
const rowOf = (id, l, now) => ({ id, ...l, ...balanceOf(l, now) });

/**
 * Every liability, with its balance as of `now`.
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {LiabilityRow[]}
 */
export const liabilities = (now = new Date(), book = currentBook()) =>
	Object.entries(book.liabilities).map(([id, l]) => rowOf(id, l, now));

/**
 * One liability with its balance, or null. Never another liability in its place.
 * @param {string|null|undefined} id
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {LiabilityRow|null}
 */
export const liabilityOf = (id, now = new Date(), book = currentBook()) =>
	id && Object.hasOwn(book.liabilities, id) ? rowOf(id, book.liabilities[id], now) : null;

/**
 * @param {Date} [now]
 * @param {Book} [book]
 */
export const owedTotal = (now = new Date(), book = currentBook()) =>
	liabilities(now, book)
		.filter((l) => !l.asset || isHeld(assetOf(l.asset, book)))
		.reduce((n, l) => n + l.balance, 0);

/**
 * What goes out each month across every liability, quarterlies spread.
 * @param {Book} [book]
 */
export const owedMonthly = (book = currentBook()) =>
	Object.values(book.liabilities).reduce((n, l) => n + l.payment / monthsPer(l.frequency), 0);

/**
 * @param {string} assetId
 * @param {Date} [now]
 * @param {Book} [book]
 */
export const owedAgainst = (assetId, now = new Date(), book = currentBook()) =>
	liabilities(now, book).filter((l) => l.asset === assetId);

/**
 * What is still owed on liabilities tied to one asset.
 * @param {string} assetId
 * @param {Date} [now]
 * @param {Book} [book]
 */
export const owedOn = (assetId, now = new Date(), book = currentBook()) =>
	owedAgainst(assetId, now, book).reduce((n, l) => n + (l.balance ?? 0), 0);

/**
 * Value, owed against it, and equity (value minus those debts).
 * Equity is null when the asset has no value yet.
 * @param {string} assetId
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {{ value: number|null, owed: number, equity: number|null }}
 */
export function assetEquity(assetId, now = new Date(), book = currentBook()) {
	const a = assetOf(assetId, book);
	const value = a && typeof a.value === 'number' ? a.value : null;
	const owed = owedOn(assetId, now, book);
	return { value, owed, equity: value === null ? null : Math.round((value - owed) * 100) / 100 };
}

/**
 * Totals across held assets: asset value, debts tied to an asset, and
 * equity after those debts. A liability with no asset is left out of
 * "owed against them" — it still appears under Money.
 * @param {Date} [now]
 * @param {Book} [book]
 * @param {string[]} [ids] asset ids; all active assets when omitted
 */
export function bookEquity(now = new Date(), book = currentBook(), ids) {
	const list = ids ?? activeAssets(book).map((a) => a.id);
	/** @type {Asset[]} */
	const found = [];
	const money = list.filter((id) => {
		const a = assetOf(id, book);
		return a && isMoneyUnit(a);
	});
	for (const id of money) {
		const a = assetOf(id, book);
		if (a) found.push(a);
	}
	const v = sumValue(found);
	const owed = money.reduce((n, id) => n + owedOn(id, now, book), 0);
	return { value: v, owed, equity: v.total - owed, unvalued: v.unvalued };
}

/**
 * A short line for cards and lists: Value, Owed, Equity.
 * @param {{ value: number|null|ValueSum, owed: number, equity: number|null }}
 *   fig
 * @param {(n: number) => string} [fmt]
 */
export function equityLine(fig, fmt = money, kind = 'asset') {
	const raw = fig.value;
	const moneyKind = kind === 'money';
	if (moneyKind) {
		const amount =
			raw && typeof raw === 'object'
				? raw.valued
					? fmt(raw.total)
					: null
				: raw === null || raw === undefined
					? null
					: fmt(raw);
		if (!amount) return 'No balance yet';
		if (!fig.owed) return `Balance ${amount}`;
		const equity = fig.equity === null || fig.equity === undefined ? amount : fmt(fig.equity);
		return `Balance ${amount} · Owed ${fmt(fig.owed)} · Equity ${equity}`;
	}
	const value =
		raw && typeof raw === 'object'
			? valueText(raw, fmt)
			: raw === null || raw === undefined
				? 'No value yet'
				: fmt(raw);
	const equity = fig.equity === null || fig.equity === undefined ? '—' : fmt(fig.equity);
	return `Value ${value} · Owed ${fmt(fig.owed)} · Equity ${equity}`;
}

/**
 * The amortizing payment implied by a principal, annual rate and term.
 * Null when there is not enough to work it out.
 * @param {number} principal
 * @param {number} annualRatePct
 * @param {number} months
 * @param {string} [frequency]
 * @returns {number|null}
 */
export function scheduledPayment(principal, annualRatePct, months, frequency = 'Monthly') {
	if (!Number.isFinite(principal) || principal <= 0 || !Number.isFinite(months) || months <= 0) return null;
	const step = monthsPer(frequency);
	const n = Math.ceil(months / step);
	const r = (Number(annualRatePct) / 100) * (step / 12);
	if (!Number.isFinite(r) || r < 0) return null;
	if (r === 0) return Math.round((principal / n) * 100) / 100;
	const pay = (principal * r * (1 + r) ** n) / ((1 + r) ** n - 1);
	return Math.round(pay * 100) / 100;
}

/** @param {string} frequency */
const monthsPer = (frequency) => (frequency === 'Quarterly' ? 3 : frequency === 'Yearly' ? 12 : 1);

/** @param {number} y @param {number} m month index, may run past 0–11 */
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();

/**
 * A due date in a given month. A day the month does not have falls on
 * its last day: the 31st is 30 April, and 28 or 29 February.
 * @param {number} y
 * @param {number} m month index, may run past 0–11
 * @param {number} day
 */
export function dueIn(y, m, day) {
	const first = new Date(y, m, 1);
	const ly = first.getFullYear();
	const lm = first.getMonth();
	return new Date(ly, lm, Math.min(Math.max(1, day), daysIn(ly, lm)));
}

/**
 * When a liability started, as a year and month. `started` reads the
 * way a person says it: "June 2021", or just "February" for this year's
 * (or, when that is still ahead, last year's).
 *
 * @param {string|Date|null|undefined} started
 * @param {Date} [now]
 * @returns {{ year: number, month: number }|null}
 */
export function startOf(started, now = new Date()) {
	if (started instanceof Date && !Number.isNaN(started.getTime())) {
		return { year: started.getFullYear(), month: started.getMonth() };
	}
	if (typeof started !== 'string') return null;
	const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(started);
	if (iso) return { year: Number(iso[1]), month: Number(iso[2]) - 1 };
	const m = /^\s*([A-Za-z]+)\.?(?:\s+(\d{4}))?\s*$/.exec(started);
	if (!m) return null;
	const word = m[1].toLowerCase();
	const month = MONTHS_LONG.findIndex(
		(n) => n.toLowerCase() === word || n.slice(0, 3).toLowerCase() === word
	);
	if (month < 0) return null;
	if (m[2]) return { year: Number(m[2]), month };
	const year = month > now.getMonth() ? now.getFullYear() - 1 : now.getFullYear();
	return { year, month };
}

/**
 * Every due date of a liability's schedule from `from` to `to`, both
 * inclusive. The schedule is anchored on the month it started — the
 * first payment falls in that month on the due day, then every month,
 * quarter or year after it — and it stops when the term runs out.
 *
 * A liability whose start cannot be read is anchored on the month of
 * `from`, so it still has a schedule; its quarters are then counted from
 * there rather than guessed.
 *
 * @param {Liability} l
 * @param {Date} from
 * @param {Date} to
 * @param {Date} [now] for reading a start with no year
 * @returns {Date[]}
 */
export function dueDates(l, from, to, now = new Date()) {
	const step = monthsPer(l.frequency);
	const start = startOf(l.started, now) ?? { year: from.getFullYear(), month: from.getMonth() };
	const payments = l.months > 0 ? Math.ceil(l.months / step) : Infinity;
	const lo = startOfDay(from);
	// Jump close to `from` rather than walking from the start date.
	const behind = (lo.getFullYear() - start.year) * 12 + (lo.getMonth() - start.month);
	let k = Math.max(0, Math.floor(behind / step) - 1);
	/** @type {Date[]} */
	const out = [];
	for (; k < payments; k++) {
		const d = dueIn(start.year, start.month + k * step, l.dueDay);
		if (d > to) break;
		if (d >= lo) out.push(d);
	}
	return out;
}

/**
 * The next payment on or after today, or null once the term is over.
 * @param {Liability} l
 * @param {Date} [now]
 * @returns {Date|null}
 */
export function nextDue(l, now = new Date()) {
	const today = startOfDay(now);
	const horizon = new Date(today.getFullYear() + 1, today.getMonth() + 1, today.getDate());
	return dueDates(l, today, horizon, now)[0] ?? null;
}

/**
 * The liability whose next payment comes first.
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {{ l: LiabilityRow, due: Date }|undefined}
 */
export function upcomingPayment(now = new Date(), book = currentBook()) {
	return liabilities(now, book)
		.map((l) => ({ l, due: nextDue(l, now) }))
		.filter(/** @returns {x is { l: LiabilityRow, due: Date }} */ (x) => x.due !== null)
		.sort((a, b) => a.due.getTime() - b.due.getTime())[0];
}

/**
 * What a liability record is still missing.
 * @param {Liability} l
 */
export function liabilityGaps(l) {
	/** @type {string[]} */
	const why = [];
	if (!l.lender) why.push('Lender not linked');
	if (!l.asset) why.push('Not tied to an asset');
	return why;
}

/** @param {Liability} l */
export function termsLine(l) {
	const rate = l.rate ? `${l.rate}%` : 'no interest';
	return `${money(l.payment)} ${l.frequency.toLowerCase()} · ${rate} · ${l.months} months`;
}

/* ── The three numbers ──────────────────────────────────────────────── */

/**
 * The value of everything still held, whoever holds it: the known total,
 * and how many have no value recorded. See `sumValue`.
 * @param {Book} [book]
 */
export const assetValue = (book = currentBook()) => sumValue(activeAssets(book));

/**
 * What a node is worth to whoever holds the whole of it.
 *
 *   value     known value of what it holds, its own and through its shares
 *   owed      its liabilities, and its share of what those it holds owe
 *   net       value − owed
 *   unvalued  assets reached with no value, left out rather than taken as 0
 *   unshared  Owner links reached with no share recorded, left out too
 *   assets    assets reached with a known value
 *
 * @typedef {{
 *   value: number, owed: number, net: number,
 *   unvalued: number, unshared: number, assets: number
 * }} Worth
 */

/**
 * @typedef {{ value: number, owed: number, unvalued: Set<string>, unshared: Set<string>, assets: Set<string> }} Tally
 * @typedef {{ book: Book, owedBy: Map<string, number>, rollupOf?: typeof rollup }} WorthContext
 *   `rollupOf` is how an asset reached is counted: `rollup` (its whole
 *   value) unless given, `liquidRollup` for runway.
 */

/**
 * @param {Date} now
 * @param {Book} book
 * @returns {WorthContext}
 */
function worthContext(now, book) {
	/** @type {Map<string, number>} */
	const owedBy = new Map();
	for (const l of liabilities(now, book)) {
		if (l.asset && !isHeld(assetOf(l.asset, book))) continue;
		owedBy.set(l.borrower, (owedBy.get(l.borrower) ?? 0) + l.balance);
	}
	return { book, owedBy };
}

/** @returns {Tally} */
const emptyTally = () => ({
	value: 0,
	owed: 0,
	unvalued: new Set(),
	unshared: new Set(),
	assets: new Set()
});

/**
 * Walks down Owner links only, multiplying shares as it goes, so the
 * Chief holding half of a household that holds all of a company counts
 * half of the company — once. A path that comes back on itself stops
 * there, so a cycle in the data cannot count anything twice.
 *
 * @param {Node} node
 * @param {WorthContext} ctx
 * @param {Set<string>} [path]
 * @returns {Tally}
 */
function tally(node, ctx, path = new Set()) {
	const out = emptyTally();
	const key = `${node.cls}:${node.id}`;
	if (path.has(key)) return out;
	const next = new Set(path).add(key);
	if (node.cls === 'asset') {
		const a = assetOf(node.id, ctx.book);
		// Tokens and other non-money units never mix into money (wave 13).
		if (!a || !isHeld(a) || !isMoneyUnit(a)) return out;
		// By its value mode, less anything inside it held apart by others
		// (decision 6). A part is only reached through its own Owner link,
		// so whoever reaches it is one of those others and counts its share.
		const r = (ctx.rollupOf ?? rollup)(node.id, ctx.book);
		out.value += r.total;
		for (const id of r.ids) out.assets.add(id);
		for (const id of r.missing) out.unvalued.add(id);
	} else {
		out.owed += ctx.owedBy.get(node.id) ?? 0;
	}
	for (const l of ownedBy(node, ctx.book)) {
		if (l.role !== 'Owner') continue;
		if (l.units === null) {
			out.unshared.add(l.id);
			continue;
		}
		const f = l.units / SHARE_UNITS;
		const t = tally(l.owned, ctx, next);
		out.value += t.value * f;
		out.owed += t.owed * f;
		if (f > 0) {
			for (const id of t.unvalued) out.unvalued.add(id);
			for (const id of t.assets) out.assets.add(id);
		}
		for (const id of t.unshared) out.unshared.add(id);
	}
	return out;
}

/**
 * @param {Tally} t
 * @returns {Worth}
 */
const worthFrom = (t) => ({
	value: t.value,
	owed: t.owed,
	net: t.value - t.owed,
	unvalued: t.unvalued.size,
	unshared: t.unshared.size,
	assets: t.assets.size
});

/**
 * One organization's net worth, from its Owner shares (decision 2): what
 * it holds directly, plus its share of every organization and asset it
 * holds, all the way down, less what it owes and its share of what those
 * owe. Unknown values and unknown shares are counted, never added as 0.
 * @param {string} orgId
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {Worth}
 */
export function orgWorth(orgId, now = new Date(), book = currentBook()) {
	return worthFrom(tally({ cls: 'organization', id: orgId }, worthContext(now, book)));
}

/**
 * The Chief's own net worth: the Chief's organization's (decisions 2 and 3).
 * @param {Date} [now]
 * @param {Book} [book]
 */
export const chiefWorth = (now = new Date(), book = currentBook()) => orgWorth(book.chief, now, book);

/**
 * @param {Date} [now]
 * @param {Book} [book]
 */
export const netWorth = (now = new Date(), book = currentBook()) => chiefWorth(now, book).net;

/**
 * Everything tracked, whoever holds it: every asset still held, less
 * every liability. The secondary figure beside the Chief's own.
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {Worth}
 */
export function trackedWorth(now = new Date(), book = currentBook()) {
	const v = assetValue(book);
	const owed = owedTotal(now, book);
	return {
		value: v.total,
		owed,
		net: v.total - owed,
		unvalued: v.unvalued,
		unshared: 0,
		assets: v.valued
	};
}

/**
 * What an Owner link is worth to its owner: the share of the asset's
 * value, or the share of the organization's net worth. Null for a
 * Manager or Guarantor, an unrecorded share, or an asset with no value.
 * @param {Link} l
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {number|null}
 */
export function linkValue(l, now = new Date(), book = currentBook()) {
	if (l.role !== 'Owner' || l.units === null) return null;
	if (l.owned.cls === 'asset') return l.currentValue;
	return (orgWorth(l.owned.id, now, book).net * l.units) / SHARE_UNITS;
}

/**
 * Net worth for every organization, each from its own Owner shares, then
 * one row for what no organization holds: assets with no Owner link, and
 * the part of anything whose recorded shares come to less than 10,000.
 *
 * Organizations nest, so these rows overlap and are not meant to be
 * added up. What does add up: the organizations nobody holds, plus the
 * unallocated row, come to everything tracked.
 *
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {({ org: string|null } & Worth)[]}
 */
export function worthByOrganization(now = new Date(), book = currentBook()) {
	const ctx = worthContext(now, book);
	const rows = Object.keys(book.orgs)
		.map((org) => ({ org, ...worthFrom(tally({ cls: 'organization', id: org }, ctx)) }))
		.sort((a, b) => b.net - a.net);
	const loose = emptyTally();
	/** @param {Node} node */
	const remainder = (node) => {
		// A part not held apart is in its parent's figure, and the share
		// held apart is counted by its holders.
		if (node.cls === 'asset' && parentOf(node.id, book) !== null) return;
		const held = ownersOf(node, book).filter((l) => l.role === 'Owner');
		if (!held.length && node.cls === 'organization') return; // a root: its own row
		const units = held.reduce((n, l) => n + (l.units ?? 0), 0);
		const f = held.length ? Math.max(0, SHARE_UNITS - units) / SHARE_UNITS : 1;
		if (f === 0) return;
		const t = tally(node, ctx);
		loose.value += t.value * f;
		loose.owed += t.owed * f;
		for (const id of t.unvalued) loose.unvalued.add(id);
		for (const id of t.assets) loose.assets.add(id);
	};
	for (const a of activeAssets(book)) remainder({ cls: 'asset', id: a.id });
	for (const org of Object.keys(book.orgs)) remainder({ cls: 'organization', id: org });
	return [...rows, { org: null, ...worthFrom(loose) }];
}

/**
 * The organizations nobody holds through an Owner link: where every
 * chain of ownership ends.
 * @param {Book} [book]
 */
export const rootOrgs = (book = currentBook()) =>
	Object.keys(book.orgs).filter(
		(id) => !ownersOf({ cls: 'organization', id }, book).some((l) => l.role === 'Owner')
	);

/* ── Cash ───────────────────────────────────────────────────────────── */

/** The seven cash types. The first three are money coming in. */
export const CASH_TYPES = [
	'Cash In',
	'Cash Receivable',
	'Cash Projected',
	'Actual Expense',
	'Accrued Expense',
	'Projected Expense',
	'Payable'
];
const INWARD = ['Cash In', 'Cash Receivable', 'Cash Projected'];

/** Only these two have actually moved. Everything else is expected. */
const COUNTED = ['Cash In', 'Actual Expense'];

export const EXPENSE_CATEGORIES = [
	'COGS',
	'Marketing, advertising',
	'Wages, commissions, benefits',
	'Equipment, machinery',
	'Mortgages, leases',
	'Travel',
	'Office',
	'Taxes, licenses, fees',
	'Insurances',
	'Utilities',
	'R&D',
	'Other cash out'
];

export const FREQUENCIES = ['Once', 'Monthly', 'Quarterly', 'Yearly'];

/** @param {string} type */
export const direction = (type) => (INWARD.includes(type) ? 'in' : 'out');

/**
 * @typedef {{
 *   id: string, label: string, org: string, type: string, category: string,
 *   amount: number, frequency: string, date: Date,
 *   asset?: string, liability?: string, fromAccount?: string, toAccount?: string,
 *   paymentKind?: string, payeeOrg?: string, coveredAsset?: string
 * }} Tx
 */

/**
 * @typedef {{
 *   label: string, org: string, inward: boolean, category: string,
 *   amount: number, day: number, from?: Date,
 *   frequency?: 'Monthly'|'Quarterly'|'Yearly', every?: number,
 *   asset?: string, liability?: string, fromAccount?: string, toAccount?: string,
 *   paymentKind?: string, payeeOrg?: string, coveredAsset?: string, id?: string
 * }} Recurring
 *   `from` is when the line started: nothing lands before its month.
 *   `every` is the months between landings (1 when not given), counted
 *   from `from`'s month.
 * @typedef {{
 *   label: string, org: string, type: string, category: string,
 *   amount: number, age: number,
 *   asset?: string, liability?: string, fromAccount?: string, toAccount?: string,
 *   paymentKind?: string, payeeOrg?: string, coveredAsset?: string, id?: string
 * }} OneOff
 */

/**
 * Lines that repeat. `day` is the day of the month they land on; a day
 * a month does not have falls on its last day. Loan and lease payments
 * are not here: they come from the liabilities themselves, so the cash
 * list and the liability screens read one schedule and cannot drift.
 * @type {Recurring[]}
 */
const RECURRING = [
	{
		label: 'Build Suite subscriptions',
		org: 'azbolt',
		inward: true,
		category: 'Services',
		amount: 9800,
		day: 3
	},
	{ label: 'Book sales', org: 'tn', inward: true, category: 'Product', amount: 1180, day: 8 },
	{
		label: 'Wages',
		org: 'azbolt',
		inward: false,
		category: 'Wages, commissions, benefits',
		amount: 4800,
		day: 5
	},
	{
		label: 'Software services',
		org: 'azbolt',
		inward: false,
		category: 'Office',
		amount: 1240,
		day: 10
	},
	{
		label: 'Car insurance',
		org: 'tn',
		inward: false,
		category: 'Insurances',
		amount: 310,
		day: 12,
		frequency: 'Monthly',
		paymentKind: 'insurance',
		asset: 'car-insurance',
		coveredAsset: 'family-car',
		fromAccount: 'capital-one-5246'
	},
	{
		label: 'Power bill',
		org: 'tn',
		inward: false,
		category: 'Utilities',
		amount: 268,
		day: 18,
		frequency: 'Monthly',
		paymentKind: 'bill',
		payeeOrg: 'city-power',
		asset: 'family-home',
		fromAccount: 'capital-one-5246'
	},
	{
		label: 'Car payment',
		org: 'tn',
		inward: false,
		category: 'Mortgages, leases',
		amount: 425,
		day: 15,
		frequency: 'Monthly',
		paymentKind: 'loan',
		liability: 'car-loan',
		asset: 'family-car',
		fromAccount: 'capital-one-5246'
	},
	{
		label: 'Paycheck',
		org: 'tn',
		inward: true,
		category: 'Wages, commissions, benefits',
		amount: 4200,
		day: 1,
		frequency: 'Monthly',
		paymentKind: 'income',
		payeeOrg: 'westfield-schools',
		toAccount: 'capital-one-5246'
	}
];

/**
 * One-offs, as an age in days (negative is still to come).
 * @type {OneOff[]}
 */
const ONE_OFF = [
	{
		label: 'Consulting — Fifita Rugby Club',
		org: 'azbolt',
		type: 'Cash Receivable',
		category: 'Consulting',
		amount: 2500,
		age: 9
	},
	{
		label: 'Van brakes',
		org: 'azbolt',
		type: 'Actual Expense',
		category: 'Equipment, machinery',
		amount: 780,
		age: 75
	},
	{
		label: 'Roof inspection',
		org: 'tn',
		type: 'Actual Expense',
		category: 'Other cash out',
		amount: 420,
		age: 150
	},
	{
		label: 'Printer sold',
		org: 'azbolt',
		type: 'Cash In',
		category: 'Other',
		amount: 150,
		age: 20
	},
	{
		label: 'Year-end licenses',
		org: 'azbolt',
		type: 'Accrued Expense',
		category: 'Taxes, licenses, fees',
		amount: 900,
		age: 4
	}
];

/**
 * Every entry for the twelve months up to now, plus what is expected in
 * the next five weeks. A repeating line that has not landed yet this
 * month is the same line with an expected type — Payable or Cash
 * Projected — which is exactly the distinction the seven types exist to
 * draw.
 *
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {Tx[]}
 */
export function transactions(now = new Date(), book = currentBook()) {
	const today = startOfDay(now);
	const horizon = new Date(today.getTime() + 35 * DAY);
	/** @type {Tx[]} */
	const out = [];
	for (const r of book.recurring) {
		const every = Math.max(1, Math.round(r.every ?? 1));
		const start = r.from ? r.from.getFullYear() * 12 + r.from.getMonth() : 0;
		for (let back = 12; back >= -1; back--) {
			const date = dueIn(today.getFullYear(), today.getMonth() - back, r.day);
			if (date > horizon) continue;
			if (r.from && date < new Date(r.from.getFullYear(), r.from.getMonth(), 1)) continue;
			// A quarterly or yearly line lands only in its own months.
			if (every > 1 && (date.getFullYear() * 12 + date.getMonth() - start) % every !== 0) continue;
			const landed = date <= today;
			out.push({
				id: `${slug(r.label)}-${r.org}-${date.getFullYear()}-${date.getMonth() + 1}`,
				label: r.label,
				org: r.org,
				type: r.inward
					? landed
						? 'Cash In'
						: 'Cash Projected'
					: landed
						? 'Actual Expense'
						: every > 1
							? 'Projected Expense'
							: 'Payable',
				category: r.category,
				amount: r.amount,
				frequency: r.frequency ?? 'Monthly',
				date,
				...(r.asset ? { asset: r.asset } : {}),
				...(r.liability ? { liability: r.liability } : {}),
				...(r.fromAccount ? { fromAccount: r.fromAccount } : {}),
				...(r.toAccount ? { toAccount: r.toAccount } : {}),
				...(r.paymentKind ? { paymentKind: r.paymentKind } : {}),
				...(r.payeeOrg ? { payeeOrg: r.payeeOrg } : {}),
				...(r.coveredAsset ? { coveredAsset: r.coveredAsset } : {})
			});
		}
	}
	// Every liability's payments, on the same schedule its own screen uses.
	// One still to come is Payable when it is monthly and Projected Expense
	// when it is quarterly, as the two were drawn before they shared this.
	// A cash line already tied to this liability is the payment: do not
	// also invent one here, or the budget would count it twice (decision 32).
	const covered = new Set(
		[...(book.recurring ?? []), ...(book.oneOff ?? [])].map((x) => x.liability).filter(Boolean)
	);
	const yearAgo = new Date(today.getTime() - 366 * DAY);
	for (const [id, l] of Object.entries(book.liabilities)) {
		if (covered.has(id)) continue;
		for (const date of dueDates(l, yearAgo, horizon, now)) {
			const landed = date <= today;
			out.push({
				id: `${id}-${date.getFullYear()}-${date.getMonth() + 1}`,
				label: l.name,
				org: l.borrower,
				type: landed
					? 'Actual Expense'
					: l.frequency === 'Monthly'
						? 'Payable'
						: 'Projected Expense',
				category: 'Mortgages, leases',
				amount: l.payment,
				frequency: l.frequency,
				date,
				liability: id,
				...(l.asset ? { asset: l.asset } : {})
			});
		}
	}
	for (const o of book.oneOff) {
		out.push({
			id: o.id ?? slug(o.label),
			label: o.label,
			org: o.org,
			type: o.type,
			category: o.category,
			amount: o.amount,
			frequency: 'Once',
			date: daysAgo(o.age, now),
			...(o.asset ? { asset: o.asset } : {}),
			...(o.liability ? { liability: o.liability } : {}),
			...(o.fromAccount ? { fromAccount: o.fromAccount } : {}),
			...(o.toAccount ? { toAccount: o.toAccount } : {}),
			...(o.paymentKind ? { paymentKind: o.paymentKind } : {}),
			...(o.payeeOrg ? { payeeOrg: o.payeeOrg } : {}),
			...(o.coveredAsset ? { coveredAsset: o.coveredAsset } : {})
		});
	}
	return out.sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** @typedef {'month'|'quarter'|'year'} Period */

/**
 * @param {Period} period
 * @param {Date} [now]
 * @returns {[Date, Date]} start inclusive, end exclusive
 */
function bounds(period, now = new Date()) {
	const y = now.getFullYear();
	const m = now.getMonth();
	if (period === 'year') return [new Date(y, 0, 1), new Date(y + 1, 0, 1)];
	if (period === 'quarter') {
		const q = Math.floor(m / 3) * 3;
		return [new Date(y, q, 1), new Date(y, q + 3, 1)];
	}
	return [new Date(y, m, 1), new Date(y, m + 1, 1)];
}

/**
 * @param {Period} period
 * @param {Date} [now]
 * @param {Book} [book]
 */
export function cashFor(period, now = new Date(), book = currentBook()) {
	const [from, to] = bounds(period, now);
	return transactions(now, book).filter((t) => t.date >= from && t.date < to);
}

/**
 * Cash in, cash out and the difference, over entries that have actually
 * moved. Not profit — a number that is useful to know.
 * @param {Tx[]} list
 */
export function cashTotals(list) {
	const inn = list.filter((t) => t.type === 'Cash In').reduce((n, t) => n + t.amount, 0);
	const out = list.filter((t) => t.type === 'Actual Expense').reduce((n, t) => n + t.amount, 0);
	return { in: inn, out, net: inn - out };
}

/** @param {Tx} t */
export const counted = (t) => COUNTED.includes(t.type);

/** @param {Tx} t */
export const txAmount = (t) => `${direction(t.type) === 'in' ? '+' : '−'}${money(t.amount)}`;

/**
 * The same entries, regrouped: by month or by cash type, each group
 * with its own subtotal.
 *
 * @param {Tx[]} list
 * @param {'period'|'type'} by
 */
export function groupCash(list, by) {
	/** @type {Map<string, Tx[]>} */
	const groups = new Map();
	for (const t of list) {
		const key =
			by === 'type' ? t.type : `${MONTHS_LONG[t.date.getMonth()]} ${t.date.getFullYear()}`;
		if (!groups.has(key)) groups.set(key, []);
		/** @type {Tx[]} */ (groups.get(key)).push(t);
	}
	const rows = [...groups.entries()].map(([heading, items]) => ({
		heading,
		items,
		subtotal: items.reduce((n, t) => n + (direction(t.type) === 'in' ? t.amount : -t.amount), 0)
	}));
	if (by === 'type')
		rows.sort((a, b) => CASH_TYPES.indexOf(a.heading) - CASH_TYPES.indexOf(b.heading));
	return rows;
}

/**
 * @typedef {{ key: string, label: string, org: string, dir: 'in'|'out', frequency: string, total: number }} CashLine
 */

/**
 * One row per line, summed over the period — the Overview. A line is
 * its label, its direction and its organization together: "Consulting"
 * coming in and "Consulting" going out are two lines, never one net
 * figure filed under whichever came first, and the same label at two
 * organizations stays two lines.
 * @param {Tx[]} list
 * @returns {{ in: CashLine[], out: CashLine[] }}
 */
export function cashLines(list) {
	/** @type {Map<string, CashLine>} */
	const lines = new Map();
	for (const t of list.filter(counted)) {
		const dir = direction(t.type);
		const key = `${dir}|${t.org}|${t.label}`;
		const cur = lines.get(key) ?? {
			key,
			label: t.label,
			org: t.org,
			dir,
			frequency: t.frequency,
			total: 0
		};
		cur.total += t.amount;
		lines.set(key, cur);
	}
	const all = [...lines.values()].sort((a, b) => b.total - a.total);
	return { in: all.filter((l) => l.dir === 'in'), out: all.filter((l) => l.dir === 'out') };
}

/**
 * How long the liquid assets last at the current rate of spending: what
 * is liquid, over average monthly cash out across the last three whole
 * months. `liquid` is the known liquid value; `unvalued` counts liquid
 * assets with no value, which are left out rather than taken as zero.
 * @param {Date} [now]
 * @param {Book} [book]
 */
/**
 * Projected monthly outflow from payments tied to an asset or a liability,
 * plus liability schedules not already represented as a cash payment.
 * One-offs and untied cash lines are left out (decision 32).
 *
 * @param {Book} [book]
 * @returns {Map<string, number>} monthly outflow by organization id
 */
export function tiedOutByOrg(book = currentBook()) {
	return tiedNetByOrg(book);
}

export function runway(now = new Date(), book = currentBook()) {
	const sum = sumValue(activeAssets(book).filter((a) => a.liquidity === 'Liquid'));
	const monthly = [...tiedOutByOrg(book).values()].reduce((n, x) => n + x, 0);
	return {
		liquid: sum.total,
		unvalued: sum.unvalued,
		monthly,
		months: monthly > 0 ? sum.total / monthly : null
	};
}

/**
 * The liquid part of an asset, counted the way `rollup` counts value
 * (decision 6): a liquid asset is liquid whole; one that is not, but is
 * the sum of its parts, holds whatever of its parts is liquid, each less
 * the share held apart. A whole-valued asset that is not liquid holds
 * nothing liquid, whatever is inside its figure.
 * @param {string} id
 * @param {Book} [book]
 * @param {Set<string>} [seen]
 * @returns {ReturnType<typeof rollup>}
 */
export function liquidRollup(id, book = currentBook(), seen = new Set()) {
	const out = { total: 0, valued: 0, unvalued: 0, ids: /** @type {string[]} */ ([]), missing: /** @type {string[]} */ ([]) };
	const a = assetOf(id, book);
	if (!a || !isHeld(a) || seen.has(id)) return out;
	if (a.liquidity === 'Liquid') return rollup(id, book, seen);
	if (valueModeOf(a) !== 'parts') return out;
	const next = new Set(seen).add(id);
	for (const p of partsOf(id, book)) {
		const keep = 1 - heldApart(p, book);
		if (keep <= 0) continue;
		const r = liquidRollup(p, book, next);
		out.total += r.total * keep;
		out.valued += r.valued;
		out.unvalued += r.unvalued;
		out.ids.push(...r.ids);
		out.missing.push(...r.missing);
	}
	return out;
}

/**
 * The share of each organization an organization holds, itself at 1,
 * multiplied down Owner links and added up across every path, as net
 * worth does (decision 2). Links with no share recorded carry nothing; a
 * path that comes back on itself stops.
 * @param {string} org
 * @param {Book} [book]
 * @returns {Map<string, number>}
 */
export function orgShares(org, book = currentBook()) {
	/** @type {Map<string, number>} */
	const out = new Map();
	/** @param {Node} node @param {number} f @param {Set<string>} path */
	const walk = (node, f, path) => {
		const key = `${node.cls}:${node.id}`;
		if (path.has(key) || f <= 0) return;
		if (node.cls === 'organization') out.set(node.id, (out.get(node.id) ?? 0) + f);
		const next = new Set(path).add(key);
		for (const l of ownedBy(node, book)) {
			if (l.role !== 'Owner' || l.units === null) continue;
			walk(l.owned, (f * l.units) / SHARE_UNITS, next);
		}
	};
	walk({ cls: 'organization', id: org }, 1, new Set());
	return out;
}

/**
 * One organization's runway (decision 14): its share of the liquid
 * assets it holds, directly, through assets that hold them, and through
 * organizations it owns part of — counted once, as net worth counts them
 * (decisions 2, 4, 6) — over its share of what all of those spent: an
 * average month across the last three whole months. A household is an
 * organization like any other, so each spouse's runway counts their half
 * of the household's money and half of its spending.
 * `own` is what it spent itself; `monthly` adds its share of the rest.
 * @param {string} org
 * @param {Date} [now]
 * @param {Book} [book]
 */
export function runwayFor(org, now = new Date(), book = currentBook()) {
	const t = tally({ cls: 'organization', id: org }, { book, owedBy: new Map(), rollupOf: liquidRollup });
	const spent = tiedOutByOrg(book);
	let out = 0;
	for (const [o, f] of orgShares(org, book)) out += f * (spent.get(o) ?? 0);
	const monthly = out;
	return {
		org,
		liquid: t.value,
		unvalued: t.unvalued.size,
		own: spent.get(org) ?? 0,
		monthly,
		months: monthly > 0 ? t.value / monthly : null
	};
}

/* ── Activity ───────────────────────────────────────────────────────── */

/** The six things that happen to an asset. */
export const EVENT_TYPES = [
	'Acquired',
	'Moved',
	'Transferred',
	'Re-valued',
	'Balance updated',
	'Loan added',
	'Paid down',
	'Owner recorded',
	'Owner ended',
	'Stage changed',
	'Upkeep',
	'Let go'
];

/** @typedef {{ asset: string, type: string, detail: string, age: number }} EventRecord */

/** @type {EventRecord[]} */
const EVENTS = [
	{ asset: 'family-home', type: 'Acquired', detail: 'Purchased · deed recorded', age: 1990 },
	{ asset: 'family-home', type: 'Upkeep', detail: 'Roof inspected', age: 150 },
	{ asset: 'family-home', type: 'Re-valued', detail: 'Assessor notice added', age: 120 },
	{ asset: 'family-car', type: 'Acquired', detail: 'Bought used · title on file', age: 900 },
	{ asset: 'family-car', type: 'Re-valued', detail: 'Marked down to market', age: 60 },
	{ asset: 'family-car', type: 'Upkeep', detail: 'Service and tires', age: 45 },
	{
		asset: 'delivery-van',
		type: 'Acquired',
		detail: 'Financed through the business loan',
		age: 650
	},
	{ asset: 'delivery-van', type: 'Re-valued', detail: 'Marked down to market', age: 200 },
	{ asset: 'delivery-van', type: 'Upkeep', detail: 'Brakes replaced', age: 75 },
	{ asset: 'storage-racking', type: 'Acquired', detail: 'Lease signed', age: 280 },
	{ asset: 'storage-racking', type: 'Moved', detail: 'Installed at the storage site', age: 250 },
	{ asset: 'build-suite-code', type: 'Transferred', detail: 'Assigned to Azbolt', age: 520 },
	{ asset: 'build-suite-code', type: 'Re-valued', detail: 'Review document added', age: 90 },
	{ asset: 'carmen-contract', type: 'Acquired', detail: 'Agreement signed', age: 310 },
	{
		asset: 'nfta-014',
		type: 'Acquired',
		detail: 'Artist identity captured · token linked',
		age: 310
	},
	{ asset: 'nfta-014', type: 'Re-valued', detail: 'Review document added', age: 102 },
	{ asset: 'nfta-014', type: 'Upkeep', detail: 'Storage checked · facility confirmation', age: 93 },
	{ asset: 'nfta-022', type: 'Acquired', detail: 'Added to the Studio collection', age: 280 },
	{ asset: 'nfta-022', type: 'Moved', detail: 'Movement requested · not yet approved', age: 103 },
	{ asset: 'studio-collection', type: 'Acquired', detail: 'Four works brought together', age: 430 },
	{ asset: 'studio-collection', type: 'Re-valued', detail: 'Last valuation', age: 425 },
	{
		asset: 'household-savings',
		type: 'Re-valued',
		detail: 'Balance updated from statement',
		age: 12
	},
	{
		asset: 'azbolt-operating',
		type: 'Re-valued',
		detail: 'Balance updated from statement',
		age: 2
	},
	{ asset: 'office-printer', type: 'Acquired', detail: 'Bought new', age: 1100 },
	{
		asset: 'office-printer',
		type: 'Let go',
		detail: 'Sold · proceeds recorded as cash in',
		age: 20
	}
];

/**
 * @typedef {{ asset: string, name: string, type: string, detail: string, date: Date, when: string, line: string }} AssetEvent
 */

/**
 * Asset events, newest first — for one asset or across all of them.
 * @param {string|null} [assetId]
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {AssetEvent[]}
 */
/**
 * Status activity derived from records Chief already keeps (decision 41):
 * valuations and balance updates, loans against an asset, payments,
 * ownership links, and stage changes.
 * @param {Book} [book]
 * @param {Date} [now]
 * @returns {EventRecord[]}
 */
export function derivedEvents(book = currentBook(), now = new Date()) {
	/** @type {EventRecord[]} */
	const out = [];
	for (const [id, a] of Object.entries(book.assets)) {
		if (typeof a.valuedDaysAgo === 'number') {
			const moneyAsset = isMoneyCategory(a.category);
			out.push({
				asset: id,
				type: moneyAsset ? 'Balance updated' : 'Re-valued',
				detail:
					a.value === null
						? moneyAsset
							? 'Balance reviewed'
							: 'Value reviewed'
						: `${moneyAsset ? 'Balance' : 'Valued at'} ${valueWithUnit(a)}`,
				age: Math.max(0, a.valuedDaysAgo)
			});
		}
		if (typeof a.stageSetDaysAgo === 'number') {
			out.push({
				asset: id,
				type: 'Stage changed',
				detail: `Moved to ${stageLabel(stageOf(a))}`,
				age: Math.max(0, a.stageSetDaysAgo)
			});
		}
	}
	for (const l of Object.values(book.liabilities ?? {})) {
		if (!l.asset) continue;
		const s = startOf(l.started, now);
		const then = s ? new Date(s.year, s.month, 1) : null;
		const age = then
			? Math.max(0, Math.round((startOfDay(now).getTime() - startOfDay(then).getTime()) / DAY))
			: 0;
		out.push({
			asset: l.asset,
			type: 'Loan added',
			detail: l.name ? `${l.name} · ${money(l.startAmount ?? 0)}` : 'Loan recorded',
			age
		});
	}
	for (const row of [...(book.oneOff ?? []), ...(book.recurring ?? [])]) {
		const rec = /** @type {Record<string, any>} */ (row);
		const liabilityAsset = rec.liability ? book.liabilities?.[rec.liability]?.asset : '';
		const asset = rec.asset || liabilityAsset || '';
		if (!asset) continue;
		const when = rec.from instanceof Date ? rec.from : null;
		const age = when
			? Math.max(0, Math.round((startOfDay(now).getTime() - startOfDay(when).getTime()) / DAY))
			: 0;
		const inward = Boolean(rec.inward);
		out.push({
			asset,
			type: inward ? 'Balance updated' : 'Paid down',
			detail: rec.label || (inward ? 'Money in' : 'Payment'),
			age
		});
	}
	for (const l of book.assetLinks ?? []) {
		const owned = /** @type {string|{id?: string}} */ (l.owned);
		const asset = typeof owned === 'string' ? owned : owned?.id;
		if (!asset) continue;
		const started = l.started || l.since;
		const s = typeof started === 'string' ? startOf(started, now) : null;
		const then = s ? new Date(s.year, s.month, 1) : null;
		const age = then
			? Math.max(0, Math.round((startOfDay(now).getTime() - startOfDay(then).getTime()) / DAY))
			: 0;
		const who = nodeName(l.owner, book);
		const role = l.role || 'Owner';
		out.push({
			asset,
			type: l.ended ? 'Owner ended' : 'Owner recorded',
			detail: who ? `${who} · ${role}` : role,
			age
		});
	}
	return out;
}

/**
 * @param {string|null} [assetId]
 * @param {Date} [now]
 * @param {Book} [book]
 */
/**
 * A plain sentence for an activity row.
 * @param {{ asset?: string, name?: string, type?: string, detail?: string }} e
 * @param {Book} [book]
 */
export function eventLine(e, book = currentBook()) {
	const name = e.name || (e.asset ? assetOf(e.asset, book)?.name : '') || 'An asset';
	const d = String(e.detail ?? '').trim();
	const amount = d.match(/\$[\d,]+(?:\.\d+)?/);
	const who = d.includes('·') ? d.split('·')[0].trim() : '';
	const role = d.includes('·') ? d.split('·').slice(1).join('·').trim() : d;
	switch (e.type) {
		case 'Re-valued':
			if (/^Valued at /i.test(d)) return `${name} revalued at ${d.slice('Valued at '.length)}`;
			if (amount) return `${name} revalued at ${amount[0]}`;
			return `${name} was revalued`;
		case 'Balance updated':
			return amount ? `${name} balance updated to ${amount[0]}` : `${name} balance updated`;
		case 'Loan added': {
			const loanName = d.split('·')[0].trim() || 'A loan';
			return amount ? `${loanName} added, ${amount[0]} borrowed` : `${loanName} added`;
		}
		case 'Owner recorded':
			if (who && !/^owner$/i.test(who) && !/link/i.test(who)) {
				return /owner/i.test(role)
					? `${who} is now the owner of ${name}`
					: `${who} is now linked to ${name} as ${role}`;
			}
			return `An owner was recorded for ${name}`;
		case 'Owner ended':
			if (who && !/^owner$/i.test(who) && !/link/i.test(who)) {
				return `${who} is no longer the owner of ${name}`;
			}
			return `Ownership of ${name} ended`;
		case 'Paid down':
			return d ? `${d} paid on ${name}` : `A payment was made on ${name}`;
		case 'Stage changed':
			return d ? `${name}: ${d.charAt(0).toLowerCase()}${d.slice(1)}` : `${name} changed stage`;
		case 'Acquired':
			return d ? `${name} acquired. ${d}` : `${name} was acquired`;
		case 'Let go':
			return d ? `${name} was let go. ${d}` : `${name} was let go`;
		case 'Moved':
		case 'Transferred':
		case 'Upkeep':
			return d ? `${name}: ${d}` : `${name} — ${(e.type || 'update').toLowerCase()}`;
		default:
			return d ? `${name}: ${d}` : name;
	}
}

/**
 * Status and activity for one asset, or the whole book when no id is given.
 * @param {string|null} [assetId]
 * @param {Date} [now]
 * @param {Book} [book]
 * @returns {{ asset: string, name: string, type: string, detail: string, date: Date, when: string, line: string, key: string }[]}
 */
export function events(assetId = null, now = new Date(), book = currentBook()) {
	const merged = [];
	const seen = new Set();
	for (const e of [...(book.events ?? []), ...derivedEvents(book, now)]) {
		const key = `${e.asset}|${e.type}|${e.detail}|${e.age}`;
		if (seen.has(key)) continue;
		seen.add(key);
		merged.push(e);
	}
	return merged
		.filter((e) => !assetId || e.asset === assetId)
		.sort((a, b) => a.age - b.age)
		.map((e) => {
			const date = daysAgo(e.age, now);
			const name = assetOf(e.asset, book)?.name ?? e.asset;
			const row = {
				asset: e.asset,
				name,
				type: e.type,
				detail: e.detail,
				date,
				when: dayLabel(date, now)
			};
			// Unique within the list (the merge above drops exact repeats), so
			// a keyed {#each} never sees two alike: the same kind of event on
			// the same asset on another day is a different row.
			const key = `${e.asset}|${e.type}|${e.detail}|${e.age}`;
			return { ...row, key, line: eventLine(row, book) };
		});
}

/**
 * When an asset's value was last looked at, in words.
 * @param {Asset} a
 * @param {Date} [now]
 */
export function valuedLine(a, now = new Date()) {
	if (valueModeOf(a) === 'parts') return 'Sum of its parts';
	if (a.value === null) return isMoneyCategory(a.category) ? 'No balance yet' : 'No value recorded';
	if (a.valuedDaysAgo === null) return money(a.value);
	return `${money(a.value)} · reviewed ${inSentence(dayLabel(daysAgo(a.valuedDaysAgo, now), now))}`;
}

/* ── The book ───────────────────────────────────────────────────────── */

/**
 * Everything the selectors above read, as one value. Each selector takes
 * the book it works on as its last argument, and defaults to this sample
 * book, so a screen can call `activeAssets()` today and a live book can
 * be passed in later without changing what the rules are.
 *
 * @typedef {{
 *   orgs: Record<string, { name: string, controlledBy?: string|null, spheres?: string[], person?: string|null, code?: string, stakeUnits?: number|null, stage?: string, outside?: boolean, isMe?: boolean, isChief?: boolean, workEmail?: string, associateLevel?: number|null }>,
 *   categories: { id: string, name: string }[],
 *   assets: Record<string, Asset>,
 *   orgLinks: Record<string, Partial<Link>>,
 *   assetLinks: AssetLink[],
 *   orgShares: OrgShare[],
 *   chief: string,
 *   liabilities: Record<string, Liability>,
 *   recurring: Recurring[],
 *   oneOff: OneOff[],
 *   events: EventRecord[],
 *   sphereParents?: Record<string, string>,
 *   groups?: Record<string, { name: string, kind: string, notes: string }>
 * }} Book
 */

/** @type {Book} */
export const SAMPLE_BOOK = {
	orgs: ORGS,
	categories: ASSET_CATEGORIES,
	assets: ASSETS,
	orgLinks: ORG_LINK_DETAIL,
	assetLinks: ASSET_LINKS,
	orgShares: ORG_SHARES,
	chief: CHIEF_ORG,
	liabilities: LIABILITIES,
	recurring: RECURRING,
	oneOff: ONE_OFF,
	events: EVENTS
};

/**
 * The book the screens read when they pass none: the signed-in account's
 * own records once they have loaded (see live.js), otherwise the sample.
 * @type {Book|null}
 */
let CURRENT = null;

/** @returns {Book} */
export function currentBook() {
	return CURRENT ?? SAMPLE_BOOK;
}

/**
 * Swaps the book every selector reads by default. Null goes back to the
 * sample book.
 * @param {Book|null} book
 */
export function useBook(book) {
	CURRENT = book;
}
