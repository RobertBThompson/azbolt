import { describe, it, expect } from 'vitest';
import { isProvisional, axisDisplay, twoWay } from './measure.js';
import { ENTITIES } from '../data/seed.js';

describe('provisional', () => {
	it('is below 40% only', () => {
		expect(isProvisional(39.9)).toBe(true);
		expect(isProvisional(40)).toBe(false);
		expect(isProvisional(undefined)).toBe(false);
	});
});

describe('contested renders as a range', () => {
	it('returns a range when one is given', () => {
		expect(axisDisplay(-2, [-1.7, -2.8])).toEqual({ kind: 'range', low: -2.8, high: -1.7 });
	});
	it('returns a point otherwise', () => {
		expect(axisDisplay(5, undefined)).toEqual({ kind: 'point', value: 5 });
		expect(axisDisplay(5, [5, 5])).toEqual({ kind: 'point', value: 5 });
	});
});

describe('two-way weights are never averaged', () => {
	it('keeps both sides and flags high-both-ways', () => {
		const t = twoWay({ left: 82, right: 74 });
		expect(t).toEqual({ left: 82, right: 74, bothHigh: true });
		expect(t).not.toHaveProperty('net');
		expect(t).not.toHaveProperty('mean');
	});
	it('Northbay pressure stays two numbers', () => {
		const nb = ENTITIES.find((e) => e.id === 'northbay');
		expect(twoWay(nb?.pressure)).toEqual({ left: 61, right: 68, bothHigh: true });
	});
});
