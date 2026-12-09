import { describe, it, expect } from 'vitest';
import { binOf, leanWord, signed, toPct, scoreFill, initials, shortName } from './lean.js';

describe('binOf / leanWord', () => {
	it('maps the mockup thresholds onto five bins', () => {
		expect([-100, -34, -33, -12, -11, 0, 11, 12, 33, 34, 100].map(binOf)).toEqual([
			'L', 'L', 'CL', 'CL', 'C', 'C', 'C', 'CR', 'CR', 'R', 'R'
		]);
	});
	it('words agree with bins', () => {
		expect(leanWord(-46)).toBe('Left');
		expect(leanWord(-14)).toBe('leans Left');
		expect(leanWord(4)).toBe('Center');
		expect(leanWord(22)).toBe('leans Right');
		expect(leanWord(41)).toBe('Right');
	});
});

describe('formatting and geometry', () => {
	it('signs positives only', () => {
		expect(signed(22)).toBe('+22');
		expect(signed(-8)).toBe('-8');
		expect(signed(0)).toBe('0');
	});
	it('maps -100..100 to 0..100%', () => {
		expect(toPct(-100)).toBe(0);
		expect(toPct(0)).toBe(50);
		expect(toPct(100)).toBe(100);
	});
	it('fills from centre towards the value', () => {
		expect(scoreFill(-30)).toMatchObject({ pct: 35, left: 35, width: 15, color: 'var(--teal-bright)' });
		expect(scoreFill(40)).toMatchObject({ pct: 70, left: 50, width: 20, color: 'var(--orange)' });
		expect(scoreFill(0).color).toBe('var(--muted)');
	});
	it('builds initials the way the mockup does', () => {
		expect(initials('Northbay Foods')).toBe('NF');
		expect(initials('The Whole Story')).toBe('WS');
		expect(initials('SB-214 · Rent Stability Act')).toBe('RS');
		expect(shortName('SB-214 · Rent Stability Act')).toBe('SB-214');
	});
});
