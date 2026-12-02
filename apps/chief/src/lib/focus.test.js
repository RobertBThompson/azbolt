/**
 * A sphere is your sight; branches roll up into the sphere they sit in.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canSitInside, focusTotal, lineage, strength, throughFocus, within } from './focus.js';

/* Robert's example: Spouse and Family, and Kid1–Kid4 inside Family;
   Kid2 has a branch of her own, to show depth. */
const tree = { kid1: 'family', kid2: 'family', kid3: 'family', kid4: 'family', piano: 'kid2' };

test('a sphere takes in its branches, all the way down', () => {
	assert.deepEqual([...within('family', tree)].sort(), [
		'family',
		'kid1',
		'kid2',
		'kid3',
		'kid4',
		'piano'
	]);
	assert.deepEqual([...within('kid2', tree)].sort(), ['kid2', 'piano']);
	assert.deepEqual([...within('spouse', tree)], ['spouse']);
});

test('a loop, which is refused when saving, still ends', () => {
	assert.deepEqual([...within('a', { a: 'b', b: 'a' })].sort(), ['a', 'b']);
	assert.deepEqual(lineage('a', { a: 'b', b: 'a' }), ['b']);
});

test('lineage reads upward, nearest first', () => {
	assert.deepEqual(lineage('piano', tree), ['kid2', 'family']);
	assert.deepEqual(lineage('family', tree), []);
});

test('a sphere cannot sit inside itself or its own branches', () => {
	const all = ['family', 'spouse', 'kid1', 'kid2', 'kid3', 'kid4', 'piano'];
	assert.deepEqual(canSitInside('kid2', all, tree), ['family', 'spouse', 'kid1', 'kid3', 'kid4']);
	assert.deepEqual(canSitInside('family', all, tree), ['spouse']);
});

test('under All spheres everything is in view, the unsphered included', () => {
	assert.equal(strength([], 'all', tree), 100);
	assert.equal(strength(['hobby'], 'all', tree), 100);
});

test('through a focus: in it or a branch is in view, the rest is out', () => {
	assert.equal(strength(['family'], 'family', tree), 100);
	assert.equal(strength(['kid2'], 'family', tree), 100, 'a branch rolls up');
	assert.equal(strength(['family'], 'kid2', tree), 0, 'but not down');
	assert.equal(strength(['spouse'], 'family', tree), 0);
	assert.equal(strength([], 'family', tree), 0, 'in no sphere: All spheres only');
});

test('overlap happens on its own: one organization in two spheres shows in both', () => {
	const household = { n: 'Household Group', s: ['family', 'spouse'] };
	assert.equal(throughFocus([household], (i) => i.s, 'family', tree).length, 1);
	assert.equal(throughFocus([household], (i) => i.s, 'spouse', tree).length, 1);
});

test('a list keeps its order and leaves out what is out of view', () => {
	const items = [
		{ n: 'kid', s: ['kid2'] },
		{ n: 'gone', s: ['hobby'] },
		{ n: 'fam', s: ['family'] },
		{ n: 'piano', s: ['piano'] }
	];
	const out = throughFocus(items, (i) => i.s, 'family', tree);
	assert.deepEqual(
		out.map((x) => x.item.n),
		['kid', 'fam', 'piano']
	);
	assert.ok(out.every((x) => !x.quiet));
});

test('a total adds what is in view, branches included, once each', () => {
	const items = [
		{ v: 100, s: ['family'] },
		{ v: 40, s: ['kid2', 'family'] },
		{ v: 7, s: ['spouse'] },
		{ v: 1000, s: ['hobby'] }
	];
	/** @param {string} focus */
	const total = (focus) =>
		focusTotal(
			items,
			(i) => i.s,
			(i) => i.v,
			focus,
			tree
		);
	assert.deepEqual(total('family'), { focused: 140, related: 0 });
	assert.deepEqual(total('kid2'), { focused: 40, related: 0 });
	assert.deepEqual(total('all'), { focused: 1147, related: 0 });
});
