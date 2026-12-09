import { describe, expect, it } from 'vitest';
import { formatDay, showDays } from './dates.js';

describe('formatDay', () => {
	it('shows a stored YYYY-MM-DD as "Dec 20, 2026"', () => {
		expect(formatDay('2026-12-20')).toBe('Dec 20, 2026');
		expect(formatDay('2026-01-05')).toBe('Jan 5, 2026');
	});
	it('reads a PocketBase datetime as the same calendar day', () => {
		expect(formatDay('2026-12-20 00:00:00.000Z')).toBe('Dec 20, 2026');
	});
	it('shows a Date', () => {
		expect(formatDay(new Date(2026, 11, 20))).toBe('Dec 20, 2026');
	});
	it('is empty for nothing, and leaves other text alone', () => {
		expect(formatDay('')).toBe('');
		expect(formatDay(null)).toBe('');
		expect(formatDay(new Date('x'))).toBe('');
		expect(formatDay('No date yet')).toBe('No date yet');
	});
	it('does not roll an impossible day into the next month', () => {
		expect(formatDay('2026-02-31')).toBe('2026-02-31');
	});
});

describe('showDays', () => {
	it('rewrites an ISO day inside a phrase', () => {
		expect(showDays('Due 2026-12-20')).toBe('Due Dec 20, 2026');
	});
	it('rewrites a Date.toDateString() day inside a phrase', () => {
		expect(showDays('Due Sun Dec 20 2026')).toBe('Due Dec 20, 2026');
	});
	it('leaves wording without a date alone', () => {
		expect(showDays('No date yet')).toBe('No date yet');
		expect(showDays('Today · 3:30 PM')).toBe('Today · 3:30 PM');
		expect(showDays('')).toBe('');
		expect(showDays(null)).toBe('');
	});
	it('leaves an impossible ISO day alone', () => {
		expect(showDays('Due 2026-13-40')).toBe('Due 2026-13-40');
	});
});
