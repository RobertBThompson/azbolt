import { describe, expect, it } from 'vitest';
import { SCENARIOS } from './scenarios.js';
import { choose, draw, gradeOf, ledger, move, movesFor, newRun, planFrom, riseOf, settle, stagesOf, stalledOrgs } from './engine.js';

describe('Kingdom Trail engine', () => {
	it('starts small, with the ledger read from the start', () => {
		const run = newRun('paycheck', 'real', 42);
		const l = ledger(run);
		expect(l.cash).toBe(3000);
		expect(l.owed).toBe(9000);
		expect(l.net).toBe(3000 + 14000 - 9000);
		expect(Math.round(l.runway * 10) / 10).toBeCloseTo(0.9, 1);
		expect(run.movesLeft).toBe(2);
	});

	it('is replayable: the same seed draws the same seasons', () => {
		const play = () => {
			const run = newRun('shop', 'real', 7);
			const seen = [];
			for (let i = 0; i < 8; i++) {
				const s = draw(run);
				seen.push(s?.id ?? '-');
				if (s) choose(run, 0);
				settle(run);
			}
			return seen;
		};
		expect(play()).toEqual(play());
	});

	it('every scenario is complete, and every follow-up exists', () => {
		const ids = new Set(SCENARIOS.map((s) => s.id));
		for (const s of SCENARIOS) {
			expect(s.choices.length).toBeGreaterThanOrEqual(2);
			expect(s.lesson && s.setup && s.real.plan).toBeTruthy();
			for (const c of s.choices) {
				if (c.negotiate) {
					expect(s.table?.issues.length).toBeGreaterThan(0);
					continue;
				}
				const fx = [c.effects, c.then, c.else].filter(Boolean);
				expect(fx.length).toBeGreaterThan(0);
				for (const e of fx) if (e?.queue) expect(ids.has(e.queue.id)).toBe(true);
			}
		}
	});

	it('organizations come first; assets are then put under them', () => {
		const run = newRun('paycheck', 'real', 1);
		expect(movesFor(run).find((m) => m.id === 'align')?.open).toBe(false);
		move(run, 'form', { role: 'Operating' });
		expect(movesFor(run).find((m) => m.id === 'align')?.open).toBe(true);
		move(run, 'align');
		expect(run.assets.find((a) => a.id === 'truck')?.org).not.toBe('me');
		expect(run.counts).toMatchObject({ formed: 1, aligned: 1 });
		expect(run.movesLeft).toBe(0);
		expect(move(run, 'document')).toMatch(/No moves left/);
	});

	it('rising above a force softens it; pressure always costs standing', () => {
		const run = newRun('paycheck', 'real', 3);
		run.event = 'hail';
		const weak = gradeOf(run, 2);
		run.proof = 100;
		run.coverage = 25;
		run.cash = 20000;
		const strong = gradeOf(run, 2);
		expect(strong.have).toBeGreaterThan(weak.have);
		expect(strong.grade).toBe('neutralized');
		const before = run.cash;
		choose(run, 1); // pay cash: $6,800, halved when neutralized
		expect(before - run.cash).toBe(3400);
		expect(run.counts.overcome).toBe(1);

		run.event = 'supplier';
		const rep = run.reputation;
		choose(run, 3); // demand they hold the price: pressure
		expect(run.reputation).toBe(rep - 1);
		expect(run.journal.at(-1)?.path).toBe('pressure');
	});

	it('an organization that neither becomes nor overcomes stalls', () => {
		const run = newRun('side', 'real', 5);
		expect(stalledOrgs(run)).toHaveLength(0);
		settle(run);
		settle(run);
		expect(stalledOrgs(run)).toHaveLength(1);
		move(run, 'customer');
		expect(stalledOrgs(run)).toHaveLength(0);
	});

	it('names what each of the four stages still needs', () => {
		const run = newRun('land', 'calm', 9);
		const { stages, established } = stagesOf(run);
		expect(stages.map((s) => s.label)).toEqual(['Organizations formed', 'Organizations aligned', 'Assets formed', 'Assets aligned']);
		expect(established).toBe(false);
	});

	it('a played scenario becomes a plan with its tasks', () => {
		const run = newRun('paycheck', 'real', 11);
		run.event = 'bank-details';
		const entry = choose(run, 0);
		const plan = planFrom(/** @type {any} */ (entry));
		expect(plan.title).toBe('Payment check');
		expect(plan.purpose).toMatch(/Never change where money goes/);
		expect(plan.paragraphs.filter((p) => p.section === 'goals')).toHaveLength(2);
		expect(riseOf(run).total).toBeGreaterThan(0);
	});
});

import { mirrorFrom } from './mirror.js';
describe('the mirror start', () => {
	it('copies the book into a separate run, money as cash', () => {
		const m = mirrorFrom();
		expect(m.orgs[0].id).toBe('me');
		expect(m.assets.every((a) => a.id.startsWith('m-'))).toBe(true);
		const run = newRun('mirror', 'real', 1, '', { ...m, inMonthly: 4000, outMonthly: 3000 });
		expect(run.start).toBe('mirror');
		expect(run.cash).toBe(m.cash);
		expect(ledger(run).worth).toBe(m.assets.reduce((n, a) => n + a.worth, 0));
	});
});
