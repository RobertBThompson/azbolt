import { describe, expect, it } from 'vitest';
import {
	focusTotals,
	focusView,
	lookOf,
	neighbours,
	overlapOf,
	setOverlap,
	weightOf
} from './focus.js';
import { SPHERES } from './spheres.js';

/** @type {import('./focus.js').Overlap[]} */
const pairs = [
	{ a: 'family', b: 'spouse', overlap: 50 },
	{ a: 'church', b: 'family', overlap: 25 }
];

describe('sphere focus (decision 10)', () => {
	it('a pair works both ways; no pair is no overlap', () => {
		expect(overlapOf('family', 'spouse', pairs)).toBe(50);
		expect(overlapOf('spouse', 'family', pairs)).toBe(50);
		expect(overlapOf('family', 'church', pairs)).toBe(25);
		expect(overlapOf('family', 'business', pairs)).toBe(0);
		expect(overlapOf('family', 'family', pairs)).toBe(100);
	});
	it('setting a pair replaces it whichever way round, and none removes it', () => {
		const up = setOverlap(pairs, 'spouse', 'family', 25);
		expect(up.filter((o) => overlapOf(o.a, o.b, [o]) && [o.a, o.b].includes('spouse'))).toHaveLength(1);
		expect(overlapOf('family', 'spouse', up)).toBe(25);
		expect(overlapOf('family', 'spouse', setOverlap(up, 'family', 'spouse', 0))).toBe(0);
		expect(() => setOverlap(pairs, 'family', 'family', 50)).toThrow();
		expect(() => setOverlap(pairs, 'family', 'spouse', 75)).toThrow();
		expect(pairs).toHaveLength(2);
	});
	it('the closest sphere wins; All life is everything at full weight', () => {
		expect(weightOf(['spouse', 'church'], 'family', pairs)).toBe(0.5);
		expect(weightOf(['business'], 'family', pairs)).toBe(0);
		expect(weightOf(['business'], 'all', pairs)).toBe(1);
		expect(weightOf([], 'family', pairs)).toBe(1);
	});
	it('overlapping is dimmer and smaller, in step with the overlap', () => {
		expect(lookOf(1)).toEqual({ weight: 1, opacity: 1, scale: 1 });
		const half = lookOf(0.5);
		const quarter = lookOf(0.25);
		expect(half.opacity).toBeLessThan(1);
		expect(quarter.opacity).toBeLessThan(half.opacity);
		expect(quarter.scale).toBeLessThan(half.scale);
		expect(quarter.opacity).toBeGreaterThanOrEqual(0.4);
	});
	it('a focus hides the unrelated and puts the focused first', () => {
		const people = [
			{ id: 'pastor', s: ['church'] },
			{ id: 'june', s: ['spouse'] },
			{ id: 'dev', s: ['business'] },
			{ id: 'nan', s: ['family'] }
		];
		const view = focusView(people, (p) => p.s, 'family', pairs);
		expect(view.map((r) => r.item.id)).toEqual(['nan', 'june', 'pastor']);
		expect(view.map((r) => r.look.weight)).toEqual([1, 0.5, 0.25]);
		expect(focusView(people, (p) => p.s, 'all', pairs).map((r) => r.item.id)).toEqual([
			'pastor',
			'june',
			'dev',
			'nan'
		]);
	});
	it('the headline is the focused sphere’s, with the overlaps beside it, not blended', () => {
		const items = [
			{ s: ['family'], v: 100 },
			{ s: ['spouse'], v: 40 },
			{ s: ['church'], v: 10 },
			{ s: ['business'], v: 999 },
			{ s: ['family'], v: null }
		];
		expect(focusTotals(items, (i) => i.s, (i) => i.v, 'family', pairs)).toEqual({
			focused: 100,
			beside: [
				{ level: 50, total: 40 },
				{ level: 25, total: 10 }
			]
		});
		expect(focusTotals(items, (i) => i.s, (i) => i.v, 'all', pairs).focused).toBe(1149);
	});
	it('lists the other spheres, closest first', () => {
		expect(neighbours('family', ['family', 'spouse', 'church', 'business'], pairs)).toEqual([
			{ key: 'spouse', overlap: 50 },
			{ key: 'church', overlap: 25 },
			{ key: 'business', overlap: 0 }
		]);
	});
});

describe('the unfocused sphere label', () => {
	it('is All spheres, not All life', () => {
		expect(SPHERES.all.name).toBe('All spheres');
		expect(SPHERES.all.name.toLowerCase()).not.toMatch(/life/);
	});
});
