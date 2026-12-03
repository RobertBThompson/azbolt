import { describe, expect, it } from 'vitest';
import { ASSET_CATEGORIES } from './assets.js';
import {
	calendarItems,
	nextBalanceDue,
	parseLooseDate,
	parseTaskDate,
	scheduleDates,
	startOfWeek,
	viewRange
} from './calendar.js';

const NOW = new Date(2026, 10, 16); // 16 November 2026, a Monday

/** @param {string} org @param {number} amount @param {Partial<any>} over */
const pay = (org, amount, over = {}) => ({
	label: over.label ?? 'Item',
	org,
	inward: false,
	amount,
	day: 15,
	frequency: 'Monthly',
	from: new Date(2026, 0, 15),
	fromAccount: 'bank',
	...over
});

const book = {
	orgs: { tn: { name: 'Household', spheres: ['family'] }, azbolt: { name: 'Azbolt', spheres: ['business'] } },
	categories: ASSET_CATEGORIES,
	assets: {
		bank: {
			name: 'Capital One 5246',
			category: 'money',
			blurb: '',
			value: 4200,
			valuedDaysAgo: 3,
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
			reviewCadence: 'weekly'
		}
	},
	orgLinks: {},
	assetLinks: [{ owner: { cls: 'organization', id: 'tn' }, owned: 'bank', role: 'Owner', units: 10000, startValue: null, since: '', claims: 0 }],
	orgShares: [],
	chief: 'tn',
	liabilities: {
		'car-loan': { name: 'Car loan', type: 'Loan Note', lender: null, asset: 'bank', borrower: 'tn', startAmount: 18500, rate: 5.9, payment: 425, frequency: 'Monthly', months: 48, started: 'March 2024', dueDay: 15, notes: '' },
		'house-note': { name: 'House note', type: 'Loan Note', lender: null, asset: null, borrower: 'tn', startAmount: 320000, rate: 3.1, payment: 2216, frequency: 'Monthly', months: 360, started: 'June 2021', dueDay: 1, notes: '' }
	},
	recurring: [
		pay('tn', 425, { label: 'Car payment', paymentKind: 'loan', liability: 'car-loan', asset: 'family-car' }),
		pay('tn', 4200, { label: 'Paycheck', paymentKind: 'income', inward: true, type: 'Cash In', toAccount: 'bank', day: 1, fromAccount: '' })
	],
	oneOff: [],
	events: []
};

describe('calendar dates', () => {
	it('reads Today, ISO days and a Due line, and skips "No date yet"', () => {
		expect(parseLooseDate('Today · 3:30–3:50 PM', NOW)).toEqual(new Date(2026, 10, 16));
		expect(parseLooseDate('2026-11-20', NOW)).toEqual(new Date(2026, 10, 20));
		expect(parseLooseDate('Due Mon Nov 16 2026', NOW)).toEqual(new Date(2026, 10, 16));
		expect(parseLooseDate('No date yet', NOW)).toBeNull();
		expect(parseTaskDate({ due: new Date(2026, 10, 18), when: 'Today' }, NOW)).toEqual(new Date(2026, 10, 18));
	});

	it('lands a monthly payment on its day, clamped in a short month (decision 15)', () => {
		const days = scheduleDates({ day: 31, frequency: 'Monthly', from: new Date(2026, 0, 31) }, new Date(2026, 1, 1), new Date(2026, 3, 30));
		expect(days.map((d) => d.toISOString().slice(0, 10))).toEqual(['2026-02-28', '2026-03-31', '2026-04-30']);
	});

	it('puts an already-due balance review on today, and a weekly one on the day it becomes due', () => {
		expect(nextBalanceDue({ value: 10, valuedDaysAgo: 3, reviewCadence: 'weekly' }, NOW)).toEqual(new Date(2026, 10, 20));
		expect(nextBalanceDue({ value: 10, valuedDaysAgo: 7, reviewCadence: 'weekly' }, NOW)).toEqual(new Date(2026, 10, 16));
		expect(nextBalanceDue({ value: null, reviewCadence: 'weekly' }, NOW)).toEqual(new Date(2026, 10, 16));
		expect(nextBalanceDue({ value: 10, valuedDaysAgo: 2 }, NOW)).toBeNull();
	});
});

describe('calendar items from real records', () => {
	const work = {
		tasks: {
			carmen: { name: 'Talk to Carmen', when: 'Today · 3:30–3:50 PM', who: 'Carmen', org: 'azbolt', state: 'now' },
			later: { name: 'Someday', when: 'No date yet', who: 'You', org: 'tn', state: 'soon' },
			done: { name: 'Finished', when: 'Today', who: 'You', org: 'tn', state: 'done' }
		},
		endeavors: { reno: { name: 'Renovate', org: 'tn' } },
		milestones: {
			bids: { endeavor: 'reno', title: 'Bids due', done: false, sort: 1, due: '2026-11-16' },
			skip: { endeavor: 'reno', title: 'No date', done: false, sort: 2 }
		}
	};

	it('lists tasks, dated milestones, tied payments and uncovered liabilities in the month', () => {
		const { from, to } = viewRange('month', NOW);
		const items = calendarItems({ book, work, from, to, now: NOW });
		const titles = items.map((i) => i.title);
		expect(titles).toContain('Talk to Carmen');
		expect(titles).toContain('Bids due');
		expect(titles.some((t) => t.startsWith('Car payment'))).toBe(true);
		expect(titles.some((t) => t.startsWith('Paycheck'))).toBe(true);
		expect(titles.some((t) => t.startsWith('House note'))).toBe(true);
		// The car loan is already a cash payment, so it is not listed again.
		expect(titles.some((t) => t.startsWith('Car loan'))).toBe(false);
		expect(titles).not.toContain('Someday');
		expect(titles).not.toContain('Finished');
		expect(titles).not.toContain('No date');
		expect(items.find((i) => i.title === 'Talk to Carmen')?.href).toBe('/work/tasks/carmen');
		expect(items.find((i) => i.title === 'Bids due')?.href).toBe('/work/endeavors/reno');
	});

	it('shows a weekly account review on the day it is due', () => {
		const items = calendarItems({
			book,
			work: { tasks: {}, endeavors: {}, milestones: {} },
			from: new Date(2026, 10, 20),
			to: new Date(2026, 10, 20),
			now: NOW
		});
		expect(items.some((i) => i.kind === 'balance' && i.title === 'Update Capital One 5246')).toBe(true);
	});

	it('starts a week on Sunday', () => {
		const start = startOfWeek(NOW);
		expect(start.getDay()).toBe(0);
		expect(start).toEqual(new Date(2026, 10, 15));
	});
});

describe('wave 16: re-score reminder', () => {
	const asset = (/** @type {any} */ over) => ({
		name: 'Goodwill', category: 'equipment', unit: 'tokens', value: 6, valuedDaysAgo: 3, reviewCadence: 'weekly', stage: 'now', ...over
	});
	const items = (/** @type {any} */ a) =>
		calendarItems({ book: { ...book, assets: { gw: a } }, work: {}, from: NOW, to: new Date(2026, 11, 31), now: NOW }).filter((i) => i.kind === 'rescore');

	it('a token asset with a cadence gets a re-score item when it is due', () => {
		const [i] = items(asset({}));
		expect(i.title).toBe('Re-score Goodwill');
		expect(i.date).toEqual(new Date(2026, 10, 20));
		expect(i.href).toBe('/records/assets/gw/valuation');
		expect(i.meta).toBe('Scored 3 days ago');
	});
	it('is left out with no cadence, for a money-unit asset, or a money account', () => {
		expect(items(asset({ reviewCadence: '' }))).toEqual([]);
		expect(items(asset({ unit: 'usd' }))).toEqual([]);
		expect(items(asset({ category: 'money' }))).toEqual([]);
	});
});
