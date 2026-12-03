import { describe, expect, it } from 'vitest';
import {
	activeAssets,
	assetOf,
	assetValue,
	attention,
	balanceOf,
	cashFor,
	cashLines,
	categoryName,
	categorySummary,
	chiefWorth,
	controllingOrgs,
	dueDates,
	dueIn,
	events,
	linkOf,
	linkValue,
	links,
	liabilities,
	liabilityOf,
	money,
	netWorth,
	nextDue,
	nodeName,
	orgWorth,
	owedAgainst,
	owedMonthly,
	owedOn,
	owedTotal,
	assetEquity,
	bookEquity,
	equityLine,
	eventLine,
	scheduledPayment,
	SAMPLE_BOOK,
	ownedBy,
	ownerLine,
	ownersOf,
	ownershipTree,
	parentOf,
	parseAmount,
	partsOf,
	rollup,
	pct,
	rootOrgs,
	runway,
	short,
	shortSigned,
	signed,
	startOf,
	sumValue,
	trackedWorth,
	transactions,
	txAmount,
	unitsFromPct,
	upcomingPayment,
	valueModeOf,
	valueText,
	worthByOrganization
} from './assets.js';

/** A local date, so the tests mean the same thing in every time zone. */
const on = (/** @type {number} */ y, /** @type {number} */ m, /** @type {number} */ d) =>
	new Date(y, m - 1, d);
const ymd = (/** @type {Date|null|undefined} */ d) =>
	d
		? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
		: null;

/** @typedef {import('./assets.js').Asset} Asset */
/** @typedef {import('./assets.js').Liability} Liability */
/** @typedef {import('./assets.js').Tx} Tx */

/** @param {Partial<Asset>} over @returns {Asset} */
const asset = (over) => ({
	name: 'Thing',
	category: 'equipment',
	blurb: '',
	value: 100,
	valuedDaysAgo: 10,
	quantity: 1,
	rights: '',
	period: '',
	tangibility: 'Tangible',
	liquidity: 'Not liquid',
	inventory: 'Not inventory',
	notes: '',
	claims: [],
	endeavors: [],
	storage: '',
	...over
});

/** @param {Partial<Liability>} over @returns {Liability} */
const liability = (over) => ({
	name: 'Loan',
	type: 'Loan Note',
	lender: 'lender',
	asset: null,
	borrower: 'acme',
	startAmount: 1000,
	rate: 5,
	payment: 100,
	frequency: 'Monthly',
	months: 12,
	started: 'January 2026',
	dueDay: 1,
	notes: '',
	...over
});

/** @param {Partial<Tx>} over @returns {Tx} */
const tx = (over) => ({
	id: Math.random().toString(36),
	label: 'Line',
	org: 'acme',
	type: 'Cash In',
	category: 'Other',
	amount: 0,
	frequency: 'Once',
	date: on(2026, 11, 1),
	...over
});

/**
 * A small book that shares nothing with the sample one: if a selector
 * still read the module fixtures, these numbers would not come out.
 * @returns {import('./assets.js').Book}
 */
const testBook = () => ({
	orgs: {
		hold: { name: 'Hold Co', controlledBy: null },
		acme: { name: 'Acme', controlledBy: 'hold' }
	},
	categories: [
		{ id: 'equipment', name: 'Equipment' },
		{ id: 'cash-account', name: 'Cash account' },
		{ id: 'art', name: 'Art' }
	],
	assets: {
		press: asset({ name: 'Press', value: 1000 }),
		till: asset({ name: 'Till', category: 'cash-account', liquidity: 'Liquid', value: 2500 }),
		vault: asset({ name: 'Vault', category: 'cash-account', liquidity: 'Liquid', value: null }),
		box: asset({ name: 'Box', value: 0 }),
		print: asset({ name: 'Print', category: 'art', value: 300 }),
		orphan: asset({ name: 'Orphan', value: 50 }),
		sold: asset({ name: 'Sold', value: 9999, letGo: true })
	},
	orgLinks: { 'hold>acme': { role: 'Owner', units: 10000, since: '2020', claims: 1 } },
	orgShares: [],
	chief: 'hold',
	assetLinks: [
		{
			owner: { cls: 'organization', id: 'acme' },
			owned: 'press',
			role: 'Owner',
			units: 10000,
			startValue: 800,
			since: '2024',
			claims: 1
		},
		{
			owner: { cls: 'organization', id: 'acme' },
			owned: 'till',
			role: 'Owner',
			units: 5000,
			startValue: null,
			since: '2024',
			claims: 1
		},
		{
			owner: { cls: 'organization', id: 'acme' },
			owned: 'vault',
			role: 'Owner',
			units: 10000,
			startValue: null,
			since: '2024',
			claims: 0
		},
		{
			owner: { cls: 'organization', id: 'hold' },
			owned: 'box',
			role: 'Owner',
			units: 10000,
			startValue: 0,
			since: '2024',
			claims: 0
		},
		// An asset owning an asset; the chain still ends at Acme.
		{
			owner: { cls: 'asset', id: 'press' },
			owned: 'print',
			role: 'Owner',
			units: 10000,
			startValue: 200,
			since: '2025',
			claims: 0
		}
	],
	liabilities: {
		// No interest, so the balances are easy to check by hand: eleven
		// payments of 100 by 13 November leave 600, three of 300 leave 900.
		loan: liability({
			name: 'Press loan',
			asset: 'press',
			startAmount: 1700,
			rate: 0,
			payment: 100
		}),
		lease: liability({
			name: 'Till lease',
			type: 'Lease',
			asset: 'till',
			startAmount: 1800,
			rate: 0,
			payment: 300,
			frequency: 'Quarterly',
			months: 36,
			started: 'February 2026',
			dueDay: 31
		})
	},
	recurring: [
		{ label: 'Rent', org: 'acme', inward: false, category: 'Office', amount: 500, day: 31 },
		{ label: 'Sales', org: 'acme', inward: true, category: 'Product', amount: 800, day: 5 }
	],
	oneOff: [
		{ label: 'Refund', org: 'hold', type: 'Cash In', category: 'Other', amount: 25, age: 3 }
	],
	events: [
		{ asset: 'press', type: 'Acquired', detail: 'Bought', age: 400 },
		{ asset: 'press', type: 'Re-valued', detail: 'Looked at', age: 5 },
		{ asset: 'till', type: 'Acquired', detail: 'Bought', age: 30 }
	]
});

describe('money', () => {
	it('keeps the cents', () => {
		expect(money(1240)).toBe('$1,240.00');
		expect(money(1240.5)).toBe('$1,240.50');
		expect(money(83.17)).toBe('$83.17');
		expect(money(0.1 + 0.2)).toBe('$0.30');
		expect(money(1.005)).toBe('$1.01');
		expect(money(312400)).toBe('$312,400.00');
	});
	it('signs a negative, but never a negative zero', () => {
		expect(money(-310.5)).toBe('−$310.50');
		expect(money(-0.001)).toBe('$0.00');
	});
	it('shows a dash for no amount, and never a made-up one', () => {
		expect(money(null)).toBe('—');
		expect(money(undefined)).toBe('—');
		expect(money(NaN)).toBe('—');
		expect(money(0)).toBe('$0.00');
	});
	it('signed and txAmount carry cents too', () => {
		expect(signed(4872)).toBe('+$4,872.00');
		expect(signed(-12.3)).toBe('−$12.30');
		expect(txAmount(tx({ type: 'Cash In', amount: 1240.5 }))).toBe('+$1,240.50');
		expect(txAmount(tx({ type: 'Actual Expense', amount: 83.17 }))).toBe('−$83.17');
	});
	it('short stays compact, whole dollars on purpose', () => {
		expect(short(1240.5)).toBe('$1,241');
		expect(short(42300)).toBe('$42K');
		expect(short(1_250_000)).toBe('$1.25M');
		expect(shortSigned(-42300)).toBe('−$42K');
		expect(shortSigned(870)).toBe('+$870');
	});
});

describe('parseAmount', () => {
	it('accepts a positive amount with up to two decimals', () => {
		expect(parseAmount('1240')).toEqual({ ok: true, value: 1240 });
		expect(parseAmount('1240.5')).toEqual({ ok: true, value: 1240.5 });
		expect(parseAmount(' $1,240.50 ')).toEqual({ ok: true, value: 1240.5 });
		expect(parseAmount('.75')).toEqual({ ok: true, value: 0.75 });
		expect(parseAmount('12.')).toEqual({ ok: true, value: 12 });
	});
	it('refuses empty, zero, negative, text and three decimals', () => {
		for (const bad of [
			null,
			undefined,
			'',
			'   ',
			'0',
			'0.00',
			'-5',
			'abc',
			'1.2.3',
			'.',
			'12.345',
			'1e3'
		])
			expect(parseAmount(bad).ok, String(bad)).toBe(false);
	});
	it('says why', () => {
		const r = parseAmount('12.345');
		expect(r.ok).toBe(false);
		if (!r.ok) expect(r.reason).toMatch(/two decimals/);
	});
});

describe('sumValue', () => {
	it('never counts an unknown value as zero', () => {
		const s = sumValue([{ value: 100 }, { value: null }, { value: 0 }, {}]);
		expect(s).toEqual({ total: 100, valued: 2, unvalued: 2 });
	});
	it('keeps a recorded zero as a real value', () => {
		expect(sumValue([{ value: 0 }])).toEqual({ total: 0, valued: 1, unvalued: 0 });
		expect(sumValue([{ value: null }])).toEqual({ total: 0, valued: 0, unvalued: 1 });
		expect(sumValue([])).toEqual({ total: 0, valued: 0, unvalued: 0 });
	});
	it('says "known value" whenever something is missing', () => {
		expect(valueText({ total: 1200, valued: 3, unvalued: 0 })).toBe('$1,200.00');
		expect(valueText({ total: 1200, valued: 2, unvalued: 1 })).toBe(
			'$1,200.00 known value · 1 without a value'
		);
		expect(valueText({ total: 0, valued: 0, unvalued: 2 })).toBe('2 without a value');
		expect(valueText({ total: 0, valued: 1, unvalued: 0 })).toBe('$0.00');
	});
});

describe('cashLines', () => {
	it('keeps income and expense with the same label apart', () => {
		const lines = cashLines([
			tx({ label: 'Consulting', type: 'Cash In', amount: 100 }),
			tx({ label: 'Consulting', type: 'Actual Expense', amount: 40 }),
			tx({ label: 'Consulting', type: 'Cash In', amount: 50 })
		]);
		expect(lines.in).toHaveLength(1);
		expect(lines.in[0]).toMatchObject({ label: 'Consulting', dir: 'in', total: 150 });
		expect(lines.out).toHaveLength(1);
		expect(lines.out[0]).toMatchObject({ label: 'Consulting', dir: 'out', total: 40 });
	});
	it('keeps the same label at two organizations apart', () => {
		const lines = cashLines([
			tx({ label: 'Wages', org: 'acme', type: 'Actual Expense', amount: 10 }),
			tx({ label: 'Wages', org: 'hold', type: 'Actual Expense', amount: 20 })
		]);
		expect(lines.out.map((l) => [l.org, l.total])).toEqual([
			['hold', 20],
			['acme', 10]
		]);
		expect(new Set(lines.out.map((l) => l.key)).size).toBe(2);
	});
	it('only counts what has moved', () => {
		const lines = cashLines([
			tx({ label: 'Invoice', type: 'Cash Receivable', amount: 999 }),
			tx({ label: 'Bill', type: 'Payable', amount: 999 })
		]);
		expect(lines).toEqual({ in: [], out: [] });
	});
});

describe('schedules', () => {
	it('dueIn puts a missing day on the last day of the month', () => {
		expect(ymd(dueIn(2025, 1, 31))).toBe('2025-02-28');
		expect(ymd(dueIn(2024, 1, 31))).toBe('2024-02-29');
		expect(ymd(dueIn(2025, 3, 31))).toBe('2025-04-30');
		expect(ymd(dueIn(2025, 12, 15))).toBe('2026-01-15');
	});
	it('reads a start with or without a year', () => {
		expect(startOf('June 2021')).toEqual({ year: 2021, month: 5 });
		expect(startOf('February', on(2026, 11, 13))).toEqual({ year: 2026, month: 1 });
		expect(startOf('December', on(2026, 11, 13))).toEqual({ year: 2025, month: 11 });
		expect(startOf('Standing')).toBeNull();
	});

	it('reads an ISO date or a Date as a start', () => {
		expect(startOf('2021-06-15')).toEqual({ year: 2021, month: 5 });
		expect(startOf(new Date(2021, 5, 15))).toEqual({ year: 2021, month: 5 });
	});
	it('monthly: anchors on the start and moves to the next month once paid', () => {
		const l = liability({ started: 'June 2021', dueDay: 1, months: 360 });
		expect(ymd(nextDue(l, on(2026, 11, 13)))).toBe('2026-12-01');
		expect(ymd(nextDue(l, on(2026, 12, 1)))).toBe('2026-12-01');
	});
	it('never falls due before it started', () => {
		const l = liability({ started: 'March 2027', dueDay: 10, months: 12 });
		expect(ymd(nextDue(l, on(2026, 11, 13)))).toBe('2027-03-10');
	});
	it('the 31st lands on the last day of a short month', () => {
		const l = liability({ started: 'January 2024', dueDay: 31, months: 36 });
		expect(ymd(nextDue(l, on(2024, 2, 5)))).toBe('2024-02-29');
		expect(ymd(nextDue(l, on(2025, 2, 5)))).toBe('2025-02-28');
		expect(ymd(nextDue(l, on(2025, 4, 15)))).toBe('2025-04-30');
		expect(ymd(nextDue(l, on(2025, 5, 1)))).toBe('2025-05-31');
	});
	it('quarterly: every three months from the start, not calendar quarters', () => {
		const l = liability({ frequency: 'Quarterly', started: 'February', dueDay: 15, months: 36 });
		// Feb, May, Aug, Nov — the old rule said 15 December.
		expect(ymd(nextDue(l, on(2026, 11, 13)))).toBe('2026-11-15');
		expect(ymd(nextDue(l, on(2026, 11, 16)))).toBe('2027-02-15');
	});
	it('quarterly on the 31st clamps too', () => {
		const l = liability({
			frequency: 'Quarterly',
			started: 'January 2025',
			dueDay: 31,
			months: 24
		});
		expect(ymd(nextDue(l, on(2025, 2, 1)))).toBe('2025-04-30');
		expect(ymd(nextDue(l, on(2025, 5, 1)))).toBe('2025-07-31');
	});
	it('stops when the term is over', () => {
		const l = liability({ started: 'January 2026', dueDay: 1, months: 3 });
		expect(dueDates(l, on(2025, 1, 1), on(2027, 1, 1)).map(ymd)).toEqual([
			'2026-01-01',
			'2026-02-01',
			'2026-03-01'
		]);
		expect(nextDue(l, on(2026, 5, 1))).toBeNull();
	});
});

describe('selectors read the book they are given', () => {
	const book = testBook();
	const now = on(2026, 11, 13);

	it('assets', () => {
		expect(activeAssets(book).map((a) => a.id)).toEqual([
			'press',
			'till',
			'vault',
			'box',
			'print',
			'orphan'
		]);
		expect(assetOf('press', book)?.name).toBe('Press');
		// Not in this book, even though the sample book has it.
		expect(assetOf('nfta-014', book)).toBeNull();
		expect(assetOf('toString', book)).toBeNull();
		expect(categoryName('art', book)).toBe('Art');
	});

	it('value: known total and how many have none', () => {
		expect(assetValue(book)).toEqual({ total: 3850, valued: 5, unvalued: 0 });
		// Everything tracked, whoever holds it.
		expect(trackedWorth(now, book).net).toBe(3850 - 1500);
		// The Chief's own: Hold holds all of Acme, which holds the press
		// (and the print under it) and half the till, and owes 1,500.
		expect(netWorth(now, book)).toBe(1000 + 300 + 1250 - 1500);
		const { used, empty } = categorySummary(book);
		expect(used.map((c) => [c.id, c.count, c.value.total, c.value.unvalued])).toEqual([
			['equipment', 3, 1050, 0],
			['cash-account', 2, 2500, 0],
			['art', 1, 300, 0]
		]);
		expect(empty).toEqual([]);
	});

	it('links come from this book', () => {
		const all = links(book);
		expect(all.map((l) => l.id).sort()).toEqual(
			['acme-press', 'acme-till', 'acme-vault', 'hold-acme', 'hold-box', 'press-print'].sort()
		);
		expect(linkOf('acme-till', book)?.currentValue).toBe(1250);
		expect(linkOf('acme-till', book)?.disposable).toBe(1250);
		// Unknown stays unknown down the chain: not a share of zero.
		expect(linkOf('acme-vault', book)?.currentValue).toBeNull();
		expect(linkOf('acme-vault', book)?.disposable).toBeNull();
		expect(linkOf('hold-box', book)?.currentValue).toBe(0);
		expect(linkOf('nope', book)).toBeNull();
		expect(nodeName({ cls: 'organization', id: 'acme' }, book)).toBe('Acme');
		expect(nodeName({ cls: 'asset', id: 'print' }, book)).toBe('Print');
		expect(ownersOf({ cls: 'asset', id: 'print' }, book).map((l) => l.id)).toEqual(['press-print']);
		expect(
			ownedBy({ cls: 'organization', id: 'hold' }, book)
				.map((l) => l.id)
				.sort()
		).toEqual(['hold-acme', 'hold-box']);
	});

	it('ownership chains and attention', () => {
		expect(controllingOrgs('print', book)).toEqual(['acme']);
		expect(controllingOrgs('orphan', book)).toEqual([]);
		expect(ownerLine('print', book)).toBe('Press');
		expect(ownerLine('orphan', book)).toBe('No owner recorded');
		expect(attention('orphan', book)).toEqual(['No owner — it has to end up with an organization']);
		expect(attention('vault', book)).toEqual([]);
		expect(attention('box', book)).toEqual([]);
		const tree = ownershipTree(book);
		expect(tree.rows[0]).toMatchObject({ node: { cls: 'organization', id: 'hold' }, depth: 0 });
		expect(tree.loose.map((a) => a.id)).toEqual(['orphan']);
	});

	it('liabilities', () => {
		expect(liabilities(now, book).map((l) => l.id)).toEqual(['loan', 'lease']);
		expect(liabilityOf('lease', now, book)?.name).toBe('Till lease');
		expect(liabilityOf('lease', now, book)).toMatchObject({ balance: 900, paid: 3 });
		expect(liabilityOf('house-note', now, book)).toBeNull();
		expect(owedTotal(now, book)).toBe(1500);
		expect(owedMonthly(book)).toBe(100 + 300 / 3);
		expect(owedAgainst('press', now, book).map((l) => l.id)).toEqual(['loan']);
		// Loan: monthly on the 1st from January 2026, 12 months → 1 Dec.
		// Lease: quarterly on the 31st from February 2026 → 30 Nov.
		const next = upcomingPayment(now, book);
		expect(next?.l.id).toBe('lease');
		expect(ymd(next?.due)).toBe('2026-11-30');
	});

	it('cash follows the same schedules and clamps the 31st', () => {
		const all = transactions(now, book);
		const rent = all.filter((t) => t.label === 'Rent').map((t) => ymd(t.date));
		expect(rent).toContain('2026-02-28');
		expect(rent).toContain('2026-09-30');
		expect(rent).not.toContain('2026-03-03');
		const lease = all.filter((t) => t.label === 'Till lease').map((t) => ymd(t.date));
		expect(lease).toEqual(['2026-11-30', '2026-08-31', '2026-05-31', '2026-02-28']);
		const month = cashFor('month', now, book);
		expect(month.every((t) => t.date.getMonth() === 10)).toBe(true);
		expect(month.find((t) => t.label === 'Till lease')?.type).toBe('Projected Expense');
		const left = runway(now, book);
		expect(left.liquid).toBe(2500);
		expect(left.unvalued).toBe(0);
	});

	it('events', () => {
		const press = events('press', now, book);
		expect(press.map((e) => e.type)).toContain('Re-valued');
		expect(press.map((e) => e.type)).toContain('Acquired');
		expect(press.every((e) => e.name === 'Press')).toBe(true);
		expect(events(null, now, book).length).toBeGreaterThanOrEqual(3);
	});

	it('events have a unique key, even for the same kind of event on another day', () => {
		const twice = {
			...book,
			events: [
				{ asset: 'press', type: 'Re-valued', detail: 'Checked', age: 3 },
				{ asset: 'press', type: 'Re-valued', detail: 'Checked', age: 40 },
				{ asset: 'press', type: 'Re-valued', detail: 'Checked', age: 3 }
			]
		};
		const keys = events(null, now, /** @type {any} */ (twice)).map((e) => e.key);
		expect(new Set(keys).size).toBe(keys.length);
		expect(keys.filter((k) => k.startsWith('press|Re-valued|Checked|')).length).toBe(2);
	});
});

describe('the sample book is still the default', () => {
	it('screens can call selectors with no book', () => {
		expect(activeAssets().length).toBeGreaterThan(0);
		expect(assetOf('nfta-014')?.name).toBeTruthy();
		expect(assetOf('no-such-asset')).toBeNull();
		expect(liabilityOf('no-such-liability')).toBeNull();
		expect(linkOf('no-such-link')).toBeNull();
		// Two assets with no value: the Carmen contract and the racking lease.
		expect(assetValue().unvalued).toBe(2);
	});
});

/**
 * A book built from parts, for the ownership cases. Organizations,
 * assets, Owner shares between organizations, asset links and loans.
 * @param {{
 *   orgs: string[], chief: string,
 *   assets?: Record<string, number|null>,
 *   shares?: [string, string, number|null][],
 *   holds?: [string, string, number|null, string?][],
 *   loans?: Record<string, { borrower: string, amount: number }>
 * }} p
 * @returns {import('./assets.js').Book}
 */
const ownBook = (p) => ({
	orgs: Object.fromEntries(p.orgs.map((id) => [id, { name: id, controlledBy: null }])),
	categories: [{ id: 'equipment', name: 'Equipment' }],
	assets: Object.fromEntries(
		Object.entries(p.assets ?? {}).map(([id, value]) => [id, asset({ name: id, value })])
	),
	orgLinks: {},
	assetLinks: (p.holds ?? []).map(([owner, owned, units, role]) => ({
		owner: { cls: 'organization', id: owner },
		owned,
		role: /** @type {import('./assets.js').OwnerType} */ (role ?? 'Owner'),
		units,
		startValue: null,
		since: '',
		claims: 0
	})),
	orgShares: (p.shares ?? []).map(([owner, owned, units]) => ({
		owner,
		owned,
		role: 'Owner',
		units,
		startValue: null,
		since: '',
		claims: 0
	})),
	chief: p.chief,
	// A loan that starts after `now` has had no payments, so it is still its start amount.
	liabilities: Object.fromEntries(
		Object.entries(p.loans ?? {}).map(([id, l]) => [
			id,
			liability({ name: id, borrower: l.borrower, startAmount: l.amount, started: 'January 2030' })
		])
	),
	recurring: [],
	oneOff: [],
	events: []
});

describe('shares are units of 10,000', () => {
	it('shows units as a percent', () => {
		expect(pct(10000)).toBe('100%');
		expect(pct(5000)).toBe('50%');
		expect(pct(225)).toBe('2.25%');
		expect(pct(1)).toBe('0.01%');
		expect(pct(null)).toBe('—');
	});
	it('reads a typed percent back into units, or refuses it', () => {
		expect(unitsFromPct('50')).toBe(5000);
		expect(unitsFromPct(' 2.25 % ')).toBe(225);
		expect(unitsFromPct('100')).toBe(10000);
		expect(unitsFromPct('0')).toBe(0);
		for (const bad of ['', 'half', '100.01', '-1', '1.234']) expect(unitsFromPct(bad)).toBeNull();
	});
});

describe('net worth follows Owner shares', () => {
	const now = on(2026, 11, 13);

	it('a $400K house held 50/50 is $200K of the Chief’s net worth', () => {
		const book = ownBook({
			orgs: ['me', 'spouse', 'household'],
			chief: 'me',
			assets: { house: 400000 },
			shares: [
				['me', 'household', 5000],
				['spouse', 'household', 5000]
			],
			holds: [['household', 'house', 10000]]
		});
		expect(chiefWorth(now, book)).toMatchObject({ value: 200000, owed: 0, net: 200000 });
		expect(netWorth(now, book)).toBe(200000);
		expect(orgWorth('household', now, book).net).toBe(400000);
		expect(orgWorth('spouse', now, book).net).toBe(200000);
		expect(trackedWorth(now, book).net).toBe(400000);
		const by = worthByOrganization(now, book);
		expect(by.map((w) => w.org)).toEqual(['household', 'me', 'spouse', null]);
		expect(by.at(-1)?.net).toBe(0);
	});

	it('nested companies multiply down, debts included, with the rest unallocated', () => {
		// The Chief holds half of an LLC and a partner a quarter; nobody
		// recorded the last quarter. The LLC holds all of an operating
		// company, which has a $100K asset and owes $20K.
		const book = ownBook({
			orgs: ['me', 'partner', 'llc', 'opco'],
			chief: 'me',
			assets: { plant: 100000 },
			shares: [
				['me', 'llc', 5000],
				['partner', 'llc', 2500],
				['llc', 'opco', 10000]
			],
			holds: [['opco', 'plant', 10000]],
			loans: { note: { borrower: 'opco', amount: 20000 } }
		});
		expect(orgWorth('opco', now, book)).toMatchObject({ value: 100000, owed: 20000, net: 80000 });
		expect(chiefWorth(now, book)).toMatchObject({ value: 50000, owed: 10000, net: 40000 });
		expect(orgWorth('partner', now, book).net).toBe(20000);
		const by = worthByOrganization(now, book);
		const unallocated = by.find((w) => w.org === null);
		expect(unallocated?.net).toBe(20000);
		expect(rootOrgs(book).sort()).toEqual(['me', 'partner']);
		// The roots and the unallocated remainder come to everything tracked.
		const roots = by.filter((w) => w.org && rootOrgs(book).includes(w.org));
		expect(roots.reduce((n, w) => n + w.net, 0) + (unallocated?.net ?? 0)).toBe(
			trackedWorth(now, book).net
		);
		// An organization link is worth its share of what it holds, net.
		const link = links(book).find((l) => l.id === 'me-llc');
		expect(link && linkValue(link, now, book)).toBe(40000);
	});

	it('leaves out unknown values and unknown shares, and counts them', () => {
		const book = ownBook({
			orgs: ['me', 'co'],
			chief: 'me',
			assets: { known: 1000, unknown: null, vague: 500 },
			shares: [['me', 'co', 10000]],
			holds: [
				['co', 'known', 10000],
				['co', 'unknown', 10000],
				['co', 'vague', null]
			]
		});
		expect(chiefWorth(now, book)).toMatchObject({
			value: 1000,
			net: 1000,
			unvalued: 1,
			unshared: 1,
			assets: 1
		});
	});

	it('a manager holds nothing, so it adds nothing and controls nothing', () => {
		const book = ownBook({
			orgs: ['me'],
			chief: 'me',
			assets: { racking: 4000 },
			holds: [['me', 'racking', null, 'Control']]
		});
		expect(chiefWorth(now, book).net).toBe(0);
		expect(controllingOrgs('racking', book)).toEqual([]);
		expect(attention('racking', book)).toEqual(['No owner — me only controls it']);
		expect(worthByOrganization(now, book).at(-1)).toMatchObject({ org: null, net: 4000 });
		const l = links(book)[0];
		expect(linkValue(l, now, book)).toBeNull();
	});

	it('a cycle of organizations owning each other is counted once and ends', () => {
		const book = ownBook({
			orgs: ['a', 'b'],
			chief: 'a',
			assets: { x: 100, y: 100 },
			shares: [
				['a', 'b', 5000],
				['b', 'a', 5000]
			],
			holds: [
				['a', 'x', 10000],
				['b', 'y', 10000]
			]
		});
		// a: its own 100, plus half of b's own 100. The way back to a stops.
		expect(orgWorth('a', now, book).net).toBe(150);
		expect(orgWorth('b', now, book).net).toBe(150);
	});
});

describe('a liability’s balance comes from its payments', () => {
	it('amortizes at the periodic rate, taking each payment as made', () => {
		const l = liability({ startAmount: 1000, rate: 12, payment: 100, months: 12 });
		// 1% a month: 1000 → 910 → 819.10 after two payments.
		expect(balanceOf(l, on(2026, 2, 1))).toEqual({ balance: 819.1, paid: 2 });
		expect(balanceOf(l, on(2025, 12, 31))).toEqual({ balance: 1000, paid: 0 });
	});
	it('without interest it is the start amount less the payments, never below zero', () => {
		const l = liability({ startAmount: 250, rate: 0, payment: 100, months: 12 });
		expect(balanceOf(l, on(2026, 2, 15)).balance).toBe(50);
		expect(balanceOf(l, on(2026, 6, 15)).balance).toBe(0);
	});
	it('the sample house note, from its terms', () => {
		const h = liabilityOf('house-note', on(2026, 11, 13));
		// June 2021 to November 2026 on the 1st: 66 payments of $2,216 at 6.25%.
		expect(h?.paid).toBe(66);
		expect(h?.balance).toBeCloseTo(333224.01, 2);
	});
	it('the cash list takes loan payments from the liabilities, once each', () => {
		const all = transactions(on(2026, 11, 13));
		const house = all.filter((t) => t.label === 'House note');
		expect(new Set(house.map((t) => t.id)).size).toBe(house.length);
		expect(house.find((t) => ymd(t.date) === '2026-11-01')?.type).toBe('Actual Expense');
		expect(house.find((t) => ymd(t.date) === '2026-12-01')?.type).toBe('Payable');
		const loan = all.filter((t) => t.label === 'Business loan');
		expect(loan.find((t) => ymd(t.date) === '2026-11-20')).toMatchObject({
			type: 'Payable',
			org: 'azbolt',
			amount: 640
		});
	});
});

describe('the sample book: the Chief’s share, not everything', () => {
	const now = on(2026, 11, 13);
	it('the Chief and June each have half the household', () => {
		const mine = chiefWorth(now);
		expect(mine.net).toBeCloseTo(orgWorth('household', now).net / 2, 6);
		expect(orgWorth('june-org', now).net).toBeCloseTo(mine.net, 6);
		expect(mine.net).toBeLessThan(trackedWorth(now).net);
		// The Carmen contract and the racking lease are reached through
		// Azbolt and have no value.
		expect(mine.unvalued).toBe(2);
	});
	it('the roots and the unallocated row add up to everything tracked', () => {
		const by = worthByOrganization(now);
		const roots = rootOrgs();
		const sum = by
			.filter((w) => w.org === null || roots.includes(w.org))
			.reduce((n, w) => n + w.net, 0);
		expect(sum).toBeCloseTo(trackedWorth(now).net, 6);
	});
	it('only Owner links lead up to an organization', () => {
		// The racking is leased: Azbolt manages it and owns none of it.
		expect(controllingOrgs('storage-racking')).toEqual([]);
		expect(attention('storage-racking')[0]).toBe('No owner — Azbolt only controls it');
		expect(controllingOrgs('family-home')).toEqual(['tn']);
	});
});

/**
 * A book where `me` holds a collection, for decision 6.
 * @param {'whole'|'parts'} mode
 * @param {{ own?: number|null, a?: number|null, b?: number|null, apart?: number }} [o]
 */
const partsBook = (mode, o = {}) => {
	const book = ownBook({
		orgs: ['me'],
		chief: 'me',
		assets: { set: o.own === undefined ? 1000 : o.own, a: o.a === undefined ? 300 : o.a, b: o.b === undefined ? 200 : o.b },
		holds: [['me', 'set', 10000]]
	});
	book.assets.set.valueMode = mode;
	book.assets.a.parent = 'set';
	book.assets.b.parent = 'set';
	// Optionally another organization holds some of part a itself.
	if (o.apart) {
		book.orgs.other = { name: 'other', controlledBy: null };
		book.assetLinks.push({
			owner: { cls: 'organization', id: 'other' },
			owned: 'a',
			role: 'Owner',
			units: o.apart,
			startValue: null,
			since: '',
			claims: 0
		});
	}
	return book;
};

describe('parents and value modes (decision 6)', () => {
	const now = on(2026, 11, 13);
	it('whole is the default, and a part points at its parent', () => {
		const book = partsBook('whole');
		delete book.assets.set.valueMode;
		expect(valueModeOf(book.assets.set)).toBe('whole');
		expect(parentOf('a', book)).toBe('set');
		expect(parentOf('set', book)).toBeNull();
		expect(partsOf('set', book).sort()).toEqual(['a', 'b']);
	});
	it('whole: the parent’s figure covers its parts, and they are not added again', () => {
		const book = partsBook('whole');
		expect(assetValue(book)).toEqual({ total: 1000, valued: 1, unvalued: 0 });
		expect(orgWorth('me', now, book).value).toBe(1000);
		expect(trackedWorth(now, book).value).toBe(1000);
	});
	it('parts: the parent is the sum of its parts, and its own figure is not counted', () => {
		const book = partsBook('parts', { own: 999 });
		expect(rollup('set', book).total).toBe(500);
		expect(assetValue(book)).toEqual({ total: 500, valued: 2, unvalued: 0 });
		expect(orgWorth('me', now, book).value).toBe(500);
		expect(attention('set', book)).toContain(
			'Has its own value as well as its parts — only the parts count'
		);
	});
	it('parts: an unvalued part is counted as missing, never as zero', () => {
		const book = partsBook('parts', { own: null, b: null });
		expect(assetValue(book)).toEqual({ total: 300, valued: 1, unvalued: 1 });
		expect(orgWorth('me', now, book).unvalued).toBe(1);
		expect(attention('set', book)).toEqual(['1 part without a value']);
	});
	it('whole: a part with no figure of its own is not flagged', () => {
		const book = partsBook('whole', { b: null });
		expect(attention('b', book)).toEqual([]);
		expect(assetValue(book).unvalued).toBe(0);
	});
	it('parts with no parts has nothing to add up', () => {
		const book = partsBook('parts', { own: null });
		book.assets.a.parent = null;
		book.assets.b.parent = null;
		expect(rollup('set', book)).toMatchObject({ total: 0, valued: 0, unvalued: 1 });
		expect(attention('set', book)).toContain('Sum of parts, but it has no parts');
	});
	it('a parent that is let go leaves the part standing on its own', () => {
		const book = partsBook('whole');
		book.assets.set.letGo = true;
		expect(parentOf('a', book)).toBeNull();
		expect(assetValue(book)).toEqual({ total: 500, valued: 2, unvalued: 0 });
	});
	it('a loop of parents ends', () => {
		const book = partsBook('parts', { own: null });
		book.assets.set.parent = 'a';
		book.assets.a.valueMode = 'parts';
		expect(() => rollup('set', book)).not.toThrow();
	});
	it('the sample Studio collection no longer counts #022 twice', () => {
		const studio = 64000;
		expect(parentOf('nfta-022')).toBe('studio-collection');
		// AME holds #014 ($48K) and the collection ($64K, #022 inside it).
		expect(orgWorth('ame', now).value).toBe(48000 + studio);
		const art = categorySummary().used.find((c) => c.id === 'art');
		expect(art?.value.total).toBe(48000 + studio);
	});
	it('whole: a part held by another organization counts for it, and comes out of the whole', () => {
		const book = partsBook('whole', { apart: 10000 });
		// The collection is $1,000 with part a ($300) inside it.
		expect(orgWorth('me', now, book).value).toBe(700);
		expect(orgWorth('other', now, book).value).toBe(300);
		expect(assetValue(book).total).toBe(1000);
		expect(controllingOrgs('a', book)).toEqual(['other']);
		expect(controllingOrgs('b', book)).toEqual(['me']);
	});
	it('a part held half apart splits, and nothing is lost or doubled', () => {
		const book = partsBook('whole', { apart: 5000 });
		expect(orgWorth('me', now, book).value).toBe(850);
		expect(orgWorth('other', now, book).value).toBe(150);
		const parts = partsBook('parts', { own: null, apart: 5000 });
		expect(orgWorth('me', now, parts).value).toBe(150 + 200);
		expect(orgWorth('other', now, parts).value).toBe(150);
		expect(assetValue(parts).total).toBe(500);
	});
	it('the roots and the unallocated row still add up with a part held apart', () => {
		const book = partsBook('whole', { apart: 2500 });
		const by = worthByOrganization(now, book);
		const sum = by
			.filter((w) => w.org === null || rootOrgs(book).includes(w.org))
			.reduce((n, w) => n + w.net, 0);
		expect(sum).toBeCloseTo(trackedWorth(now, book).net, 6);
	});
	it('a lease is its own Contract asset, held by Azbolt', () => {
		expect(assetOf('racking-lease')?.category).toBe('contract');
		expect(parentOf('racking-lease')).toBeNull();
		expect(controllingOrgs('racking-lease')).toEqual(['azbolt']);
	});
});

describe('value, owed and equity', () => {
	const now = on(2026, 11, 13);
	const book = SAMPLE_BOOK;

	it('the family home shows value before debts, what is owed, and equity after', () => {
		const fig = assetEquity('family-home', now, book);
		expect(fig.value).toBe(485000);
		expect(fig.owed).toBeGreaterThan(0);
		expect(fig.owed).toBeLessThan(360000);
		expect(fig.value).not.toBeNull();
		expect(fig.equity).toBe((fig.value ?? 0) - fig.owed);
		expect(owedOn('family-home', now, book)).toBe(fig.owed);
		expect(equityLine(fig)).toContain('Value');
		expect(equityLine(fig)).toContain('Owed');
		expect(equityLine(fig)).toContain('Equity');
	});

	it('book totals only count debts tied to an asset', () => {
		const totals = bookEquity(now, book);
		expect(totals.value.total).toBeGreaterThan(0);
		/** @type {string[]} */
		const ids = [];
		for (const l of Object.values(book.liabilities)) {
			if (l.asset) ids.push(l.asset);
		}
		const owed = [...new Set(ids)].reduce((n, id) => n + owedOn(id, now, book), 0);
		expect(totals.owed).toBe(owed);
		expect(totals.equity).toBe(totals.value.total - totals.owed);
		expect(owed).toBeGreaterThan(0);
	});
});

describe('scheduledPayment', () => {
	it('a 30-year 6.25% loan on $360,000 is about $2,216 a month', () => {
		const pay = scheduledPayment(360000, 6.25, 360, 'Monthly');
		expect(pay).toBeGreaterThan(2200);
		expect(pay).toBeLessThan(2250);
	});
	it('a zero rate splits the principal evenly', () => {
		expect(scheduledPayment(1200, 0, 12, 'Monthly')).toBe(100);
	});
	it('returns null when there is not enough to work with', () => {
		expect(scheduledPayment(0, 6, 360, 'Monthly')).toBeNull();
		expect(scheduledPayment(100, 6, 0, 'Monthly')).toBeNull();
	});
});

describe('a money account is its balance, not an unvalued asset', () => {
	it('equityLine talks about balance, not Equity —', () => {
		expect(equityLine({ value: 6840, owed: 0, equity: 6840 }, money, 'money')).toBe(
			'Balance $6,840.00'
		);
		expect(equityLine({ value: null, owed: 0, equity: null }, money, 'money')).toBe('No balance yet');
	});

	it('a money account with no balance is not counted as unvalued', () => {
		const book = {
			...SAMPLE_BOOK,
			assets: {
				...SAMPLE_BOOK.assets,
				emptybank: {
					...SAMPLE_BOOK.assets['azbolt-operating'],
					name: 'New checking',
					value: null,
					valuedDaysAgo: null
				}
			}
		};
		expect(rollup('emptybank', book).unvalued).toBe(0);
		expect(attention('emptybank', book)).not.toContain('No value recorded');
	});
});

describe('eventLine', () => {
	it('writes activity as a plain sentence', () => {
		expect(
			eventLine({ type: 'Owner recorded', name: 'Family home', detail: 'Robert · Owner', asset: 'family-home' })
		).toBe('Robert is now the owner of Family home');
		expect(
			eventLine({ type: 'Loan added', name: 'Family home', detail: 'House mortgage · $360,000 borrowed', asset: 'family-home' })
		).toBe('House mortgage added, $360,000 borrowed');
		expect(
			eventLine({ type: 'Re-valued', name: 'Family home', detail: 'Valued at $485,000', asset: 'family-home' })
		).toBe('Family home revalued at $485,000');
	});
});
