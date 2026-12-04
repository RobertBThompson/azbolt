import { describe, expect, it } from 'vitest';
import { ranked, stageEdge, stageKey, stageSummary } from './stages.js';

describe('stages', () => {
	it('reads an empty or unknown stage as now', () => {
		expect(stageKey('')).toBe('now');
		expect(stageKey(undefined)).toBe('now');
		expect(stageKey('soon')).toBe('soon');
	});

	it('ranks Now, Soon, Later, keeping each stage in its own order, with Done apart', () => {
		const items = [
			{ n: 'a', s: 'later' },
			{ n: 'b', s: 'now' },
			{ n: 'c', s: 'done' },
			{ n: 'd', s: 'soon' },
			{ n: 'e', s: '' },
			{ n: 'f', s: 'soon' }
		];
		const r = ranked(items, (x) => x.s);
		expect(r.open.map((x) => x.n)).toEqual(['b', 'e', 'd', 'f', 'a']);
		expect(r.done.map((x) => x.n)).toEqual(['c']);
		expect(r.counts).toEqual({ now: 2, soon: 2, later: 1, done: 1 });
		expect(stageSummary(r.counts)).toBe('Now 2 · Soon 2 · Later 1');
	});

	it('fades the left edge by stage', () => {
		expect(stageEdge('now', 'red')).toContain('100%');
		expect(stageEdge('later', 'red')).toContain('25%');
	});
});
