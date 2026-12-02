import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLAN_SECTIONS, nameFrom, paragraphs, planLevel, planLine, written } from './plans.js';

/** @param {Partial<import('./plans.js').Plan>} f @returns {import('./plans.js').Plan} */
const plan = (f) => ({
	id: 'p',
	sphere: 'home',
	title: 'Household plan',
	purpose: '',
	summary: '',
	does: '',
	runs: '',
	ownership: '',
	operations: '',
	goals: '',
	created: '',
	...f
});

test('paragraphs split at blank lines, keeping single line breaks inside', () => {
	assert.deepEqual(paragraphs('One.\nStill one.\n\n  Two.  \n\n\n\nThree.'), [
		'One.\nStill one.',
		'Two.',
		'Three.'
	]);
	assert.deepEqual(paragraphs('   \n\n '), []);
	assert.deepEqual(paragraphs('Only one'), ['Only one']);
});

test('a pushed name is the first sentence, cut at a word', () => {
	assert.equal(
		nameFrom('Re-roof the house before winter. Then paint it.'),
		'Re-roof the house before winter'
	);
	assert.equal(nameFrom('No full stop here'), 'No full stop here');
	assert.equal(nameFrom('Mr.Smith runs it! Then more.'), 'Mr.Smith runs it');
	const long = nameFrom(
		'Build a small storage business that rents units to neighbours and pays for the roof within three years.'
	);
	assert.ok(long.length <= 80, long);
	assert.ok(long.endsWith('…'));
	assert.ok(!long.includes('  '));
});

test('written sections are the ones with words, in reading order', () => {
	const p = plan({ goals: 'Pay off the van.', summary: 'A quiet, paid-off home.', runs: '   ' });
	assert.deepEqual(
		written(p).map((s) => s.key),
		['summary', 'goals']
	);
	assert.equal(planLevel(p), 3);
	assert.equal(planLevel(plan({ purpose: 'Keep the house' })), 2);
});

test('the line says the purpose and how far it is written', () => {
	assert.equal(planLine(plan({})), 'In two points: a purpose still to write');
	assert.equal(planLine(plan({ purpose: 'Keep the\nhouse' })), 'Keep the house');
	assert.equal(
		planLine(plan({ purpose: 'Keep the house', goals: 'x' })),
		`Keep the house · 1 of ${PLAN_SECTIONS.length} sections written`
	);
});
