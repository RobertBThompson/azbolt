import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cardsOf, shown } from './directory.js';

const orgs = [
	{ id: 'tn', name: 'Thompson Naef', code: 'B', spheres: ['biz'], self: false },
	{ id: 'me', name: 'Robert (me)', code: 'C', spheres: ['fam', 'biz'], self: true },
	{ id: 'ao', name: 'Anna Thompson', code: 'C', spheres: ['fam'], self: false, person: 'anna' },
	{ id: 'co', name: 'Circle of Friends', code: 'CO', spheres: ['fam'], self: false }
];
const people = [
	{ id: 'anna', name: 'Anna Thompson', organization: 'ao', spheres: ['fam'] },
	{ id: 'doug', name: 'Doug Larsen', spheres: ['biz'] }
];

test('every card is an organization: you, then people, then the rest, each by name', () => {
	const cards = cardsOf(orgs, people);
	assert.deepEqual(
		cards.map((c) => [c.kind, c.name]),
		[
			['you', 'Robert (me)'],
			['person', 'Anna Thompson'],
			['person', 'Doug Larsen'],
			['organization', 'Circle of Friends'],
			['organization', 'Thompson Naef']
		]
	);
	const anna = cards[1];
	assert.equal(anna.href, '/organizations/ao', "a person's card opens their organization");
	assert.equal(anna.person?.id, 'anna', 'with the person behind it');
	assert.equal(cards[2].href, '/people/doug', 'one with no organization yet opens their own page');
});

test('the filter: people, or organizations (you among them)', () => {
	const cards = cardsOf(orgs, people);
	assert.deepEqual(
		shown(cards, 'People').map((c) => c.name),
		['Anna Thompson', 'Doug Larsen']
	);
	assert.deepEqual(
		shown(cards, 'Organizations').map((c) => c.name),
		['Robert (me)', 'Circle of Friends', 'Thompson Naef']
	);
	assert.equal(shown(cards, 'Everyone').length, 5);
});
