import { describe, expect, it } from 'vitest';
import { allUnlinkable, blockingUsage, describeUsage, holds, isUnlinkable, joinAnd, recordHref, rowTitle, unlinkPatches, usageFromRows, usageItems } from './remove.js';

describe('holds', () => {
	it('matches a single id and a list of ids', () => {
		expect(holds({ who: 'p1' }, 'who', 'p1')).toBe(true);
		expect(holds({ who: 'p1' }, 'who', 'p2')).toBe(false);
		expect(holds({ people: ['p1', 'p2'] }, 'people', 'p1')).toBe(true);
		expect(holds({ people: ['p2'] }, 'people', 'p1')).toBe(false);
		expect(holds({ people: null }, 'people', 'p1')).toBe(false);
	});
});

describe('rowTitle', () => {
	it('prefers a person name, then name, then a shortened jot', () => {
		expect(rowTitle('people', { first_name: 'Ada', last_name: 'Lovelace' })).toBe('Ada Lovelace');
		expect(rowTitle('tasks', { name: 'Call Mum' })).toBe('Call Mum');
		expect(rowTitle('jots', { text: '  hello  ' })).toBe('hello');
		expect(rowTitle('jots', { text: 'x'.repeat(50) })).toBe(`${'x'.repeat(37)}...`);
	});
});

describe('usageFromRows and blockingUsage', () => {
	const rows = {
		tasks: [
			{ id: 't1', name: 'Call Mum', who: 'p1', organization: 'o1', endeavor: 'e1' },
			{ id: 't2', name: 'File taxes', who: 'p2', organization: 'o1', endeavor: '' }
		],
		endeavors: [{ id: 'e1', name: 'Website', organization: 'o1' }],
		milestones: [{ id: 'm1', title: 'Launch', endeavor: 'e1' }],
		reporting: [
			{ id: 'r1', who: 'p1', reports_to: 'p2' },
			{ id: 'r2', who: 'p2', reports_to: 'p1' }
		],
		assets: [{ id: 'a2', name: 'Wing', parent: 'a1' }],
		org_links: [{ id: 'l1', from_org: 'o1', to_org: 'o2' }]
	};

	it('lists every collection that still points at the record', () => {
		const usage = usageFromRows(rows, 'o1');
		const collections = usage.map((u) => `${u.collection}:${u.field}`).sort();
		expect(collections).toEqual(['endeavors:organization', 'org_links:from_org', 'tasks:organization']);
		expect(usage.find((u) => u.collection === 'tasks')?.titles).toEqual(['Call Mum', 'File taxes']);
	});

	it('ignores pointers PocketBase will cascade with the parent', () => {
		const person = usageFromRows(rows, 'p1');
		expect(blockingUsage('people', person).map((u) => `${u.collection}:${u.field}`).sort()).toEqual([
			'reporting:reports_to',
			'tasks:who'
		]);
		const endeavor = usageFromRows(rows, 'e1');
		expect(blockingUsage('endeavors', endeavor).map((u) => `${u.collection}:${u.field}`)).toEqual([
			'tasks:endeavor'
		]);
		const org = usageFromRows(rows, 'o1');
		expect(blockingUsage('organizations', org).some((u) => u.collection === 'org_links')).toBe(false);
	});

	it('names a child asset that sits inside the one being deleted', () => {
		const usage = blockingUsage('assets', usageFromRows(rows, 'a1'));
		expect(usage).toEqual([
			{ collection: 'assets', field: 'parent', ids: ['a2'], titles: ['Wing'] }
		]);
	});
});

describe('describeUsage', () => {
	it('is empty when nothing links', () => {
		expect(describeUsage([])).toBe('');
	});
	it('names the records and says to move them first', () => {
		expect(
			describeUsage([
				{ collection: 'tasks', field: 'who', ids: ['t1'], titles: ['Call Mum'] }
			])
		).toBe('1 task (Call Mum) still links to this. Remove or move it first.');
		expect(
			describeUsage([
				{ collection: 'tasks', field: 'organization', ids: ['t1', 't2'], titles: ['Call Mum', 'File taxes'] },
				{ collection: 'endeavors', field: 'organization', ids: ['e1'], titles: ['Website'] }
			])
		).toBe(
			'2 tasks (Call Mum, File taxes) and 1 endeavor (Website) still link to this. Remove or move those first.'
		);
	});
});

describe('joinAnd', () => {
	it('joins one, two or many parts', () => {
		expect(joinAnd(['a'])).toBe('a');
		expect(joinAnd(['a', 'b'])).toBe('a and b');
		expect(joinAnd(['a', 'b', 'c'])).toBe('a, b, and c');
	});
});

describe('links and unlinking', () => {
	it('opens a record on its own page', () => {
		expect(recordHref('jots', 'j1')).toBe('/jot/j1/sphere');
		expect(recordHref('tasks', 't1')).toBe('/work/tasks/t1');
		expect(recordHref('people', 'p1')).toBe('/people/p1');
		expect(recordHref('milestones', 'm1')).toBe('');
	});
	it('lets a jot or an about-person be unlinked, but not a person organization', () => {
		expect(isUnlinkable('jots', 'people')).toBe(true);
		expect(isUnlinkable('tasks', 'who')).toBe(true);
		expect(isUnlinkable('organizations', 'person')).toBe(false);
		expect(isUnlinkable('endeavors', 'organization')).toBe(false);
	});
	it('turns usage into tappable items', () => {
		const items = usageItems([
			{ collection: 'jots', field: 'people', ids: ['j1'], titles: ["Let's test this one"] }
		]);
		expect(items).toEqual([
			{
				collection: 'jots',
				field: 'people',
				id: 'j1',
				title: "Let's test this one",
				href: '/jot/j1/sphere',
				canUnlink: true,
				why: 'This jot names them'
			}
		]);
		expect(allUnlinkable(items)).toBe(true);
		expect(
			allUnlinkable(
				usageItems([{ collection: 'organizations', field: 'person', ids: ['o1'], titles: ['Ada'] }])
			)
		).toBe(false);
	});
	it('clears a person off a jot and leaves a required link alone', () => {
		const rows = {
			jots: [{ id: 'j1', text: 'Hello', people: ['p1', 'p2'] }],
			organizations: [{ id: 'o1', name: 'Ada', person: 'p1' }]
		};
		const usage = usageFromRows(rows, 'p1');
		const { patches, leftover } = unlinkPatches('p1', usage, rows);
		expect(patches).toEqual([{ collection: 'jots', id: 'j1', patch: { people: ['p2'] } }]);
		expect(leftover.map((u) => `${u.collection}:${u.field}`)).toEqual(['organizations:person']);
	});
});
