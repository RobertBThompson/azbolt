import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	USUAL_SHARES,
	holdingsOf,
	managersOfOrg,
	ownersOfOrg,
	partnerProblem,
	reaches,
	shareLine,
	sharesOf,
	sharesTaken,
	totalProblem,
	whoDecides
} from './partners.js';

/** @param {string} id @param {string} owner @param {string} owned @param {string} role @param {number|null} [units] @param {string} [endeavor] */
const link = (id, owner, owned, role, units = null, endeavor = '') => ({
	id,
	owner: { cls: /** @type {'organization'} */ ('organization'), id: owner },
	owned: { cls: /** @type {'organization'} */ ('organization'), id: owned },
	role,
	units,
	endeavor
});

/* Robert's example: Household Group split six ways; Chief and Wife
   manage it; Child2 leads Down Stairs. */
const orgs = {
	me: { name: 'Chief' },
	wife: { name: 'Wife' },
	c1: { name: 'Child1' },
	c2: { name: 'Child2' },
	hg: { name: 'Household Group', units: 6 },
	tn: { name: 'Thompson Naef' },
	hold: { name: 'Holding Co' }
};
const links = [
	link('o1', 'me', 'hg', 'Owner', 1),
	link('o2', 'wife', 'hg', 'Owner', 1),
	link('o3', 'c1', 'hg', 'Owner', 1),
	link('o4', 'c2', 'hg', 'Owner', 1),
	link('m1', 'me', 'hg', 'Manager'),
	link('m2', 'wife', 'hg', 'Manager'),
	link('m3', 'c2', 'hg', 'Manager', null, 'down'),
	link('t1', 'hold', 'tn', 'Owner', 10_000),
	link('t2', 'tn', 'hold', 'Manager')
];
const people = new Set(['me', 'wife', 'c1', 'c2']);

test('an organization is split into its own shares, or the usual number', () => {
	assert.equal(sharesOf('hg', orgs), 6);
	assert.equal(sharesOf('tn', orgs), USUAL_SHARES);
	assert.equal(sharesTaken('hg', links), 4);
	assert.equal(sharesTaken('hg', links, 'o4'), 3, 'leaving out the share being changed');
});

test('a share reads as people say it', () => {
	assert.equal(shareLine(1, 6), '1 of 6 shares, 16.67%');
	assert.equal(shareLine(5000, USUAL_SHARES), '50%');
	assert.equal(shareLine(0, 6), 'No share');
});

test('owners, managers and the other way round', () => {
	assert.deepEqual(
		ownersOfOrg('hg', links).map((l) => l.owner.id),
		['me', 'wife', 'c1', 'c2']
	);
	assert.deepEqual(
		managersOfOrg('hg', links).map((l) => [l.owner.id, l.endeavor]),
		[
			['me', ''],
			['wife', ''],
			['c2', 'down']
		]
	);
	assert.deepEqual(
		holdingsOf('c2', links).map((l) => l.id),
		['o4', 'm3']
	);
});

test('never past the whole', () => {
	const want = { holder: 'tn', held: 'hg', role: /** @type {'Owner'} */ ('Owner'), units: 3 };
	assert.equal(partnerProblem(want, links, orgs), 'Only 2 of its 6 shares are left.');
	assert.equal(partnerProblem({ ...want, units: 2 }, links, orgs), null);
	assert.equal(
		partnerProblem({ ...want, units: 2, total: 5 }, links, orgs),
		'Only 1 of its 5 shares are left.',
		'checked against a new total too'
	);
	assert.equal(
		partnerProblem({ ...want, units: 0 }, links, orgs),
		'Give it at least one whole share.'
	);
	assert.equal(
		partnerProblem({ id: 'o4', holder: 'c2', held: 'hg', role: 'Owner', units: 3 }, links, orgs),
		null,
		'changing a share counts the others only'
	);
});

test('no loops, and nothing owning itself', () => {
	assert.equal(reaches('hold', 'tn', links, 'Owner'), true);
	assert.equal(reaches('tn', 'hold', links, 'Owner'), false);
	assert.equal(
		partnerProblem({ holder: 'tn', held: 'hold', role: 'Owner', units: 1 }, links, orgs),
		'Holding Co already owns Thompson Naef, directly or through others. That would go round in a circle.'
	);
	assert.equal(
		partnerProblem({ holder: 'hg', held: 'hg', role: 'Manager' }, links, orgs),
		'An organization cannot own or manage itself.'
	);
	assert.equal(
		partnerProblem({ holder: 'hold', held: 'tn', role: 'Manager' }, links, orgs),
		'Thompson Naef already manages Holding Co, directly or through others. That would go round in a circle.'
	);
});

test('the same link twice is refused; a manager of one endeavor is its own link', () => {
	assert.match(
		/** @type {string} */ (
			partnerProblem({ holder: 'me', held: 'hg', role: 'Owner', units: 1 }, links, orgs)
		),
		/already holds shares/
	);
	assert.match(
		/** @type {string} */ (
			partnerProblem({ holder: 'me', held: 'hg', role: 'Manager' }, links, orgs)
		),
		/already manages it/
	);
	assert.equal(
		partnerProblem({ holder: 'me', held: 'hg', role: 'Manager', endeavor: 'down' }, links, orgs),
		null
	);
});

test('a split cannot go below the shares held', () => {
	assert.equal(totalProblem('hg', 6, links), null);
	assert.equal(
		totalProblem('hg', 3, links),
		'4 shares are held already: it cannot be split into fewer.'
	);
	assert.equal(totalProblem('hg', 0, links), 'Split it into at least one whole share.');
});

test('control ends in a person', () => {
	const hg = whoDecides('hg', links, people);
	assert.equal(hg.living, true);
	assert.deepEqual(
		hg.people.sort(),
		['me', 'wife'],
		'a manager of one endeavor does not decide for all'
	);
	assert.deepEqual(whoDecides('c2', links, people), { living: true, none: false, people: ['c2'] });
	assert.deepEqual(whoDecides('tn', links, people), { living: false, none: true, people: [] });
	/* Holding Co is managed by Thompson Naef, which nobody manages. */
	assert.deepEqual(whoDecides('hold', links, people), { living: false, none: false, people: [] });
	/* Managers going round in a circle still end. */
	const loop = [link('a', 'x', 'y', 'Manager'), link('b', 'y', 'x', 'Manager')];
	assert.deepEqual(whoDecides('x', loop, people), { living: false, none: false, people: [] });
	/* Through an organization to a person. */
	const chain = [link('a', 'hg', 'tn', 'Manager'), ...links];
	assert.deepEqual(whoDecides('tn', chain, people).people.sort(), ['me', 'wife']);
});
