import { describe, expect, it } from 'vitest';
import { formatMoneyInput, parseMoneyInput, parsePercentInput, todayISO } from './input.js';

describe('parseMoneyInput', () => {
	it('accepts a plain number, a $ and commas', () => {
		expect(parseMoneyInput('360000')).toEqual({ ok: true, value: 360000 });
		expect(parseMoneyInput('$360,000')).toEqual({ ok: true, value: 360000 });
		expect(parseMoneyInput('2,216.50')).toEqual({ ok: true, value: 2216.5 });
	});
	it('allows zero but not a negative', () => {
		expect(parseMoneyInput('0')).toEqual({ ok: true, value: 0 });
		expect(parseMoneyInput('-1').ok).toBe(false);
	});
});

describe('formatMoneyInput', () => {
	it('adds commas and keeps two decimals when needed', () => {
		expect(formatMoneyInput('360000')).toBe('360,000');
		expect(formatMoneyInput('2216.5')).toBe('2,216.50');
	});
});

describe('parsePercentInput', () => {
	it('reads a rate and allows a blank as zero', () => {
		expect(parsePercentInput('6.25')).toEqual({ ok: true, value: 6.25 });
		expect(parsePercentInput('6.25%')).toEqual({ ok: true, value: 6.25 });
		expect(parsePercentInput('')).toEqual({ ok: true, value: 0 });
	});
	it('rejects a number over 100', () => {
		expect(parsePercentInput('101').ok).toBe(false);
	});
});

describe('todayISO', () => {
	it('formats a local date as YYYY-MM-DD', () => {
		expect(todayISO(new Date(2021, 5, 15))).toBe('2021-06-15');
	});
});
