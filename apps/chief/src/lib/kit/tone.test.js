import { describe, expect, it } from 'vitest';
import { lossTone, signTone } from './tone.js';

describe('signTone', () => {
	it('a surplus is good, a shortfall bad, zero and unknown neutral', () => {
		expect(signTone(9800)).toBe('good');
		expect(signTone(-1)).toBe('bad');
		expect(signTone(0)).toBe('');
		expect(signTone(null)).toBe('');
		expect(signTone(NaN)).toBe('');
	});
	it('lossTone flags only a shortfall', () => {
		expect(lossTone(-5)).toBe('bad');
		expect(lossTone(5)).toBe('');
		expect(lossTone(0)).toBe('');
		expect(lossTone(undefined)).toBe('');
	});
});
