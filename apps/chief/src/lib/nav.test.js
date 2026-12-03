import { describe, expect, it } from 'vitest';
import { crumbLabel, returnTo, withNext } from './nav.js';

/** @param {string} q */
const params = (q) => ({ searchParams: new URLSearchParams(q) });

describe('returnTo', () => {
	it('uses a same-origin next path', () => {
		expect(returnTo(params('next=/records/assets/family-home'), '/fallback')).toBe(
			'/records/assets/family-home'
		);
	});
	it('ignores an absolute or protocol-relative address', () => {
		expect(returnTo(params('next=https://evil.example/x'), '/fallback')).toBe('/fallback');
		expect(returnTo(params('next=//evil.example'), '/fallback')).toBe('/fallback');
		expect(returnTo(params('next=/\\\\evil'), '/fallback')).toBe('/fallback');
	});
	it('falls back when next is missing', () => {
		expect(returnTo(params(''), '/records/assets')).toBe('/records/assets');
	});
});

describe('withNext', () => {
	it('adds next to a bare path', () => {
		expect(withNext('/records/money/liabilities/new', '/records/assets/family-home')).toBe(
			'/records/money/liabilities/new?next=%2Frecords%2Fassets%2Ffamily-home'
		);
	});
	it('appends to an existing query', () => {
		expect(withNext('/x?asset=home', '/records/assets/home')).toContain('&next=');
	});
	it('leaves the href alone when next is not a safe path', () => {
		expect(withNext('/x', 'https://evil.example')).toBe('/x');
	});
});

describe('crumbLabel', () => {
	it('names an asset when the path is one', () => {
		expect(crumbLabel('/records/assets/family-home')).toBe('Back to Family home');
	});
	it('falls back for a bare list', () => {
		expect(crumbLabel('/records/assets')).toBe('Back to Assets');
	});
});
