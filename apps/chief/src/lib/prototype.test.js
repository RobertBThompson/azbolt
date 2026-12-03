import { describe, expect, it } from 'vitest';
import { isPrototypeRoute } from './prototype.js';

describe('isPrototypeRoute', () => {
	it('matches the made-up screens and what is under them', () => {
		expect(isPrototypeRoute('/jot/listening')).toBe(true);
		expect(isPrototypeRoute('/opportunities/abc')).toBe(true);
		expect(isPrototypeRoute('/search/')).toBe(true);
		expect(isPrototypeRoute('/documents')).toBe(true);
		expect(isPrototypeRoute('/records/assets/abc/movement')).toBe(true);
		expect(isPrototypeRoute('/records/assets/abc/proof/record')).toBe(true);
		expect(isPrototypeRoute('/work/calendar/open')).toBe(true);
	});
	it('leaves the real screens alone', () => {
		expect(isPrototypeRoute('/')).toBe(false);
		expect(isPrototypeRoute('/jot')).toBe(false);
		expect(isPrototypeRoute('/jot/history')).toBe(false);
		expect(isPrototypeRoute('/jot/unfiled')).toBe(false);
		expect(isPrototypeRoute('/jot/abc123/sphere')).toBe(false);
		expect(isPrototypeRoute('/searching')).toBe(false);
		expect(isPrototypeRoute('/records/assets/abc/proof')).toBe(false);
		expect(isPrototypeRoute('/records/assets/abc/proof/new')).toBe(false);
		expect(isPrototypeRoute('/records/assets/abc')).toBe(false);
	});
});
