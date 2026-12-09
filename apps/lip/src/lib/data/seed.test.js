import { describe, it, expect } from 'vitest';
import { ENTITIES, QC_ITEMS, THREADS, CAMPAIGNS, MODULES, LABEL_OFFSETS, entityById } from './seed.js';

describe('seed integrity', () => {
	it('has the seven mockup entities with unique ids', () => {
		expect(ENTITIES).toHaveLength(7);
		expect(new Set(ENTITIES.map((e) => e.id)).size).toBe(7);
	});
	it('names Jane Mercer the same way everywhere', () => {
		expect(entityById('jane-mercer')?.sub).toBe('Candidate · U.S. Senate');
		const all = JSON.stringify({ ENTITIES, QC_ITEMS, THREADS, CAMPAIGNS });
		expect(all).not.toMatch(/Mercer[^"]*(House|Governor|Representative)/);
	});
	it('every reference points at a real entity', () => {
		for (const x of [...QC_ITEMS, ...THREADS, ...CAMPAIGNS]) expect(entityById(x.entity)).not.toBeNull();
	});
	it('every entity has evidence to open, so no Evidence button is a dead end', () => {
		for (const e of ENTITIES) {
			expect(e.evidenceItems.length).toBeGreaterThan(0);
			expect(e.issues.length).toBeGreaterThan(0);
		}
	});
	it('every entity has a hand-set label offset', () => {
		for (const e of ENTITIES) expect(LABEL_OFFSETS[e.id]).toBeDefined();
	});
	it('has six Method modules', () => {
		expect(MODULES.map((m) => m.n)).toEqual(['01', '02', '03', '04', '05', '06']);
	});
});
