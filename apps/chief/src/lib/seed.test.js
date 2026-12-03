import { describe, expect, it } from 'vitest';
import { canLoadSample, planRemoval, sampleIncomplete, sampleStateOf } from './seed.js';

const DONE = '2026-11-14 10:00:05.000Z';
const at = (t = '10:00:01') => ({ created: `2026-11-14 ${t}.000Z`, updated: `2026-11-14 ${t}.000Z` });

describe('Remove sample data (decision 21)', () => {
	const sample = {
		done: DONE,
		created: {
			organizations: ['o1', 'o2'],
			endeavors: ['e1', 'e2'],
			milestones: ['m1', 'm2'],
			tasks: ['t1', 't2'],
			assets: ['a1', 'a2', 'a3'],
			valuations: ['v1', 'v3']
		}
	};
	const rows = {
		organizations: [{ id: 'o1', ...at() }, { id: 'o2', ...at() }, { id: 'mine', ...at('09:00:00') }],
		endeavors: [
			{ id: 'e1', organization: 'o1', ...at() },
			{ id: 'e2', organization: 'o2', ...at() }
		],
		milestones: [
			{ id: 'm1', endeavor: 'e1', ...at() },
			{ id: 'm2', endeavor: 'e2', ...at() }
		],
		tasks: [
			// t1 was edited after the load; the user's own task points at e2.
			{ id: 't1', endeavor: 'e1', organization: 'o1', created: '2026-11-14 10:00:01.000Z', updated: '2026-11-14 11:00:00.000Z' },
			{ id: 't2', endeavor: 'e1', organization: 'o1', ...at() },
			{ id: 'u1', endeavor: 'e2', organization: 'mine', ...at('12:00:00') }
		],
		assets: [
			{ id: 'a1', parent: '', ...at() },
			{ id: 'a2', parent: 'a1', ...at() },
			{ id: 'a3', parent: 'a2', created: '2026-11-14 10:00:01.000Z', updated: '2026-11-14 10:00:04.000Z' }
		],
		valuations: [
			{ id: 'v1', asset: 'a1', ...at() },
			{ id: 'v3', asset: 'a3', ...at() }
		]
	};
	const plan = planRemoval(rows, sample);

	it('keeps sample rows changed since the load, and says so', () => {
		expect(plan.edited).toEqual(['t1']);
	});

	it('keeps what a kept or own row still points at, and its parts', () => {
		// t1 keeps e1 and o1; e1 keeps its milestone; u1 keeps e2, which keeps o2 and m2.
		expect(plan.inUse.sort()).toEqual(['e1', 'e2', 'm1', 'm2', 'o1', 'o2']);
	});

	it('removes only the rest of what the loader wrote, innermost assets first', () => {
		expect(plan.remove).toEqual({ tasks: ['t2'], assets: ['a3', 'a2', 'a1'], valuations: ['v1', 'v3'] });
		expect(Object.values(plan.remove).flat()).not.toContain('mine');
		expect(Object.values(plan.remove).flat()).not.toContain('u1');
	});

	it('never touches a row it did not write, even one with a sample id in another collection', () => {
		const p = planRemoval({ tasks: [{ id: 'o1', ...at() }] }, sample);
		expect(p.remove).toEqual({});
	});

	it('falls back to created/updated gaps for a marker without a finish time', () => {
		const p = planRemoval(rows, { created: sample.created });
		expect(p.edited).toEqual(['t1']);
	});
});

describe('an unfinished sample can be finished in Settings', () => {
	/** @param {Record<string, any>|null} record */
	const pb = (record) => ({ authStore: { record } });

	it('is incomplete only when chief_sample.complete is false', () => {
		expect(sampleIncomplete(pb({ id: 'u1', chief_sample: { complete: false } }))).toBe(true);
		expect(sampleIncomplete(pb({ id: 'u1', chief_sample: { complete: true } }))).toBe(false);
		expect(sampleIncomplete(pb({ id: 'u1', chief_seeded: true }))).toBe(false);
		expect(sampleIncomplete(pb(null))).toBe(false);
	});

	it('lets Settings offer a finish or retry when the first pass failed', () => {
		expect(canLoadSample(pb({ id: 'u1', chief_seeded: true, chief_sample: { complete: false } }))).toBe(
			true
		);
		expect(canLoadSample(pb({ id: 'u1', chief_seeded: true, chief_sample: { complete: true } }))).toBe(
			false
		);
		expect(canLoadSample(pb({ id: 'u1' }))).toBe(true);
	});
});

describe('sampleStateOf (one answer for Load and Remove)', () => {
	it('no signed-in record is unknown, never "loaded"', () => {
		expect(sampleStateOf(null)).toBe('unknown');
		expect(sampleStateOf({})).toBe('unknown');
	});
	it('never loaded, or removed since, is none', () => {
		expect(sampleStateOf({ id: 'u1' })).toBe('none');
		expect(sampleStateOf({ id: 'u1', chief_seeded: false, chief_sample: { removed: 'x', kept: {} } })).toBe('none');
	});
	it('a load that did not finish is partial, and one that did is loaded', () => {
		expect(sampleStateOf({ id: 'u1', chief_seeded: true, chief_sample: { complete: false, created: {} } })).toBe('partial');
		expect(sampleStateOf({ id: 'u1', chief_seeded: true, chief_sample: { complete: true, created: {} } })).toBe('loaded');
	});
});
