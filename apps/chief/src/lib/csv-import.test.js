import { describe, expect, it } from 'vitest';
import {
	SPECS,
	buildRows,
	detectDelimiter,
	detectSpec,
	makeLookups,
	matchColumns,
	parseBool,
	parseCsv,
	parseDate,
	parseNumber,
	runRows,
	specFromFilename,
	specOf,
	templateCsv,
	toCents,
	toCsv
} from './csv-import.js';

const spec = (/** @type {string} */ k) => /** @type {any} */ (specOf(k));
const people = [
	{ id: 'p1', first_name: 'Anna', last_name: 'Lee' },
	{ id: 'p2', first_name: 'Sam', last_name: 'Lee' }
];
const data = {
	spheres: [{ id: 's1', name: 'Family' }, { id: 's2', name: 'Business' }],
	organizations: [
		{ id: 'o1', name: 'Household Group', stake_units: 0 },
		{ id: 'o2', name: 'Child2' },
		{ id: 'o3', name: 'Azbolt' },
		{ id: 'o4', name: 'Twin' },
		{ id: 'o5', name: 'Twin' }
	],
	people,
	endeavors: [
		{ id: 'e1', name: 'Up Stairs', organization: 'o1' },
		{ id: 'e2', name: 'Launch', organization: 'o3' },
		{ id: 'e3', name: 'Launch', organization: 'o2' }
	],
	assets: [{ id: 'a1', name: 'Family piano', category: 'equipment', stake_units: 0 }],
	asset_categories: [{ id: 'c1', slug: 'instruments', name: 'Instruments' }],
	tasks: [],
	liabilities: []
};
const L = makeLookups(/** @type {any} */ (data));
const rows = (/** @type {string} */ key, /** @type {string} */ csv, opts = {}) => buildRows(spec(key), parseCsv(csv), L, opts);

describe('reading Excel CSV', () => {
	it('drops a UTF-8 byte-order mark and reads CRLF', () => {
		expect(parseCsv('\uFEFFName,Kind\r\nA,B\r\nC,D\r\n')).toEqual([['Name', 'Kind'], ['A', 'B'], ['C', 'D']]);
	});
	it('reads quoted commas, quotes and line breaks', () => {
		const t = 'Name,Notes\r\n"Smith, Anna","She said ""hi""\r\nand left"\r\nBob,\r\n';
		expect(parseCsv(t)).toEqual([['Name', 'Notes'], ['Smith, Anna', 'She said "hi"\nand left'], ['Bob', '']]);
	});
	it('skips blank rows and trims cells', () => {
		expect(parseCsv('A,B\n , \n x , y \n')).toEqual([['A', 'B'], ['x', 'y']]);
	});
	it('detects semicolon and tab separators from the header', () => {
		expect(detectDelimiter('A;B;C\n1;2;3')).toBe(';');
		expect(detectDelimiter('A\tB\n1\t2')).toBe('\t');
		expect(detectDelimiter('"A;B",C\n')).toBe(',');
		expect(parseCsv('Name;Kind\n"a;b";c')).toEqual([['Name', 'Kind'], ['a;b', 'c']]);
	});
	it('writes quoted cells back out', () => {
		expect(parseCsv(toCsv([['a,b', 'c"d', 'e\nf']]))).toEqual([['a,b', 'c"d', 'e\nf']]);
	});
	it('reads money, numbers and yes/no the way Excel shows them', () => {
		expect(parseNumber('$1,234.50')).toBe(1234.5);
		expect(parseNumber('(500)')).toBe(-500);
		expect(parseNumber('-3')).toBe(-3);
		expect(parseNumber('12%')).toBe(12);
		expect(parseNumber('')).toBeNull();
		expect(parseNumber('abc')).toBeNaN();
		expect(parseNumber('1,23')).toBeNaN();
		expect(toCents(1234.5)).toBe(123450);
		expect(toCents(1.005)).toBe(101);
		expect(toCents(-0.1)).toBe(-10);
		expect(parseBool('Yes')).toBe(true);
		expect(parseBool('n')).toBe(false);
		expect(parseBool('')).toBeNull();
		expect(parseBool('maybe')).toBeUndefined();
	});
	it('reads Excel date formats', () => {
		const d = (/** @type {any} */ x) => x && [x.getFullYear(), x.getMonth() + 1, x.getDate()];
		expect(d(parseDate('2026-12-02'))).toEqual([2026, 12, 2]);
		expect(d(parseDate('12/2/2026'))).toEqual([2026, 12, 2]);
		expect(d(parseDate('12/02/26'))).toEqual([2026, 12, 2]);
		expect(d(parseDate('25/12/2026'))).toEqual([2026, 12, 25]);
		expect(d(parseDate('2-Dec-2026'))).toEqual([2026, 12, 2]);
		expect(d(parseDate('Dec 2, 2026'))).toEqual([2026, 12, 2]);
		expect(d(parseDate('46358'))).toEqual([2026, 12, 2]);
		expect(d(parseDate('today', new Date(2026, 0, 5)))).toEqual([2026, 1, 5]);
		expect(parseDate('')).toBeNull();
		expect(parseDate('2026-02-30')).toBeUndefined();
		expect(parseDate('soon')).toBeUndefined();
	});
});

describe('templates and columns', () => {
	it('has a section for every collection a person types into', () => {
		expect(SPECS.map((s) => s.collection)).toEqual([
			'spheres', 'sphere_overlaps', 'people', 'organizations', 'asset_categories', 'assets', 'endeavors', 'milestones',
			'tasks', 'org_links', 'asset_links', 'valuations', 'liabilities', 'cash_entries', 'claims', 'reporting', 'plans', 'rules', 'jot_rules'
		]);
	});
	it('a template reads back: headers, an ignored help row, then the example', () => {
		for (const s of SPECS) {
			const t = parseCsv(templateCsv(s, { help: true, example: true }));
			expect(t[0]).toEqual(s.cols.map((c) => c.header));
			expect(t[1][0].startsWith('# ')).toBe(true);
			expect(t.length).toBe(3);
			const r = buildRows(s, t, makeLookups({}));
			expect(r.fatal).toBe('');
			expect(r.rows.length).toBe(1);
		}
	});
	it('matches headers by friendly or field name, ignoring case and punctuation', () => {
		const m = matchColumns(spec('people'), ['FIRST NAME', 'last_name', 'Phone #', 'Bogus']);
		expect(m.cols.map((c) => c?.header ?? null)).toEqual(['First name', 'Last name', 'Phone', null]);
		expect(m.unknown).toEqual(['Bogus']);
		expect(matchColumns(spec('people'), ['Last name']).missing).toEqual(['First name']);
	});
	it('says when a required column is missing', () => {
		const r = rows('people', 'Last name\nLee');
		expect(r.fatal).toMatch(/Missing column: First name/);
	});
	it('finds the section from the headers, or the file name', () => {
		expect(detectSpec(['Name', 'Parent sphere', 'Color'])?.key).toBe('spheres');
		expect(detectSpec(['Owner or controller', 'Owned or controlled', 'Role'])?.key).toBe('org_links');
		expect(detectSpec(['Organization', 'Asset', 'Role', 'Share'])?.key).toBe('asset_links');
		expect(detectSpec(['Nothing', 'Here'])).toBeNull();
		expect(specFromFilename('chief-tasks.csv')?.key).toBe('tasks');
		expect(specFromFilename('Org links (2).csv')?.key).toBe('org_links');
		expect(specFromFilename('stuff.csv')).toBeNull();
	});
});

describe('relations by name', () => {
	it('resolves names to ids, many at once, ignoring case and spacing', () => {
		const r = rows('organizations', 'Name,Type,Spheres,Person\nNew Co,business,family ; Business,\nSelf,Individual,,anna  lee');
		expect(r.rows.map((x) => x.errors)).toEqual([[], []]);
		expect(r.rows[0].payload).toMatchObject({ name: 'New Co', code: 'B', kind: 'business', spheres: ['s1', 's2'] });
		expect(r.rows[1].payload).toMatchObject({ code: 'C', kind: 'individual', person: 'p1' });
	});
	it('flags a missing name and an ambiguous one, and lists the choices for a type', () => {
		const r = rows('organizations', 'Name,Type,Spheres\nA,Space Station,\nB,,Nowhere\nC,business,Family');
		expect(r.rows[0].errors[0]).toMatch(/Type: “Space Station” is not one of: Individual, Business/);
		expect(r.rows[1].errors[0]).toBe('Spheres: No sphere named “Nowhere”.');
		expect(r.rows[2].status).toBe('ok');
		const t = rows('tasks', 'Name,Organization\nX,Twin');
		expect(t.rows[0].errors[0]).toMatch(/2 organizations are named “Twin”/);
	});
	it('uses the organization to tell two endeavors of one name apart', () => {
		const r = rows('tasks', 'Name,Organization,Endeavor\nA,Azbolt,Launch\nB,Child2,Launch\nC,,Launch');
		expect(r.rows[0].payload).toMatchObject({ endeavor: 'e2', organization: 'o3' });
		expect(r.rows[1].payload).toMatchObject({ endeavor: 'e3', organization: 'o2' });
		expect(r.rows[2].errors[0]).toMatch(/2 endeavors are named “Launch”; write it as “Name · Organization”/);
		const d = rows('tasks', 'Name,Endeavor\nD,Launch · Azbolt');
		expect(d.rows[0].payload).toMatchObject({ endeavor: 'e2', organization: 'o3' });
	});
	it('a task takes its organization from its endeavor, and refuses a mismatch or none', () => {
		const r = rows('tasks', 'Name,Endeavor\nA,Up Stairs');
		expect(r.rows[0].payload).toMatchObject({ organization: 'o1', endeavor: 'e1', state: 'now' });
		expect(rows('tasks', 'Name,Organization,Endeavor\nA,Azbolt,Up Stairs').rows[0].errors[0]).toMatch(/belongs to Household Group, not Azbolt/);
		expect(rows('tasks', 'Name\nA').rows[0].errors[0]).toBe('Give an organization or an endeavor.');
	});
	it('reads task money, effect, repeat and a miss as a loss', () => {
		const r = rows('tasks', 'Name,Organization,Asset,Expected effect,Repeat,If missed,Due date,Stage\nA,Azbolt,Family piano,+1,weekly,2,12/2/2026,Soon');
		expect(r.rows[0].errors).toEqual([]);
		expect(r.rows[0].payload).toMatchObject({ effect_cents: 100, repeat: 'weekly', miss_cents: -200, state: 'soon', due: '2026-12-02 00:00:00.000Z' });
		expect(rows('tasks', 'Name,Organization,Expected effect\nA,Azbolt,1').rows[0].errors[0]).toMatch(/needs an Asset/);
	});
	it('money is dollars in the sheet and cents in the record', () => {
		const r = rows('valuations', 'Asset,Value,As of,Reason\nFamily piano,"$1,200.50",2026-12-01,Appraised\nFamily piano,5,,');
		expect(r.rows[0].payload).toMatchObject({ asset: 'a1', amount_cents: 120050, as_of: '2026-12-01 00:00:00.000Z', currency: 'USD', reason: 'Appraised' });
		expect(r.rows[1].payload.as_of).toMatch(/^\d{4}-\d{2}-\d{2} 00:00:00\.000Z$/);
	});
	it('reports a bad date, number, email and yes/no per row', () => {
		const p = rows('people', 'First name,Email,Archived\nA,not-an-email,maybe\nB,b@x.com,Yes');
		expect(p.rows[0].errors).toHaveLength(2);
		expect(p.rows[1].payload).toMatchObject({ email: 'b@x.com', archived: true });
		expect(rows('valuations', 'Asset,Value,As of\nFamily piano,lots,31/31/2026').rows[0].errors).toHaveLength(2);
	});
});

describe('already there, and in this file', () => {
	it('skips what exists and repeats unless told not to', () => {
		const r = rows('spheres', 'Name\nFamily\nnew\nNEW\nOther');
		expect(r.rows.map((x) => [x.status, x.reason])).toEqual([['duplicate', 'Already there.'], ['ok', ''], ['duplicate', 'Repeated in this file.'], ['ok', '']]);
		const again = rows('spheres', 'Name\nFamily\nFamily', { skipExisting: false });
		expect(again.rows.map((x) => x.status)).toEqual(['ok', 'ok']);
	});
	it('a built-in category is not made again', () => {
		const r = rows('asset_categories', 'Name\nEquipment\nInstruments\nBrand new');
		expect(r.rows.map((x) => x.status)).toEqual(['duplicate', 'duplicate', 'ok']);
		expect(r.rows[2].payload).toMatchObject({ slug: 'brand-new', name: 'Brand new' });
	});
	it('twin links and overlaps in either order count as one', () => {
		const o = rows('sphere_overlaps', 'Sphere A,Sphere B,Overlap\nFamily,Business,50%\nBusiness,Family,25');
		expect(o.rows.map((x) => x.status)).toEqual(['ok', 'duplicate']);
		expect(rows('sphere_overlaps', 'Sphere A,Sphere B,Overlap\nFamily,Family,50').rows[0].errors[0]).toMatch(/cannot overlap itself/);
	});
});

describe('assets, shares, parents and plans', () => {
	it('an asset takes a built-in, custom or new category and can start its value log', () => {
		const r = rows('assets', 'Name,Category,Value,Value date,Unit\nTrombone,Instruments,300,2026-11-01,\nSofa,Equipment,,,\nWidget,Gadgets,2,,Tokens\nCash,Money,1,,usd');
		expect(r.rows.map((x) => x.payload.category)).toEqual(['instruments', 'equipment', 'gadgets', 'money']);
		expect(r.rows[0].post.valuation).toEqual({ amount_cents: 30000, as_of: '2026-11-01 00:00:00.000Z', reason: 'Starting value' });
		expect(r.rows[1].post.valuation).toBeUndefined();
		expect(r.rows[2].post.newCategory).toEqual({ slug: 'gadgets', name: 'Gadgets' });
		expect(r.rows[2].payload.unit).toBe('tokens');
		expect(r.rows[3].payload.unit).toBe('');
		expect(r.rows[2].warnings[0]).toMatch(/is new/);
	});
	it('a share of 1/6 divides the thing into six once; later rows fit', () => {
		const r = rows('org_links', 'Owner or controller,Owned or controlled,Role,Share\nChild2,Household Group,Owner,1/6\nAnna Lee,Household Group,Owner,2/6\nAzbolt,Household Group,Owner,25%');
		expect(r.rows[0].errors).toEqual([]);
		expect(r.rows[0].post.setTotal).toEqual({ collection: 'organizations', id: 'o1', units: 6 });
		expect(r.rows[0].payload).toMatchObject({ from_org: 'o2', to_org: 'o1', role: 'Owner', units: 1 });
		expect(r.rows[1].errors[0]).toMatch(/No organization named “Anna Lee”/);
		expect(r.rows[2].errors).toEqual([]);
		expect(r.rows[2].warnings[0]).toBe('Rounded to 2 of 6.');
	});
	it('a percentage is out of 100 until the thing is divided; control and other roles hold no share', () => {
		const r = rows('asset_links', 'Organization,Asset,Role,Share\nAzbolt,Family piano,Owner,40%\nChild2,Family piano,Manager,50%\nHousehold Group,Family piano,Control,');
		expect(r.rows[0].payload).toMatchObject({ units: 4000, role: 'Owner', to_asset: 'a1' });
		expect(r.rows[1].payload).toMatchObject({ units: 0, role: 'Control' });
		expect(r.rows[1].warnings[0]).toMatch(/only used for an Owner/);
		expect(r.rows[2].status).toBe('ok');
		expect(rows('asset_links', 'Organization,Asset,Role,Share\nAzbolt,Family piano,Owner,9/6').rows[0].errors[0]).toMatch(/not a share of a whole/);
	});
	it('a parent named in the same file is linked later; an unknown one is an error', () => {
		const r = rows('spheres', 'Name,Parent sphere\nKid1,Kids\nKids,Family\nLost,Nowhere\nLoop,Loop');
		expect(r.rows[0].post.self).toEqual({ field: 'parent', name: 'Kids' });
		expect(r.rows[1].payload.parent).toBe('s1');
		expect(r.rows[2].errors[0]).toMatch(/No sphere named “Nowhere”/);
		expect(r.rows[3].errors[0]).toMatch(/own parent/);
	});
	it('reads plan paragraphs, one per line, with optional sections', () => {
		const r = rows('plans', 'Title,Purpose,Sphere,Paragraphs\nPlan,Why,Family,"Summary: A short one\nWhat it does: Helps\nJust a line"');
		expect(r.rows[0].payload.paragraphs).toEqual([
			{ id: 'p1', section: 'summary', text: 'A short one', pushed: null },
			{ id: 'p2', section: 'does', text: 'Helps', pushed: null },
			{ id: 'p3', section: '', text: 'Just a line', pushed: null }
		]);
		expect(r.rows[0].payload.sphere).toBe('s1');
	});
	it('rules read Do and Don’t in a few spellings', () => {
		const r = rows('rules', 'Title,Kind\nA,Do\nB,Don’t\nC,"don\'t"\nD,never');
		expect(r.rows.map((x) => x.payload.kind)).toEqual(['do', 'dont', 'dont', 'dont']);
	});
});

describe('doing the import', () => {
	/** @param {string[]} [bad] */
	function fake(bad = []) {
		/** @type {any[]} */
		const calls = [];
		let n = 0;
		return {
			calls,
			io: {
				owner: 'me',
				lookups: L,
				create: async (/** @type {string} */ c, /** @type {any} */ d) => {
					if (bad.includes(d.name)) throw { response: { data: { name: { code: 'validation_x', message: 'Nope.' } } } };
					calls.push(['create', c, d]);
					return { id: `n${++n}` };
				},
				update: async (/** @type {string} */ c, /** @type {string} */ id, /** @type {any} */ d) => void calls.push(['update', c, id, d])
			}
		};
	}
	it('creates ready rows as the owner, skips the rest, and reports failures', async () => {
		const r = rows('spheres', 'Name\nFamily\nA\nB\nA');
		const f = fake(['B']);
		const out = await runRows(spec('spheres'), r.rows, f.io);
		expect(f.calls).toEqual([['create', 'spheres', { name: 'A', owner: 'me' }]]);
		expect(out.created).toEqual([{ line: 3, id: 'n1' }]);
		expect(out.skipped.map((s) => s.reason)).toEqual(['Already there.', 'Repeated in this file.']);
		expect(out.failed).toEqual([{ line: 4, message: 'name: Nope.' }]);
	});
	it('does not send rows with errors', async () => {
		const r = rows('people', 'First name,Email\nA,bad\nB,');
		const f = fake();
		const out = await runRows(spec('people'), r.rows, f.io);
		expect(f.calls.map((c) => c[2].first_name)).toEqual(['B']);
		expect(out.skipped[0].reason).toMatch(/not an email/);
	});
	it('links a parent from the same file after the rows exist', async () => {
		const r = rows('spheres', 'Name,Parent sphere\nKid1,Kids\nKids,Family');
		const f = fake();
		const out = await runRows(spec('spheres'), r.rows, f.io);
		expect(f.calls).toEqual([
			['create', 'spheres', { name: 'Kid1', owner: 'me' }],
			['create', 'spheres', { name: 'Kids', parent: 's1', owner: 'me' }],
			['update', 'spheres', 'n1', { parent: 'n2' }]
		]);
		expect(out.notes).toEqual([]);
	});
	it('adds a new category once, starts the value log, and divides a thing before its first share', async () => {
		const a = rows('assets', 'Name,Category,Value\nW1,Gadgets,5\nW2,Gadgets,');
		const fa = fake();
		await runRows(spec('assets'), a.rows, fa.io);
		expect(fa.calls.map((c) => [c[0], c[1]])).toEqual([
			['create', 'asset_categories'], ['create', 'assets'], ['create', 'valuations'], ['create', 'assets']
		]);
		expect(fa.calls[2][2]).toMatchObject({ asset: 'n2', amount_cents: 500, reason: 'Starting value', currency: 'USD', owner: 'me' });
		const l = rows('org_links', 'Owner or controller,Owned or controlled,Role,Share\nChild2,Household Group,Owner,1/6\nAzbolt,Household Group,Owner,1/6');
		const fl = fake();
		await runRows(spec('org_links'), l.rows, fl.io);
		expect(fl.calls.map((c) => [c[0], c[1]])).toEqual([['update', 'organizations'], ['create', 'org_links'], ['create', 'org_links']]);
		expect(fl.calls[0][3]).toEqual({ stake_units: 6 });
	});
});
