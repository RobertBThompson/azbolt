import { describe, expect, it } from 'vitest';
import { SAMPLE_BOOK as BOOK } from './assets.js';
import { holdingOrgId } from './foundations.js';
import {
	followThroughName,
	kindLabel,
	lifeRuleFromRow,
	lifeRuleRows,
	lifeRuleToRow,
	ruleSpheres
} from './liferules.js';

describe('standing Rules', () => {
	it('labels a must and a must-not', () => {
		expect(kindLabel('do')).toBe('Must');
		expect(kindLabel('dont')).toBe('Must not');
	});

	it('round-trips a Level 1 rule with no ties', () => {
		const row = lifeRuleToRow({ title: 'Pay taxes on time', kind: 'do', orgs: [] }, 'u1');
		expect(row).toMatchObject({ title: 'Pay taxes on time', kind: 'do', organizations: [], owner: 'u1' });
		const back = lifeRuleFromRow({ id: 'r1', ...row, created: '2026-04-15 00:00:00.000Z' });
		expect(back).toMatchObject({ id: 'r1', title: 'Pay taxes on time', kind: 'do', orgs: [], endeavor: null });
	});

	it('is alive in a sphere only through the organizations it is tied to', () => {
		const familyOrg = Object.entries(BOOK.orgs).find(([, o]) => (o.spheres ?? []).includes('family'))?.[0];
		expect(familyOrg).toBeTruthy();
		const unplaced = { title: 'A thought', kind: /** @type {const} */ ('do'), orgs: [], endeavor: null, watch: '', guards: '', notes: '', at: '' };
		expect(ruleSpheres(unplaced, BOOK)).toEqual([]);
		const placed = { ...unplaced, orgs: [/** @type {string} */ (familyOrg)] };
		expect(ruleSpheres(placed, BOOK)).toContain('family');
	});

	it('names the follow-through endeavor from the rule', () => {
		expect(followThroughName('Watch the supplier')).toBe('Follow through: Watch the supplier');
	});

	it('sorts rules by title', () => {
		const rows = lifeRuleRows({
			b: { title: 'Zebra', kind: 'do', orgs: [], endeavor: null, watch: '', guards: '', notes: '', at: '' },
			a: { title: 'Apple', kind: 'dont', orgs: [], endeavor: null, watch: '', guards: '', notes: '', at: '' }
		});
		expect(rows.map((r) => r.id)).toEqual(['a', 'b']);
	});
});

describe('holdingOrgId', () => {
	it('prefers the Chief organization, then the first one', () => {
		expect(holdingOrgId(BOOK)).toBe(BOOK.chief);
		expect(holdingOrgId({ chief: '', orgs: { x: { name: 'First' }, y: { name: 'Second' } } })).toBe('x');
		expect(holdingOrgId({ chief: '', orgs: {} })).toBe('');
	});
});
