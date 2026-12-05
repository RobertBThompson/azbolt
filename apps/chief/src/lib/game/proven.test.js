import { describe, expect, it } from 'vitest';
import { readParagraphs } from '../plans.js';
import { choose, gradeOf, newRun, planFrom, riseOf, PROVEN_BONUS } from './engine.js';
import { gameMarker, gamePlans, progressOf, provenIds, scenarioOfPlan } from './proven.js';

/** A plan as Make it real makes it, then pushed and worked. */
function madePlan(id = 'hail') {
	const run = newRun('paycheck', 'real', 4);
	run.event = id;
	const entry = /** @type {any} */ (choose(run, 0));
	const p = planFrom(entry);
	return {
		title: p.title,
		paragraphs: readParagraphs(p.paragraphs.map((x, i) => ({ id: `g${i}`, ...x, pushed: null })))
	};
}

describe('Proven marks', () => {
	it('a plan made from the game remembers its scenario, through a save', () => {
		const plan = madePlan('hail');
		expect(scenarioOfPlan(plan)).toBe('hail');
		// As stored and read back (JSON), the marker survives.
		const back = readParagraphs(JSON.stringify(plan.paragraphs));
		expect(scenarioOfPlan({ paragraphs: back })).toBe('hail');
		expect(back[0].from).toBe(gameMarker('hail'));
		// A plan of your own has no marker.
		expect(scenarioOfPlan({ paragraphs: readParagraphs([{ text: 'Mine', section: 'summary' }]) })).toBeNull();
		// A marker that is not ours is dropped on reading.
		expect(readParagraphs([{ text: 'x', from: '<script>' }])[0].from).toBeUndefined();
	});

	it('is proven only when every near-term goal is pushed and done', () => {
		const plan = madePlan('hail');
		const goals = plan.paragraphs.filter((p) => p.section === 'goals');
		expect(goals).toHaveLength(3);
		expect(progressOf(plan).proven).toBe(false);

		goals.forEach((g, i) => (g.pushed = { kind: 'endeavor', id: `e${i}` }));
		/** @type {Record<string, { state: string }>} */
		const endeavors = { e0: { state: 'done' }, e1: { state: 'now' }, e2: { state: 'done' } };
		expect(progressOf(plan, endeavors)).toEqual({ total: 3, pushed: 3, done: 2, proven: false });
		endeavors.e1.state = 'done';
		expect(progressOf(plan, endeavors).proven).toBe(true);

		// An endeavor removed since does not count as done.
		delete endeavors.e2;
		expect(progressOf(plan, endeavors).proven).toBe(false);
	});

	it('an asset made from a goal counts once it exists', () => {
		const plan = madePlan('bank-details');
		plan.paragraphs.filter((p) => p.section === 'goals').forEach((g, i) => (g.pushed = { kind: 'asset', id: `a${i}` }));
		expect(progressOf(plan, {}, { a0: {} }).proven).toBe(false);
		expect(progressOf(plan, {}, { a0: {}, a1: {} }).proven).toBe(true);
	});

	it('lists game plans and the scenarios proven, once each', () => {
		const a = madePlan('hail');
		const b = madePlan('hail');
		const c = madePlan('theft');
		for (const p of [a, b]) p.paragraphs.filter((x) => x.section === 'goals').forEach((g) => (g.pushed = { kind: 'asset', id: 'x' }));
		const plans = { a, b, c, mine: { title: 'Mine', paragraphs: [] } };
		expect(gamePlans(plans, {}, { x: {} }).map((g) => g.id)).toEqual(['a', 'b', 'c']);
		expect(provenIds(plans, {}, { x: {} })).toEqual(['hail']);
	});

	it('a proven scenario is faced stronger, in strength and at the table', () => {
		const run = newRun('paycheck', 'real', 8);
		const before = gradeOf(run, 2, 'hail').have;
		run.proven = ['hail', 'supplier'];
		expect(gradeOf(run, 2, 'hail').have).toBe(before + PROVEN_BONUS);
		expect(riseOf(run, 'theft').proven).toBe(0);
		run.event = 'supplier';
		choose(run, 0); // sit down and negotiate
		expect(run.table?.prep).toBe(3);
	});
});
