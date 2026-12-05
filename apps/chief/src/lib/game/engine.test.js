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

describe("Seattle's twelve", () => {
	const ids = ['repair-service', 'breakdown', 'late-payment', 'flood', 'partner-equipment', 'exclusive', 'overlap', 'growth-strain', 'title-dispute', 'big-contract', 'family-time', 'gift'];

	it('are all there, with their follow-ups', () => {
		const have = new Set(SCENARIOS.map((s) => s.id));
		for (const id of [...ids, 'equipment-dispute', 'locked-in', 'missed-deadline']) expect(have.has(id)).toBe(true);
		expect(new Set(SCENARIOS.map((s) => s.id)).size).toBe(SCENARIOS.length);
	});

	it('a repair service is an early opportunity, not a late one', () => {
		const run = newRun('paycheck', 'real', 2);
		const seen = new Set();
		for (let i = 0; i < 60; i++) {
			run.season = 1 + (i % 8);
			run.seen = {};
			seen.add(draw(run)?.id);
		}
		expect(seen.has('repair-service')).toBe(true);
		run.season = 12;
		for (let i = 0; i < 60; i++) {
			run.seen = {};
			expect(draw(run)?.id).not.toBe('repair-service');
		}
	});

	it('a gift accepted with its conditions written sits with a family organization', () => {
		const run = newRun('paycheck', 'real', 6);
		run.event = 'gift';
		choose(run, 0);
		const fam = run.orgs.find((o) => o.role === 'Family');
		expect(fam).toBeTruthy();
		const gift = run.assets.find((a) => a.name === 'Inherited workshop and tools');
		expect(gift?.org).toBe(fam?.id);
		expect(gift?.worth).toBe(30000);
	});

	it('training someone names a Manager even when nothing has stalled', () => {
		const run = newRun('shop', 'real', 6);
		expect(run.orgs.some((o) => o.id !== 'me' && o.manager)).toBe(false);
		run.event = 'growth-strain';
		choose(run, 0);
		expect(run.orgs.some((o) => o.id !== 'me' && o.manager)).toBe(true);
	});

	it('a handshake on equipment comes back as a dispute', () => {
		const run = newRun('side', 'real', 10);
		run.event = 'partner-equipment';
		choose(run, 1);
		expect(run.queue.map((q) => q.id)).toContain('equipment-dispute');
	});

	it('every negotiation table can reach a deal', async () => {
		const { offer } = await import('./negotiation.js');
		for (const s of SCENARIOS.filter((x) => x.table)) {
			// Try every package; at least one must be accepted without pressure.
			const t = /** @type {NonNullable<typeof s.table>} */ (s.table);
			/** @type {number[][]} */
			let packs = [[]];
			for (const iss of t.issues) packs = packs.flatMap((p) => iss.options.map((_, j) => [...p, j]));
			const ok = packs.some((p) => {
				const run = newRun('shop', 'real', 3);
				run.event = s.id;
				choose(run, s.choices.findIndex((c) => c.negotiate));
				const r = offer(run, p);
				return Boolean(r && 'outcome' in r && r.outcome !== 'walk');
			});
			expect(ok, s.id).toBe(true);
		}
	});
});
