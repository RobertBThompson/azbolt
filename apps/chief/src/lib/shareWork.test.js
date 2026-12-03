import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sightOf } from './sight.js';
import { projection, sharesHeld, workDone } from './shareWork.js';

const orgs = {
	me: { name: 'Robert', spheres: ['family'] },
	c2: { name: 'Child2', spheres: ['kid2'] },
	c3: { name: 'Child3', spheres: ['kid3'] },
	hg: { name: 'Household Group', units: 6, spheres: ['family'] }
};
const o = (/** @type {string} */ id) => ({ cls: 'organization', id });
const links = ['me', 'c2', 'c3'].map((id) => ({
	owner: o(id),
	owned: o('hg'),
	role: 'Owner',
	units: 1
}));
const worth = (/** @type {string} */ id) => (id === 'hg' ? 60000 : 0);
const kid2 = sightOf(new Set(['kid2']), orgs, links);
const all = sightOf(null, orgs, links);

test("Share: Child2's sixth of Household Group is $100; in view, none", () => {
	assert.deepEqual(sharesHeld(kid2, links, orgs, worth), [
		{ holder: 'c2', held: 'hg', units: 1, total: 6, worth: 10000 }
	]);
	assert.equal(sharesHeld(all, links, orgs, worth).length, 0);
	const family = sightOf(new Set(['family', 'kid2', 'kid3']), orgs, links);
	assert.deepEqual(sharesHeld(family, links, orgs, worth), []);
});

test('Work: what the chores Child2 did added', () => {
	const rises = [
		{ doneBy: 'c2', added: 10000 },
		{ doneBy: 'c2', added: 10000 },
		{ doneBy: 'c3', added: 10000 },
		{ doneBy: '', added: 5000 }
	];
	assert.deepEqual(workDone(kid2, rises), [{ org: 'c2', tasks: 2, added: 20000 }]);
	assert.deepEqual(workDone(all, rises), [
		{ org: 'c2', tasks: 2, added: 20000 },
		{ org: 'c3', tasks: 1, added: 10000 }
	]);
});

test('the projection: 3 open chores would add $300; a sixth counts in Kid2', () => {
	const open = [1, 2, 3].map(() => ({ asset: 'gw', adds: 10000, share: 1 / 6 }));
	assert.deepEqual(projection(open), [{ asset: 'gw', tasks: 3, adds: 30000, here: 5000 }]);
	assert.deepEqual(projection([{ asset: 'gw', adds: 0, share: 1 }]), []);
});
