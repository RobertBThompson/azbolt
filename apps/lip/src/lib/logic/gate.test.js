import { describe, it, expect } from 'vitest';
import { CAMPAIGNS } from '../data/seed.js';
import {
	evaluateGate,
	campaignConditions,
	campaignGate,
	triggerConditions,
	toggleJoin,
	togglePledge,
	revalidateAct,
	yourPeople
} from './gate.js';

const T = { severity: 3, verifiedInstances: 5, attributionConfidence: 70 };
const NOW = Date.UTC(2026, 11, 9);
const allMet = { severity: 4, verifiedInstances: 9, attributionConfidence: 85, coolingOffEndsAt: NOW - 1 };

// Evidence met, one person short on the people bar.
const oneShort = { evidence: 30, evidenceBar: 30, joined: 499, joinBar: 500 };

describe('evaluateGate — four trigger conditions', () => {
	it('opens only when all four are met', () => {
		expect(evaluateGate(triggerConditions(allMet, T, NOW)).open).toBe(true);
	});
	it.each([
		['severity', { severity: 2 }],
		['instances', { verifiedInstances: 4 }],
		['attribution', { attributionConfidence: 69 }],
		['cooling', { coolingOffEndsAt: NOW + 1 }]
	])('stays closed when %s is unmet, and names it', (id, patch) => {
		const g = evaluateGate(triggerConditions({ ...allMet, ...patch }, T, NOW));
		expect(g.open).toBe(false);
		expect(g.unmet.map((c) => c.id)).toEqual([id]);
	});
	it('treats an empty list as closed', () => {
		expect(evaluateGate([]).open).toBe(false);
	});
	it('accepts only strict true, not truthy values', () => {
		const sneaky = /** @type {any} */ ([{ id: 'a', label: 'a', met: 'yes' }, { id: 'b', label: 'b', met: 1 }]);
		expect(evaluateGate(sneaky).open).toBe(false);
	});
});

describe('campaign gate (the mockup two bars)', () => {
	it('computes Northbay as cleared and Harborline as closed from the bars', () => {
		expect(campaignGate(CAMPAIGNS[0]).open).toBe(true);
		const h = campaignGate(CAMPAIGNS[1]);
		expect(h.open).toBe(false);
		expect(h.unmet.map((c) => c.missing)).toEqual(['1 checked evidence source', '159 more people']);
	});
	it('ignores the static open flag entirely', () => {
		const forged = { ...CAMPAIGNS[1], open: true };
		expect(campaignGate(forged).open).toBe(false);
	});
	it('counts your join on the people bar only for display', () => {
		const c = campaignConditions(CAMPAIGNS[0], false, true);
		expect(c[1].met).toBe(true);
		const almost = { evidence: 30, evidenceBar: 30, joined: 499, joinBar: 500 };
		expect(campaignGate(almost).open).toBe(false);
	});
});

describe('pledges', () => {
	it('count toward the people bar and can open a gate that is one person short', () => {
		expect(campaignGate(oneShort).open).toBe(false);
		expect(campaignGate(oneShort, true).open).toBe(true);
	});
	it('cannot open a gate whose evidence bar is short (Harborline)', () => {
		const h = campaignGate(CAMPAIGNS[1], true);
		expect(h.open).toBe(false);
		expect(h.unmet.map((c) => c.missing)).toEqual(['1 checked evidence source', '158 more people']);
	});
	it('count once even if you also joined', () => {
		expect(yourPeople(true, true)).toBe(1);
		expect(yourPeople(true, false)).toBe(1);
		expect(yourPeople(false, true)).toBe(1);
		expect(yourPeople(false, false)).toBe(0);
	});
	it('toggle on and off on a closed campaign', () => {
		const p = togglePledge({}, 1, CAMPAIGNS);
		expect(p).toEqual({ 1: true });
		expect(togglePledge(p, 1, CAMPAIGNS)).toEqual({});
	});
	it('never create a join', () => {
		/** @type {Record<string, boolean>} */
		const joined = {};
		togglePledge({}, 1, CAMPAIGNS, joined);
		expect(joined).toEqual({});
	});
	it('refuse unknown campaigns', () => {
		expect(togglePledge({}, 42, CAMPAIGNS)).toEqual({});
	});
	it('cannot be withdrawn if that would close a gate you joined through', () => {
		const cps = [oneShort];
		const pledged = { 0: true };
		expect(togglePledge(pledged, 0, cps, { 0: true })).toBe(pledged);
		// Not joined: withdrawing is fine.
		expect(togglePledge(pledged, 0, cps, {})).toEqual({});
	});
});

describe('toggleJoin — no bypass', () => {
	it('joins and leaves an open campaign', () => {
		const j = toggleJoin({}, 0, CAMPAIGNS);
		expect(j).toEqual({ 0: true });
		expect(toggleJoin(j, 0, CAMPAIGNS)).toEqual({});
	});
	it('refuses to join a closed campaign', () => {
		/** @type {Record<string, boolean>} */
		const before = {};
		expect(toggleJoin(before, 1, CAMPAIGNS)).toBe(before);
		expect(toggleJoin(before, 1, CAMPAIGNS, { 1: true })).toBe(before);
	});
	it('lets a pledger join once their pledge has opened the gate', () => {
		const cps = [oneShort];
		expect(toggleJoin({}, 0, cps, {})).toEqual({});
		expect(toggleJoin({}, 0, cps, { 0: true })).toEqual({ 0: true });
	});
	it('refuses unknown campaigns', () => {
		expect(toggleJoin({}, 99, CAMPAIGNS)).toEqual({});
	});
});

describe('revalidateAct — on load', () => {
	it('keeps pledges on closed campaigns and drops joins there', () => {
		expect(revalidateAct({ 1: true }, { 1: true }, CAMPAIGNS)).toEqual({ pledged: { 1: true }, joined: {} });
	});
	it('keeps a join that is open only because of your pledge', () => {
		const cps = [oneShort];
		expect(revalidateAct({ 0: true }, { 0: true }, cps)).toEqual({ pledged: { 0: true }, joined: { 0: true } });
		expect(revalidateAct({}, { 0: true }, cps)).toEqual({ pledged: {}, joined: {} });
	});
	it('drops unknown campaigns and non-true values', () => {
		expect(revalidateAct({ 9: true, 0: 'yes' }, { 9: true, 0: 1 }, CAMPAIGNS)).toEqual({ pledged: {}, joined: {} });
	});
});
