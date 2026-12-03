import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assetSeen, endeavorThrough, orgThrough, shareInView, sightOf } from './sight.js';

/* Robert's example: Family with Kid1–Kid4 under it; Household Group in
   Family, owned one sixth each by the six; Child2 in Kid2 also leads
   Down Stairs; Anna manages the whole. */
const orgs = {
	me: { name: 'Robert', spheres: ['family', 'spouse'] },
	anna: { name: 'Anna', spheres: ['family', 'spouse'] },
	c2: { name: 'Child2', spheres: ['kid2'] },
	c3: { name: 'Child3', spheres: ['kid3'] },
	hg: { name: 'Household Group', units: 6, spheres: ['family'] },
	tn: { name: 'Thompson Naef', spheres: ['business'] }
};
const o = (/** @type {string} */ id) => ({ cls: 'organization', id });
const links = [
	...['me', 'anna', 'c2', 'c3'].map((id) => ({
		owner: o(id),
		owned: o('hg'),
		role: 'Owner',
		units: 1
	})),
	{ owner: o('anna'), owned: o('hg'), role: 'Manager', units: 0, endeavor: '' },
	{ owner: o('c2'), owned: o('hg'), role: 'Manager', units: 0, endeavor: 'down' },
	{ owner: o('hg'), owned: o('tn'), role: 'Owner', units: 5000 }
];
const kid2 = sightOf(new Set(['kid2']), orgs, links);
const family = sightOf(new Set(['family', 'kid1', 'kid2', 'kid3', 'kid4']), orgs, links);
const goodwill = [{ org: 'hg', part: 1 }];

test('Kid2 sees Child2, and Household Group one step out', () => {
	assert.deepEqual([...kid2.inView], ['c2']);
	assert.deepEqual([...kid2.reached.keys()], ['hg']);
	assert.equal(orgThrough('hg', kid2, orgs), "through Child2's 1 of 6 shares of Household Group");
});

test('it stops there: what Household Group owns is not reached from Kid2', () => {
	assert.equal(kid2.reached.has('tn'), false);
	assert.equal(family.reached.has('tn'), true);
	assert.equal(orgThrough('tn', family, orgs), "through Household Group's 50% of Thompson Naef");
});

test('count once: Family counts all of Goodwill, Kid2 a sixth', () => {
	assert.deepEqual(assetSeen(goodwill, family, orgs), { direct: true, share: 1, through: '' });
	const seen = assetSeen(goodwill, kid2, orgs);
	assert.equal(seen.direct, false);
	assert.equal(seen.share, 1 / 6);
	assert.equal(seen.through, "through Child2's 1 of 6 shares of Household Group");
});

test('two children in view count two sixths', () => {
	const kids = sightOf(new Set(['kid2', 'kid3']), orgs, links);
	assert.equal(shareInView('hg', kids, orgs), 2 / 6);
	assert.equal(
		orgThrough('hg', kids, orgs),
		"through Child2's 1 of 6 shares of Household Group, and 1 more"
	);
});

test('control is not benefit: seen through managing, it counts nothing', () => {
	const managed = [{ owner: o('c2'), owned: o('hg'), role: 'Manager', units: 0, endeavor: '' }];
	const s = sightOf(new Set(['kid2']), orgs, managed);
	const seen = assetSeen(goodwill, s, orgs);
	assert.equal(seen.share, 0);
	assert.equal(seen.through, 'through Child2 managing Household Group');
});

test('leading one endeavor sees that endeavor, not the assets', () => {
	const led = [{ owner: o('c2'), owned: o('hg'), role: 'Manager', units: 0, endeavor: 'down' }];
	const s = sightOf(new Set(['kid2']), orgs, led);
	const name = (/** @type {string} */ id) => (id === 'down' ? 'Down Stairs' : 'Up Stairs');
	assert.equal(
		endeavorThrough({ id: 'down', organization: 'hg' }, s, orgs, name),
		'through Child2 leading Down Stairs'
	);
	assert.equal(endeavorThrough({ id: 'up', organization: 'hg' }, s, orgs, name), '');
	assert.equal(assetSeen(goodwill, s, orgs).through, '');
});

test('All spheres sees everything directly', () => {
	const all = sightOf(null, orgs, links);
	assert.equal(all.reached.size, 0);
	assert.deepEqual(assetSeen(goodwill, all, orgs), { direct: true, share: 1, through: '' });
});
