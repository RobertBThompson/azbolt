import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	countLine,
	countedLine,
	isRated,
	plural,
	rateLine,
	rateMoney,
	readCount,
	readRate,
	worthOf
} from './counts.js';

test('a unit is named once and made plural for more than one', () => {
	assert.equal(countLine(1, 'token'), '1 token');
	assert.equal(countLine(6, 'token'), '6 tokens');
	assert.equal(countLine(0, 'token'), '0 tokens');
	assert.equal(countLine(2.5, 'hour'), '2.5 hours');
	assert.equal(countLine(1250, 'point'), '1,250 points');
	assert.equal(plural('box', 2), 'boxes');
	assert.equal(plural('body', 3), 'bodies');
	assert.equal(plural('day', 3), 'days');
	assert.equal(plural('glass', 2), 'glasses');
	assert.equal(plural('points', 2), 'points');
});

test('Household Goodwill: 5 tokens at $100, then 6', () => {
	assert.equal(worthOf(5, 10000), 50000);
	assert.equal(worthOf(6, 10000), 60000);
	assert.equal(rateLine(10000, 'token'), '$100 a token');
	assert.equal(rateLine(250, 'hour'), '$2.50 an hour');
	assert.equal(
		countedLine({ countUnit: 'token', rate: 10000, count: 6 }),
		'6 tokens at $100 a token'
	);
});

test('a rate can be a fraction of a cent, and the value rounds to a cent', () => {
	assert.equal(rateMoney(0.1), '$0.001');
	assert.equal(worthOf(1250, 0.1), 125);
	assert.equal(worthOf(3, 33.33), 100);
});

test('a count with no rate is only a count', () => {
	assert.equal(isRated({ countUnit: 'token', rate: null }), false);
	assert.equal(isRated({ countUnit: '', rate: 10000 }), false);
	assert.equal(countedLine({ countUnit: 'token', rate: 0, count: 5 }), '5 tokens');
	assert.equal(countedLine({ countUnit: '', rate: 10000, count: 5 }), '');
});

test('typed counts', () => {
	assert.equal(readCount('6'), 6);
	assert.equal(readCount('1,250'), 1250);
	assert.equal(readCount('2.5'), 2.5);
	assert.equal(readCount('0'), 0);
	assert.equal(readCount(''), null);
	assert.equal(readCount('-1'), null);
	assert.equal(readCount('six'), null);
});

test('typed rates keep a fraction of a cent', () => {
	assert.equal(readRate('$100'), 10000);
	assert.equal(readRate('2.50'), 250);
	assert.equal(readRate('0.001'), 0.1);
	assert.equal(readRate('1,000'), 100000);
	assert.equal(readRate('a lot'), null);
});
