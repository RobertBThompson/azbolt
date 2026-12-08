import { describe, expect, it } from 'vitest';
import { findByName, intentOf, parseKey, linkOptions, missingFor, readThrow, runsByItself } from './key.js';

describe('KEY', () => {
	it('a plain thought is a thought', () => {
		const p = parseKey('Need to call supplier about e.g. the U.S. order');
		expect(p.isKey).toBe(false);
		expect(p.plain).toBe('Need to call supplier about e.g. the U.S. order');
	});

	it('a new asset with a value, owned by an organization', () => {
		const p = parseKey('A.a Lawn mower 300 T..o Thompson LLC');
		expect(p.parts).toEqual([
			{ role: 'A', create: true, type: 'a', name: 'Lawn mower', value: 300 },
			{ role: 'T', create: false, type: 'o', name: 'Thompson LLC', value: null }
		]);
		const i = intentOf(p);
		expect(i.make?.name).toBe('Lawn mower');
		expect(i.links.map((l) => l.type)).toEqual(['o']);
	});

	it('reads the longest code first, and keeps spaces in names', () => {
		const p = parseKey('A.a Widget T..ac Garden tools  and more');
		expect(p.parts[1]).toEqual({ role: 'T', create: false, type: 'ac', name: 'Garden tools  and more', value: null });
	});

	it('a task with a person and an asset', () => {
		const i = intentOf(parseKey('A.t Call about the roof T..p Carmen Ruiz T..a Family home'));
		expect(i.make).toMatchObject({ type: 't', name: 'Call about the roof' });
		expect(i.links.map((l) => [l.type, l.name])).toEqual([
			['p', 'Carmen Ruiz'],
			['a', 'Family home']
		]);
	});

	it('quotes keep command-like words as words', () => {
		const p = parseKey('A.t Read "A.a manual" today');
		expect(p.parts).toHaveLength(1);
		expect(p.parts[0].name).toBe('Read "A.a manual" today');
	});

	it('a reference alone makes nothing, and words before the first token are kept', () => {
		const p = parseKey('remember A..a Truck');
		expect(p.plain).toBe('remember');
		expect(intentOf(p).make).toBeNull();
		expect(p.parts[0]).toMatchObject({ create: false, type: 'a', name: 'Truck' });
	});

	it('$ and commas in a value', () => {
		expect(parseKey('A.a Truck $14,000').parts[0]).toMatchObject({ name: 'Truck', value: 14000 });
		expect(parseKey('A.t Pay 300').parts[0]).toMatchObject({ name: 'Pay 300', value: null });
	});

	it('finds by name only when there is exactly one', () => {
		const orgs = { a: { name: 'Thompson LLC' }, b: { name: 'Acme' }, c: { name: 'acme ' } };
		expect(findByName('thompson  llc', orgs)).toEqual({ id: 'a', matches: ['a'] });
		expect(findByName('Acme', orgs).id).toBeNull();
		expect(findByName('Acme', orgs).matches).toHaveLength(2);
		expect(findByName('Nobody', orgs).id).toBeNull();
	});
});

describe('reading a throw for Update it', () => {
	const recs = {
		orgs: { o1: { name: 'Thompson LLC' }, o2: { name: 'Twin' }, o3: { name: 'Twin' } },
		assets: { a1: { name: 'Family home' } },
		people: { p1: { name: 'Carmen Ruiz' } },
		categories: { equipment: { name: 'Equipment' } },
		groups: { g1: { name: 'Baseball cards' } },
		tasks: { t1: { name: 'Call the roofer' } }
	};

	it('an asset with its holder and category is ready', () => {
		const { draft } = readThrow('A.a Lawn mower 300 T..o Thompson LLC T..ac Equipment', recs);
		expect(draft).toMatchObject({ kind: 'a', name: 'Lawn mower', value: 300, org: 'o1', category: 'equipment' });
		expect(missingFor(draft)).toBe('');
	});

	it('a same-name match is never guessed', () => {
		const { draft, notes } = readThrow('A.t Pay rent T..o Twin', recs);
		expect(draft.org).toBe('');
		expect(notes.join(' ')).toMatch(/More than one organization/);
	});

	it('T. makes a second record to go with the first', () => {
		const { draft } = readThrow('A.a Tractor T.o New Farm LLC T.ac Farm gear', recs);
		expect(draft).toMatchObject({ kind: 'a', newOrg: 'New Farm LLC', newCategory: 'Farm gear', org: '' });
		expect(missingFor(draft)).toBe('');
	});

	it('two references are a link; the relation is picked or said', () => {
		const a = readThrow('A..a Family home T..o Thompson LLC', recs).draft;
		expect(a).toMatchObject({ kind: 'link', relations: ['owner', 'control'], relation: '' });
		expect(missingFor(a)).toBe('Pick the link');
		const b = readThrow('A..a Family home T..o Thompson LLC R.control', recs).draft;
		expect(b.relation).toBe('control');
		const c = readThrow('A..t Call the roofer T..a Family home', recs).draft;
		expect(c).toMatchObject({ kind: 'link', relation: 'on' });
		expect(missingFor(c)).toBe('');
	});

	it('only a lone new task, person or organization runs by itself', () => {
		expect(runsByItself('A.t Call the bank')).toBe(true);
		expect(runsByItself('A.o Thompson Farms LLC')).toBe(true);
		expect(runsByItself('A.a Lawn mower 300')).toBe(false);
		expect(runsByItself('A.t Call the bank T..o Thompson LLC')).toBe(false);
		expect(runsByItself('A.t Call R.owner')).toBe(false);
		expect(runsByItself('Call the bank')).toBe(false);
		expect(linkOptions('p', 'a')).toEqual([]);
	});
});
