import { describe, it, expect } from 'vitest';
import { CAMPAIGNS } from '../data/seed.js';
import { evaluateGate, campaignConditions, campaignGate, triggerConditions, toggleJoin } from './gate.js';

const T = { severity: 3, verifiedInstances: 5, attributionConfidence: 70 };
const NOW = Date.UTC(2026, 11, 9);
const allMet = { severity: 4, verifiedInstances: 9, attributionConfidence: 85, coolingOffEndsAt: NOW - 1 };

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
		const c = campaignConditions(CAMPAIGNS[0], true);
		expect(c[1].met).toBe(true);
		const almost = { evidence: 30, evidenceBar: 30, joined: 499, joinBar: 500 };
		expect(campaignGate(almost).open).toBe(false);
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
	});
	it('refuses unknown campaigns', () => {
		expect(toggleJoin({}, 99, CAMPAIGNS)).toEqual({});
	});
});
