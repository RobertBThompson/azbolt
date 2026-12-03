import { describe, expect, it } from 'vitest';
import { liquidRollup, orgShares, orgWorth, ownerUnitsLeft, runwayFor } from './assets.js';

/** @typedef {import('./assets.js').Book} Book */
/** @typedef {import('./assets.js').Asset} Asset */
/** @typedef {import('./assets.js').AssetLink} AssetLink */
/** @typedef {import('./assets.js').OrgShare} OrgShare */

const NOW = new Date(2026, 10, 14);

/** @param {Record<string, any>} over @returns {Asset} */
const asset = (over) => /** @type {Asset} */ ({
	name: 'Thing',
	category: 'cash',
	blurb: '',
	value: 100,
	valuedDaysAgo: 10,
	quantity: 1,
	rights: '',
	period: '',
	tangibility: 'Intangible',
	liquidity: 'Liquid',
	inventory: 'Not inventory',
	notes: '',
	claims: [],
	endeavors: [],
	storage: '',
	...over
});

/** @param {string} owner @param {string} owned @param {number|null} units @param {'organization'|'asset'} [cls] @returns {AssetLink} */
const hold = (owner, owned, units, cls = 'organization') => ({
	owner: { cls, id: owner },
	owned,
	role: /** @type {const} */ ('Owner'),
	units,
	startValue: null,
	since: '',
	claims: 0
});

/** @param {string} owner @param {string} owned @param {number|null} units @returns {OrgShare} */
const share = (owner, owned, units) => ({ owner, owned, role: /** @type {const} */ ('Owner'), units, startValue: null, since: '', claims: 0 });

/** @param {string} org @param {number} amount @param {string} [asset] */
const spend = (org, amount, asset) => ({
	label: `${org} costs`,
	org,
	inward: false,
	category: 'Costs',
	amount,
	day: 1,
	from: new Date(2025, 0, 1),
	asset
});

/**
 * Two spouses own a household 50/50; the household owns all of a company
 * through a 60% share. Money sits at every level.
 * @param {Partial<Book>} [over]
 * @returns {Book}
 */
const family = (over = {}) =>
	/** @type {Book} */ ({
		orgs: Object.fromEntries(['me', 'spouse', 'home', 'co'].map((id) => [id, { name: id, controlledBy: null }])),
		categories: [{ id: 'cash', name: 'Cash' }],
		assets: {
			mine: asset({ name: 'My checking', value: 10000 }),
			joint: asset({ name: 'Joint savings', value: 40000 }),
			opco: asset({ name: 'Operating account', value: 100000 }),
			house: asset({ name: 'House', value: 500000, liquidity: 'Not liquid' })
		},
		orgLinks: {},
		assetLinks: [
			hold('me', 'mine', 10000),
			hold('home', 'joint', 10000),
			hold('home', 'house', 10000),
			hold('co', 'opco', 10000)
		],
		orgShares: [share('me', 'home', 5000), share('spouse', 'home', 5000), share('home', 'co', 6000)],
		chief: 'me',
		liabilities: {},
		recurring: [spend('me', 1000, 'mine'), spend('home', 4000, 'joint'), spend('co', 10000, 'opco')],
		oneOff: [],
		events: [],
		...over
	});

describe('runway counts what an organization holds at any depth (decision 14)', () => {
	it('takes its share of liquid money through the organizations it owns', () => {
		const r = runwayFor('me', NOW, family());
		// 10,000 own + half of 40,000 + half of 60% of 100,000
		expect(r.liquid).toBe(10000 + 20000 + 30000);
		// 1,000 own + half of 4,000 + half of 60% of 10,000 a month
		expect(r.own).toBe(1000);
		expect(r.monthly).toBe(1000 + 2000 + 3000);
		expect(r.months).toBe(10);
	});

	it('never counts the same money twice across the family', () => {
		const book = family();
		const me = runwayFor('me', NOW, book);
		const spouse = runwayFor('spouse', NOW, book);
		const home = runwayFor('home', NOW, book);
		expect(home.liquid).toBe(40000 + 60000);
		// The two spouses hold all of the household, so between them they
		// count the household's money once, plus their own.
		expect(me.liquid + spouse.liquid).toBe(10000 + home.liquid);
		expect(me.monthly + spouse.monthly).toBe(1000 + home.monthly);
	});

	it('leaves the non-liquid out, as net worth would count it', () => {
		const book = family();
		expect(orgWorth('home', NOW, book).value).toBe(40000 + 500000 + 60000);
		expect(runwayFor('home', NOW, book).liquid).toBe(100000);
	});

	it('reaches money held inside an asset, and a part held with its parent', () => {
		const book = family({
			assets: {
				...family().assets,
				// A brokerage account (sum of parts, not liquid itself) holding
				// cash and a lock-up; and a trust (an asset) holding a fund.
				brokerage: asset({ name: 'Brokerage', value: null, valueMode: 'parts', liquidity: 'Not liquid' }),
				sweep: asset({ name: 'Sweep cash', value: 7000, parent: 'brokerage' }),
				lockup: asset({ name: 'Lock-up', value: 9000, parent: 'brokerage', liquidity: 'Not liquid' }),
				trust: asset({ name: 'Trust', value: 0, liquidity: 'Not liquid' }),
				fund: asset({ name: 'Money market', value: 3000 })
			},
			assetLinks: [
				...family().assetLinks,
				hold('me', 'brokerage', 10000),
				hold('me', 'trust', 10000),
				hold('trust', 'fund', 10000, 'asset')
			]
		});
		expect(liquidRollup('brokerage', book).total).toBe(7000);
		expect(runwayFor('me', NOW, book).liquid).toBe(60000 + 7000 + 3000);
	});

	it('leaves out a part someone else holds apart, which they count instead', () => {
		const book = family({
			assets: {
				...family().assets,
				brokerage: asset({ name: 'Brokerage', value: null, valueMode: 'parts', liquidity: 'Not liquid' }),
				sweep: asset({ name: 'Sweep cash', value: 8000, parent: 'brokerage' })
			},
			assetLinks: [...family().assetLinks, hold('me', 'brokerage', 10000), hold('spouse', 'sweep', 2500)]
		});
		expect(runwayFor('me', NOW, book).liquid).toBe(60000 + 6000);
		// Half the household's 100,000, plus the quarter of the sweep held apart.
		expect(runwayFor('spouse', NOW, book).liquid).toBe(50000 + 2000);
	});

	it('counts only payments tied to an asset or a liability, not everyday spend (decision 32)', () => {
		const book = family({
			recurring: [
				spend('me', 1000, 'mine'),
				{ label: 'Lunch', org: 'me', inward: false, category: 'Office', amount: 9999, day: 2, from: new Date(2025, 0, 1) }
			]
		});
		expect(runwayFor('me', NOW, book).own).toBe(1000);
	});

	it('counts liquid money with no value as unvalued, never as zero', () => {
		const book = family({ assets: { ...family().assets, mine: asset({ name: 'My checking', value: null }) } });
		const r = runwayFor('me', NOW, book);
		expect(r.liquid).toBe(50000);
		expect(r.unvalued).toBe(1);
	});

	it('stops at a cycle and skips shares nobody recorded', () => {
		const book = family({
			orgShares: [share('me', 'home', 5000), share('home', 'me', 5000), share('home', 'co', null)]
		});
		const shares = orgShares('me', book);
		expect(shares.get('me')).toBe(1);
		expect(shares.get('home')).toBe(0.5);
		expect(shares.has('co')).toBe(false);
		expect(runwayFor('me', NOW, book).liquid).toBe(10000 + 20000);
	});
});

describe('owner units left on an asset (decision 5)', () => {
	it('is what the recorded Owner shares leave of 10,000', () => {
		const book = family({
			assetLinks: [hold('me', 'joint', 6000), hold('spouse', 'joint', 2500), { ...hold('home', 'joint', null), role: /** @type {const} */ ('Control') }]
		});
		expect(ownerUnitsLeft('joint', book)).toBe(1500);
		expect(ownerUnitsLeft('joint', book, book.assetLinks[0])).toBe(7500);
		expect(ownerUnitsLeft('mine', book)).toBe(10000);
		const over = family({ assetLinks: [hold('me', 'joint', 10000), hold('spouse', 'joint', 5000)] });
		expect(ownerUnitsLeft('joint', over)).toBe(0);
	});
});
