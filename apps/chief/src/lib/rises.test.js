import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adds, addsLine, onDone, riseOf, riseState } from './rises.js';

const goodwill = { value: 50000, countUnit: 'token', rate: 10000, count: 5 };
const sweep = { asset: 'gw', gain: 10000, gainCount: 1 };

test('Sweep the kitchen adds one token to Household Goodwill', () => {
	assert.equal(adds(sweep, goodwill), true);
	assert.equal(addsLine(sweep, goodwill), '+1 token ($100)');
	assert.deepEqual(riseOf(sweep, goodwill), {
		amount: 60000,
		added: 10000,
		count: 6,
		unit: 'token'
	});
});

test('it waits for the OK, unless the asset rises when done', () => {
	assert.equal(onDone(sweep, goodwill), 'Waiting');
	assert.equal(onDone(sweep, { ...goodwill, riseWhenDone: true }), 'Added');
});

test('two chores confirmed one after the other both count', () => {
	const first = /** @type {{ amount: number, count: number }} */ (riseOf(sweep, goodwill));
	const after = { ...goodwill, value: first.amount, count: first.count };
	assert.equal(/** @type {{ amount: number }} */ (riseOf(sweep, after)).amount, 70000);
});

test('an asset not counted rises in dollars', () => {
	const car = { value: 1_200_000 };
	const wax = { asset: 'car', gain: 25000 };
	assert.equal(addsLine(wax, car), '+$250');
	assert.deepEqual(riseOf(wax, car), { amount: 1_225_000, added: 25000, count: null, unit: '' });
});

test('an asset with no value waits, even when it rises when done', () => {
	const unknown = { value: null, riseWhenDone: true };
	const fix = { asset: 'x', gain: 5000 };
	assert.ok('problem' in riseOf(fix, unknown));
	assert.equal(onDone(fix, unknown), 'Waiting');
});

test('a task that adds nothing has no rise', () => {
	assert.equal(onDone({ asset: 'gw', gain: 0, gainCount: 0 }, goodwill), '');
	assert.equal(onDone({ asset: '', gain: 10000 }, goodwill), '');
	assert.equal(adds({ asset: 'gw', gain: 10000, gainCount: 0 }, goodwill), false);
});

test('what the task says once done', () => {
	assert.equal(
		riseState('Waiting', 'Household Goodwill'),
		'Waiting for your OK on Household Goodwill'
	);
	assert.equal(riseState('Added', 'Household Goodwill'), 'Added to Household Goodwill');
	assert.equal(riseState('', 'Household Goodwill'), '');
});
