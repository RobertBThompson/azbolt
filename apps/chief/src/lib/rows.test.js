import { describe, expect, it } from 'vitest';
import {
	bookFromRows,
	linkFromRow,
	liabilityToRow,
	orgFromRow,
	orgToRow,
	overlapsFromRows,
	ownerLinkToRow,
	pbDay,
	personFromRow,
	personToRow,
	sphereKey,
	sphereName,
	sphereLabel,
	spheresFromRows,
	taskFromRow,
	taskToRow,
	toCents,
	toPbDay,
	valuationToRow,
	isOpenJot,
	goneOn
} from './rows.js';
import { assetRow, assetSpheres, assetValue, transactions } from './assets.js';
import { taskLinks } from './tasks.js';
import {
	cashToRow,
	chiefOf,
	endeavorFromRow,
	endeavorToRow,
	jotFromRow,
	jotToRow,
	milestoneFromRow,
	milestoneToRow,
	orgToRow as orgRow,
	reportFromRow,
	reportToRow
} from './rows.js';
import { monthYear } from './seed.js';
import { ORG_TYPES, codeOf, kindOf } from './orgtypes.js';

// The `kind` values the wave 1 migration accepts.
const KINDS = ['individual', 'household', 'business', 'trust', 'nonprofit', 'other'];

describe('organization kinds ↔ the schema', () => {
	it('every Build code maps to a kind the migration accepts', () => {
		for (const code of Object.keys(ORG_TYPES)) expect(KINDS).toContain(kindOf(code));
		expect(kindOf('C')).toBe('individual');
		expect(kindOf('B')).toBe('business');
		expect(kindOf('DN')).toBe('nonprofit');
		expect(kindOf('nonsense')).toBe('other');
	});
	it('the exact code round-trips through a row', () => {
		for (const code of Object.keys(ORG_TYPES)) {
			const row = { id: 'x', ...orgToRow({ name: 'X', code }, 'u1') };
			expect(orgFromRow(row).kind).toBe(code);
		}
	});
	it('a row with only a kind reads back as the nearest code', () => {
		for (const k of KINDS) expect(Object.keys(ORG_TYPES)).toContain(codeOf({ kind: k }));
		expect(codeOf({ kind: 'household' })).toBe('CO');
		expect(codeOf({ kind: 'business', code: '' })).toBe('B');
	});
	it('sends no swatch or hue', () => {
		const row = orgToRow({ name: 'Azbolt', code: 'B', blurb: 'x' }, 'u1');
		expect(row).toEqual({ name: 'Azbolt', kind: 'business', code: 'B', blurb: 'x', owner: 'u1' });
	});
});

describe('people ↔ the schema', () => {
	it('sends spheres and cadence, never an organization or a fake email', () => {
		const row = personToRow(
			{
				first_name: 'Nan',
				email: '—',
				spheres: ['family'],
				cadence: 'Fortnightly',
				// @ts-expect-error not a person field (decision 3)
				organization: 'o1'
			},
			'u1',
			(k) => (k === 'family' ? 's-fam' : null)
		);
		expect(row.email).toBe('');
		// Spheres go out as record ids (wave 2).
		expect(row.spheres).toEqual(['s-fam']);
		expect(row.cadence).toBe('Fortnightly');
		expect(row).not.toHaveProperty('organization');
	});
	it('reads spheres defensively', () => {
		expect(personFromRow({ id: 'p', first_name: 'A', spheres: null }).spheres).toEqual([]);
		expect(personFromRow({ id: 'p', first_name: 'A', last_name: 'B', role: 'r' })).toMatchObject({
			name: 'A B',
			meta: 'r'
		});
	});
});

describe('org links: units only on an Owner (decision 5)', () => {
	it('reads units off an Owner link', () => {
		expect(linkFromRow({ id: 'l', role: 'Owner', units: 5000 }).units).toBe(5000);
	});
	it('a Manager has no share, whatever is stored', () => {
		expect(linkFromRow({ id: 'l', role: 'Manager', units: 5000 }).units).toBeNull();
	});
	it('an Owner with nothing recorded is unknown, not 0%', () => {
		expect(linkFromRow({ id: 'l', role: 'Owner', units: 0 }).units).toBeNull();
	});
});

describe('spheres are records everywhere (wave 2)', () => {
	const sp = spheresFromRows([
		{ id: 's2', name: 'Australian Rugby', sort: 2 },
		{ id: 's1', name: 'Family', sort: 1 },
		{ id: 's3', name: 'Old', sort: 3, archived: true }
	]);
	it('keys are the lower-cased name, in the Chief\'s order, archived left out', () => {
		expect(sp.list.map((s) => s.key)).toEqual(['family', 'australian rugby']);
		expect(sp.keyOf('s2')).toBe('australian rugby');
		expect(sp.idOf('Australian Rugby')).toBe('s2');
		expect(sp.keyOf('s3')).toBeNull();
		expect(sphereKey('  Family ')).toBe('family');
		expect(sphereName('australian rugby')).toBe('Australian Rugby');
	});
	it('a person reads sphere ids as keys and drops unknown ones', () => {
		expect(personFromRow({ id: 'p', first_name: 'A', spheres: ['s1', 'gone'] }, sp.keyOf).spheres).toEqual([
			'family'
		]);
	});
	it('overlaps read as key pairs; a level other than 50 or 25 is ignored', () => {
		const o = overlapsFromRows(
			[
				{ id: 'o1', sphere_a: 's1', sphere_b: 's2', overlap: 50 },
				{ id: 'o2', sphere_a: 's1', sphere_b: 's2', overlap: 10 },
				{ id: 'o3', sphere_a: 's1', sphere_b: 'gone', overlap: 25 }
			],
			sp.keyOf
		);
		expect(o).toEqual([{ id: 'o1', a: 'family', b: 'australian rugby', overlap: 50 }]);
	});
});

describe('days and cents', () => {
	it('a stored day is that calendar day, not a UTC instant', () => {
		const d = /** @type {Date} */ (pbDay('2026-01-01 00:00:00.000Z'));
		expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 0, 1]);
		expect(toPbDay(new Date(2026, 0, 1))).toBe('2026-01-01 00:00:00.000Z');
		expect(pbDay('')).toBeNull();
	});
	it('cents are whole (decision 13)', () => {
		expect(toCents(19.99)).toBe(1999);
		expect(toCents(0.105)).toBe(11);
		expect(valuationToRow('a', 48000.5, 'u', new Date(2026, 10, 13))).toMatchObject({
			asset: 'a',
			amount_cents: 4800050,
			currency: 'USD',
			as_of: '2026-11-13 00:00:00.000Z',
			owner: 'u'
		});
		expect(ownerLinkToRow('o', 'a', 12000.4, 'u').units).toBe(10000);
	});
	it('a liability defaults its due day to the start day (decision 15)', () => {
		const row = liabilityToRow(
			{ name: ' House ', type: 'Mortgage', borrower: 'o', started: new Date(2021, 5, 15), startAmount: 1000 },
			'u'
		);
		expect(row).toMatchObject({ name: 'House', due_day: 15, start_cents: 100000, lender: '', asset: '' });
	});
});

describe('the book from live rows', () => {
	const now = new Date(2026, 10, 13);
	const rows = {
		organizations: [
			{ id: 'me', name: 'Me', code: 'PER', is_chief: true, spheres: ['s1'] },
			{ id: 'other', name: 'Other', code: 'PER' }
		],
		assets: [
			{ id: 'house', name: 'House', category: 'real-estate', value_mode: 'whole', spheres: ['s1'] },
			{ id: 'flat', name: 'Granny flat', category: 'real-estate', parent: 'house' },
			{ id: 'art', name: 'Painting', category: 'art' }
		],
		valuations: [
			{ asset: 'house', amount_cents: 50000000, as_of: '2025-01-01 00:00:00.000Z' },
			{ asset: 'house', amount_cents: 100000000, as_of: '2026-11-03 00:00:00.000Z' },
			{ asset: 'flat', amount_cents: 30000000, as_of: '2026-11-03 00:00:00.000Z' }
		],
		asset_links: [
			{ from_org: 'me', to_asset: 'house', role: 'Owner', units: 10000 },
			{ from_org: 'other', to_asset: 'flat', role: 'Owner', units: 10000 }
		],
		cash_entries: [
			{ org: 'me', label: 'Plumber', type: 'Payable', amount_cents: 12000, date: '2026-10-01 00:00:00.000Z', frequency: 'Once', paid_on: '2026-11-10 00:00:00.000Z' },
			{ org: 'me', label: 'Rates', type: 'Payable', amount_cents: 5000, date: '2026-11-01 00:00:00.000Z', frequency: 'Once' },
			{ org: 'me', label: 'Gym', type: 'Actual Expense', amount_cents: 4000, date: '2026-10-05 00:00:00.000Z', frequency: 'Monthly' }
		]
	};
	const book = bookFromRows(rows, (id) => (id === 's1' ? 'family' : null), now);

	it('value is the latest valuation, in dollars; none is no value, not 0', () => {
		expect(book.assets.house.value).toBe(1000000);
		expect(book.assets.house.valuedDaysAgo).toBe(10);
		expect(book.assets.art.value).toBeNull();
		// Decision 16: the asset stores no spheres; its owner's apply.
		expect(book.assets.house).not.toHaveProperty('spheres');
		expect(assetSpheres('house', book)).toEqual(['family']);
		expect(book.orgs.me.spheres).toEqual(['family']);
		expect(book.chief).toBe('me');
		expect(book.events.filter((e) => e.asset === 'house')).toHaveLength(2);
	});
	it('a part another owner holds counts for them, not twice (decision 6)', () => {
		expect(assetRow('house', book).counted.total).toBe(700000);
		expect(assetRow('flat', book).counted.total).toBe(300000);
		expect(assetValue(book).total).toBe(1000000);
	});
	it('a paid payable is moved money on its paid day; an unpaid one is not (decision 9)', () => {
		const plumber = book.oneOff.find((o) => o.label === 'Plumber');
		const rates = book.oneOff.find((o) => o.label === 'Rates');
		expect(plumber).toMatchObject({ type: 'Actual Expense', age: 3, amount: 120 });
		expect(rates?.type).toBe('Payable');
	});
	it('a monthly line starts from its own month', () => {
		const gym = book.recurring[0];
		expect(gym).toMatchObject({ day: 5, amount: 40, inward: false });
		const seen = transactions(now, book).filter((t) => t.label === 'Gym');
		expect(seen.length).toBeGreaterThan(0);
	});
});

describe('tasks ↔ the schema', () => {
	it('who is the linked person by name, or You', () => {
		const t = taskFromRow(
			{ id: 't', name: 'Call', state: 'soon', who: 'p1', endeavor: 'e1', organization: 'o1', priority: 'high', waiting_on: ' quote ' },
			{ nameOf: () => 'Carmen Ruiz' }
		);
		expect(t).not.toHaveProperty('sphere');
		expect(t).toMatchObject({
			who: 'Carmen Ruiz',
			person: 'p1',
			endeavor: 'e1',
			org: 'o1',
			tags: ['High priority'],
			waitingOn: { what: 'quote' },
			state: 'soon'
		});
		expect(taskFromRow({ id: 't', name: 'x', state: 'bogus' }).state).toBe('now');
		expect(taskFromRow({ id: 't', name: 'x' }).who).toBe('You');
	});
	it('a change sends only what changed', () => {
		expect(taskToRow({ state: 'done' })).toEqual({ state: 'done' });
		expect(taskToRow({ person: null })).toEqual({ who: '' });
	});
	it('organization and endeavor go as a pair, and only with an organization (decision 16)', () => {
		expect(taskToRow({ org: 'o1', endeavor: 'e1' })).toEqual({ organization: 'o1', endeavor: 'e1' });
		expect(taskToRow({ org: 'o1' })).toEqual({ organization: 'o1', endeavor: '' });
		// An older task with no organization can still change its state.
		expect(taskToRow({ org: null, endeavor: '', state: 'done' })).toEqual({ state: 'done' });
	});
	it('the Who and Endeavor links are the task\'s own', () => {
		const base = { name: 'n', when: '', who: 'You', tags: [], state: /** @type {const} */ ('now'), waitingOn: null };
		expect(taskLinks({ ...base, person: 'p1', endeavor: 'website', org: 'azbolt' })).toEqual({
			who: '/people/p1',
			endeavor: '/work/endeavors/website',
			org: '/organizations/azbolt'
		});
		expect(taskLinks({ ...base, person: null, endeavor: '' })).toEqual({ who: null, endeavor: null, org: null });
	});
});

describe('wave 3: endeavors, organizations, cash', () => {
	it('an endeavor reads with its organization and a known state', () => {
		const e = endeavorFromRow({ id: 'e1', name: 'Site', organization: 'o1', state: 'weird', outcome: 'Live' }, () => 'Azbolt');
		expect(e).toMatchObject({ id: 'e1', name: 'Site', org: 'o1', state: 'now', outcome: 'Live', owner: 'Azbolt' });
		expect(endeavorToRow({ name: ' Site ', org: 'o1', state: 'later' }, 'u')).toEqual({
			name: 'Site',
			organization: 'o1',
			outcome: '',
			state: 'later',
			sphere: '',
			owner: 'u'
		});
		// Rows saved before endeavors moved to Now / Soon / Later / Done.
		expect(endeavorFromRow({ id: 'e2', name: 'A', organization: 'o1', state: 'next' }).state).toBe('soon');
		expect(endeavorFromRow({ id: 'e3', name: 'B', organization: 'o1', state: 'someday' }).state).toBe('later');
		expect(endeavorFromRow({ id: 'e4', name: 'C', organization: 'o1', state: 'done' }).state).toBe('done');
	});
	it('an organization goes out with its spheres as record ids', () => {
		const row = orgRow({ name: 'Azbolt', code: 'B', spheres: ['business', 'nope'] }, 'u', (k) => (k === 'business' ? 's9' : null));
		expect(row.spheres).toEqual(['s9']);
	});
	it("the Chief's organization: marked, else the only individual, else the only one", () => {
		expect(chiefOf([{ id: 'a', code: 'B' }, { id: 'b', code: 'C', is_chief: true }])).toBe('b');
		expect(chiefOf([{ id: 'a', code: 'B' }, { id: 'b', code: 'C' }])).toBe('b');
		expect(chiefOf([{ id: 'a', code: 'B' }])).toBe('a');
		expect(chiefOf([{ id: 'a', code: 'B' }, { id: 'b', code: 'B' }])).toBe('');
	});
	it('yearly payments read back as yearly', () => {
		const book = bookFromRows(
			{
				organizations: [{ id: 'o', name: 'O', code: 'C' }],
				liabilities: [{ id: 'l', name: 'Rates', type: 'Other', borrower: 'o', frequency: 'Yearly', started: '2026-01-15 00:00:00.000Z' }]
			},
			() => null
		);
		expect(book.liabilities.l.frequency).toBe('Yearly');
	});
	it('a moved cash line is paid when it happens; an expected one is not (decision 9)', () => {
		const day = new Date(2026, 10, 13);
		expect(cashToRow({ org: 'o', label: '', type: 'Actual Expense', amount: 12.5, date: day }, 'u')).toMatchObject({
			label: 'Actual Expense',
			amount_cents: 1250,
			frequency: 'Once',
			date: '2026-11-13 00:00:00.000Z',
			paid_on: '2026-11-13 00:00:00.000Z'
		});
		expect(cashToRow({ org: 'o', label: 'Rent', type: 'Payable', amount: 900, date: day }, 'u').paid_on).toBe('');
		expect(cashToRow({ org: 'o', label: 'Gym', type: 'Actual Expense', amount: 40, date: day, frequency: 'Monthly' }, 'u')).toMatchObject({ frequency: 'Monthly', paid_on: '' });
	});
	it('the sample\'s "June 2021" start dates read as a day', () => {
		const d = /** @type {Date} */ (monthYear('June 2021', 31));
		expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2021, 5, 30]);
		expect(monthYear('Junish', 1)).toBeNull();
	});
});

describe('wave 4: jots, milestones, reporting, cash', () => {
	const now = new Date(2026, 10, 13, 18, 0);
	it('a jot reads back in its stage; an old sphered jot with no organization is back in the queue', () => {
		const j = jotFromRow({ id: 'j', text: 'Call Mum', status: 'sphered', organization: 'o', people: ['p'], created: '2026-11-12 10:00:00.000Z' }, now);
		expect(j).toMatchObject({ id: 'j', text: 'Call Mum', stage: 'sphered', org: 'o', people: ['p'], assets: [], task: null, thrown: 'yesterday' });
		expect(jotFromRow({ id: 'k', text: 'x', status: 'sphered', organization: '' }, now).stage).toBe('thrown');
		expect(jotFromRow({ id: 'k', text: 'x', status: 'open' }, now).stage).toBe('thrown');
		expect(jotFromRow({ id: 'k', text: 'x', status: 'tasked', result_type: 'task', result_id: 't1' }, now)).toMatchObject({ stage: 'tasked', task: 't1' });
	});
	it('wave 18: a jot keeps its Sphere It sphere in jots.sphere', () => {
		const keyOf = (/** @type {string} */ id) => (id === 's1' ? 'family' : null);
		const j = jotFromRow({ id: 'k', text: 'x', status: 'sphered', organization: '', sphere: 's1' }, now, keyOf);
		expect(j).toMatchObject({ stage: 'sphered', sphere: 'family', org: null });
		// A sphere that is gone leaves the jot in the queue, not lost.
		expect(jotFromRow({ id: 'k', text: 'x', status: 'sphered', sphere: 'gone' }, now, keyOf).stage).toBe('thrown');
		expect(jotFromRow({ id: 'k', text: 'x', status: 'thrown' }, now, keyOf)).not.toHaveProperty('sphere');
		expect(jotToRow({ sphereId: 's1', stage: 'sphered' })).toEqual({ sphere: 's1', status: 'sphered' });
		expect(jotToRow({ sphereId: null })).toEqual({ sphere: '' });
	});
	it('a jot sends only what changed, and never rewrites its words unasked', () => {
		expect(jotToRow({ org: 'o', people: [], assets: ['a'], stage: 'sphered' })).toEqual({ organization: 'o', people: [], assets: ['a'], status: 'sphered' });
		expect(jotToRow({ stage: 'tasked', task: 't1' })).toEqual({ status: 'tasked', result_type: 'task', result_id: 't1' });
		expect(jotToRow({ org: null })).toEqual({ organization: '' });
	});
	it('a milestone round-trips', () => {
		expect(milestoneToRow({ endeavor: 'e', title: ' Copy ', sort: 2 }, 'u')).toEqual({ endeavor: 'e', title: 'Copy', done: false, sort: 2, due: '', owner: 'u' });
		expect(milestoneFromRow({ id: 'm', endeavor: 'e', title: 'Copy', done: true, sort: 2 })).toEqual({ id: 'm', endeavor: 'e', title: 'Copy', done: true, sort: 2, due: null });
	});
	it('a reporting link reads as a sentence; a person or words, never both', () => {
		const names = { p1: 'Carmen Ruiz', p2: 'Pamela Anderson' };
		const nameOf = (/** @type {string} */ p) => names[/** @type {keyof typeof names} */ (p)] ?? null;
		const r = reportFromRow({ id: 'r', who: 'p1', reports_to: 'p2', as: 'Operations lead', since: '2026-05-02 00:00:00.000Z' }, nameOf);
		expect(r).toMatchObject({ name: 'Carmen Ruiz', whoName: 'Carmen Ruiz', to: 'p2', toName: 'Pamela Anderson', meta: 'Operations lead · reports to Pamela', effective: 'Current · since 2 May 2026' });
		const b = reportFromRow({ id: 'r', who: 'p1', reports_to: '', reports_to_text: 'The board', as: 'CEO' }, nameOf);
		expect(b).toMatchObject({ to: null, toName: 'The board', meta: 'CEO · reports to the board', effective: 'Current' });
		expect(reportToRow({ to: 'p2', toText: 'ignored' })).toEqual({ reports_to: 'p2', reports_to_text: '' });
		expect(reportToRow({ to: null, toText: ' The board ' })).toEqual({ reports_to: '', reports_to_text: 'The board' });
		expect(reportToRow({ as: 'CEO' })).toEqual({ as: 'CEO' });
	});
	it('reporting lines run between organizations; a person through their Person Org (wave 23)', () => {
		const names = { p1: 'Carmen Ruiz', p2: 'Pamela Anderson' };
		const nameOf = (/** @type {string} */ p) => names[/** @type {keyof typeof names} */ (p)] ?? null;
		const orgs = { o1: { name: 'Carmen Ruiz (Person)', person: 'p1' }, o2: { name: 'Pamela Anderson', person: 'p2' }, board: { name: 'The Board', person: null } };
		/** @type {import('./rows.js').ReportCtx} */
		const ctx = {
			orgName: (o) => orgs[/** @type {keyof typeof orgs} */ (o)]?.name ?? null,
			personOf: (o) => orgs[/** @type {keyof typeof orgs} */ (o)]?.person ?? null,
			personOrg: (p) => Object.entries(orgs).find(([, o]) => o.person === p)?.[0] ?? null
		};
		// Before the wave: people only, read through their Person Orgs.
		expect(reportFromRow({ id: 'r', who: 'p1', reports_to: 'p2' }, nameOf, ctx)).toMatchObject({ who: 'o1', to: 'o2', whoPerson: 'p1', toPerson: 'p2', toName: 'Pamela Anderson' });
		// After: an organization with no person, named without " (Person)".
		expect(reportFromRow({ id: 'r', who: '', from_org: 'board', to_org: 'o1' }, nameOf, ctx)).toMatchObject({ who: 'board', whoName: 'The Board', to: 'o1', toName: 'Carmen Ruiz', toPerson: 'p1' });
		// Written both ways while the person fields are still required.
		expect(reportToRow({ who: 'p1', fromOrg: 'o1', toOrg: 'board', to: null, toOrgName: 'The Board' })).toEqual({ who: 'p1', from_org: 'o1', to_org: 'board', reports_to: '', reports_to_text: 'The Board' });
		expect(reportToRow({ toOrg: null, toText: 'The family' })).toEqual({ to_org: '', reports_to: '', reports_to_text: 'The family' });
	});
	it('cash repeats Monthly, Quarterly or Yearly; anything else is Once', () => {
		const day = new Date(2026, 2, 1);
		expect(cashToRow({ org: 'o', label: 'Licence', type: 'Actual Expense', amount: 50, date: day, frequency: 'Yearly' }, 'u')).toMatchObject({ frequency: 'Yearly', paid_on: '' });
		expect(cashToRow({ org: 'o', label: 'Tax', type: 'Actual Expense', amount: 50, date: day, frequency: 'Quarterly' }, 'u').frequency).toBe('Quarterly');
		expect(cashToRow({ org: 'o', label: 'X', type: 'Actual Expense', amount: 50, date: day, frequency: 'Weekly' }, 'u').frequency).toBe('Once');
	});
	it('a yearly line lands once a year, in its own month; a quarterly one every third month', () => {
		const book = bookFromRows(
			{
				organizations: [{ id: 'me', name: 'Me', code: 'PER', is_chief: true }],
				cash_entries: [
					{ org: 'me', label: 'Licence', type: 'Actual Expense', amount_cents: 5000, date: '2025-03-01 00:00:00.000Z', frequency: 'Yearly' },
					{ org: 'me', label: 'Tax', type: 'Actual Expense', amount_cents: 1000, date: '2026-01-10 00:00:00.000Z', frequency: 'Quarterly' }
				]
			},
			() => null,
			now
		);
		expect(book.recurring.map((r) => [r.label, r.every, r.frequency])).toEqual([
			['Licence', 12, 'Yearly'],
			['Tax', 3, 'Quarterly']
		]);
		const lic = transactions(now, book).filter((t) => t.label === 'Licence');
		expect(lic.map((t) => [t.date.getFullYear(), t.date.getMonth()])).toEqual([[2026, 2]]);
		expect(lic[0].frequency).toBe('Yearly');
		const tax = transactions(now, book).filter((t) => t.label === 'Tax');
		expect(tax.map((t) => t.date.getMonth()).sort((a, b) => a - b)).toEqual([0, 3, 6, 9]);
	});
});

describe('sphereLabel', () => {
	it('saves and shows every sphere name in capitals, spaces tidied', () => {
		expect(sphereLabel('sba')).toBe('SBA');
		expect(sphereLabel('Sba')).toBe('SBA');
		expect(sphereLabel('  australian   rugby ')).toBe('AUSTRALIAN RUGBY');
		expect(sphereLabel('')).toBe('');
	});
});

describe('category names', () => {
	it("one of Chief's own categories can be renamed by a row of the account's own; Money cannot (plan 7f)", () => {
		const book = bookFromRows({
			organizations: [{ id: 'chief', name: 'Chief', code: 'C', is_chief: true }],
			assets: [],
			asset_categories: [
				{ id: 'c1', slug: 'equipment', name: 'Tools and gear', retired: false },
				{ id: 'c2', slug: 'money', name: 'Cash', retired: false }
			]
		}, (/** @type {string} */ k) => k);
		expect(book.categories.find((c) => c.id === 'equipment')?.name).toBe('Tools and gear');
		expect(book.categories.find((c) => c.id === 'money')?.name).toBe('Money');
		expect(book.categories.filter((c) => c.id === 'equipment')).toHaveLength(1);
	});
});

describe('discarded throws (wave 27)', () => {
	it('reads a discarded jot as discarded, not waiting, and says when it goes', () => {
		const j = jotFromRow({ id: 'j9', text: 'Old idea', status: 'discarded', created: '2026-12-01 10:00:00.000Z', updated: '2026-12-02 10:00:00.000Z' });
		expect(j.stage).toBe('discarded');
		expect(isOpenJot(j)).toBe(false);
		expect(goneOn(j)?.toISOString().slice(0, 10)).toBe('2027-01-01');
		expect(isOpenJot(jotFromRow({ id: 'j1', text: 'x', status: 'thrown' }))).toBe(true);
	});
	it('keeps what a throw became', () => {
		const j = jotFromRow({ id: 'j2', text: 'A.a Tractor', status: 'tasked', result_type: 'asset', result_id: 'a1' });
		expect(j.result).toEqual({ type: 'asset', id: 'a1' });
		expect(j.task).toBe(null);
		expect(jotToRow({ result: null })).toEqual({ result_type: '', result_id: '' });
	});
});
