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

import { CAMPAIGNS } from './campaigns.js';
import { LEVELS, campaignResult, lengthOf, levelsOf, newCampaign, turnLabel } from './engine.js';
import { offer } from './negotiation.js';

describe('Sphere levels', () => {
	it('starts below level 1, and the first gates are named', () => {
		const run = newRun('paycheck', 'real', 1);
		const lv = levelsOf(run);
		expect(lv.reached).toBe(0);
		expect(lv.next?.name).toBe('Homestead');
		expect(LEVELS.map((x) => x.name)).toEqual(['Homestead', 'Trade', 'Enterprise', 'Domain', 'Kingdom']);
	});

	it('a level is reached in order, and once reached it stays', () => {
		const run = newRun('paycheck', 'real', 1);
		run.cash = 20000;
		move(run, 'form', { role: 'Operating' });
		move(run, 'align');
		expect(levelsOf(run).reached).toBe(1);
		settle(run);
		expect(run.level).toBe(1);
		run.cash = -500; // a hard season
		expect(levelsOf(run).reached).toBe(1);
	});

	it('Domain and Kingdom need their own moves: a holding organization and a successor', () => {
		const run = newRun('shop', 'real', 2);
		run.cash = 50000;
		run.movesLeft = 99;
		move(run, 'form', { role: 'Holding' });
		expect(movesFor(run).find((m) => m.id === 'nest')?.open).toBe(true);
		move(run, 'nest');
		expect(run.orgs.find((o) => o.id === 'llc')?.parent).toBeTruthy();
		const gate = levelsOf(run).levels[3].gates[0];
		expect(gate.done).toBe(true);
		move(run, 'succession');
		expect(run.flags.succession).toBe(true);
		expect(levelsOf(run).levels[4].gates.at(-1)?.done).toBe(true);
		expect(movesFor(run).find((m) => m.id === 'succession')?.open).toBe(false);
	});

	it('coming through a severity-4 force, and a win-win, open their gates', () => {
		const run = newRun('shop', 'real', 2);
		run.event = 'lawsuit';
		choose(run, 2); // weak: settle fast
		expect(run.journal.at(-1)?.grade).toBe('hit');
		expect(Boolean(run.flags.survived4)).toBe(false);
		Object.assign(run, { proof: 100, coverage: 25, cash: 60000, allies: 3, reputation: 10 });
		run.event = 'lawsuit';
		choose(run, 0);
		expect(run.flags.survived4).toBe(true);
		run.event = 'supplier';
		choose(run, 0);
		offer(run, [1, 2, 1]);
		expect(run.flags.winwin).toBe(true);
	});
});

describe('the campaign: Build a dependable service', () => {
	it('tells the same story to everyone, turn by turn', () => {
		const run = newCampaign('dependable', 'real', 5);
		expect(lengthOf(run)).toBe(7);
		expect(turnLabel(run)).toBe('Week 1');
		const seen = [];
		while (!run.ended) {
			const s = draw(run);
			seen.push(s?.id);
			if (s) {
				const i = s.choices.findIndex((c) => c.path === 'strong');
				choose(run, i >= 0 ? i : 0);
				if (run.table) offer(run, s.table?.issues.map(() => 1) ?? []);
			}
			settle(run);
		}
		expect(seen).toEqual(CAMPAIGNS.dependable.turns.map((t) => t.event));
	});

	it('its scenarios never turn up on the trail', () => {
		const run = newRun('paycheck', 'real', 9);
		for (let i = 0; i < 200; i++) {
			run.season = 1 + (i % 20);
			run.seen = {};
			expect(draw(run)?.id ?? '').not.toMatch(/^c-/);
		}
	});

	it('a week closes a week of books, not a season', () => {
		const run = newCampaign('dependable', 'real', 5);
		run.inMonthly = 1000;
		const before = run.cash;
		settle(run);
		expect(run.cash - before).toBe(Math.round((1000 - 120) * 0.25));
	});

	it('a careful, honest play succeeds; pressure does not, whatever the cash', () => {
		const play = (/** @type {boolean} */ pressure) => {
			const run = newCampaign('dependable', 'real', 5);
			while (!run.ended) {
				const s = draw(run);
				if (s) {
					const p = s.choices.findIndex((c) => c.path === 'pressure');
					const strong = s.choices.findIndex((c) => c.path === 'strong');
					if (pressure && p >= 0) choose(run, p);
					else if (s.table) {
						choose(run, s.choices.findIndex((c) => c.negotiate));
						offer(run, s.table.issues.map((iss) => iss.options.reduce((b, o, j) => (o.them + o.you > iss.options[b].them + iss.options[b].you ? j : b), 0)));
					} else choose(run, pressure && p >= 0 ? p : strong >= 0 ? strong : 0);
					if (run.table) offer(run, s.table?.issues.map(() => 1) ?? []);
				}
				if (run.movesLeft) move(run, 'customer');
				settle(run);
			}
			return campaignResult(run);
		};
		const honest = play(false);
		expect(honest.met).toBe(true);
		expect(['dependable', 'cooperative']).toContain(honest.outcome);
		const pushy = play(true);
		expect(pushy.dims.find((d) => d.key === 'reliable')?.done).toBe(false);
		expect(pushy.outcome).toBe('not-yet');
	});
});
