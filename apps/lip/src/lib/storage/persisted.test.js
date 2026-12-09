import { describe, it, expect } from 'vitest';
import { sanitize, readRaw, writeRaw, emptyPersisted } from './persisted.js';
import { ENTITIES, QC_ITEMS, CAMPAIGNS } from '../data/seed.js';

const ctx = { entityIds: ENTITIES.map((e) => e.id), qcCount: QC_ITEMS.length, campaigns: CAMPAIGNS };

describe('sanitize', () => {
	it('keeps valid state', () => {
		const v = { user: { fiscal: -12, social: 4 }, saved: { northbay: true }, verdicts: { 1: 'Too far' }, pledged: { 1: true }, joined: { 0: true } };
		expect(sanitize(v, ctx)).toEqual(v);
	});
	it('older saved state without pledges gets an empty pledge list', () => {
		expect(sanitize({ joined: { 0: true } }, ctx).pledged).toEqual({});
	});
	it('drops a malformed user, so no dot is assumed', () => {
		expect(sanitize({ user: { fiscal: 'x', social: 1 } }, ctx).user).toBeNull();
		expect(sanitize({ user: { fiscal: 500, social: 1 } }, ctx).user).toBeNull();
	});
	it('drops unknown entities, bad verdicts and out-of-range QC items', () => {
		const s = sanitize({ saved: { nope: true }, verdicts: { 0: 'Great', 7: 'Too far' } }, ctx);
		expect(s.saved).toEqual({});
		expect(s.verdicts).toEqual({});
	});
	it('cannot join a closed campaign through storage', () => {
		expect(sanitize({ joined: { 1: true } }, ctx).joined).toEqual({});
	});
	it('keeps a pledge on a closed campaign, and the pledge does not join it', () => {
		const s = sanitize({ pledged: { 1: true } }, ctx);
		expect(s.pledged).toEqual({ 1: true });
		expect(s.joined).toEqual({});
	});
	it('survives garbage', () => {
		expect(sanitize('nope', ctx)).toEqual(emptyPersisted());
	});
});

describe('readRaw / writeRaw', () => {
	it('round-trips through a storage and tolerates a throwing one', () => {
		/** @type {Record<string,string>} */
		const mem = {};
		const store = /** @type {Storage} */ (/** @type {unknown} */ ({ getItem: (/** @type {string} */ k) => mem[k] ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => { mem[k] = v; } }));
		writeRaw(store, emptyPersisted());
		expect(readRaw(store)).toEqual(emptyPersisted());
		const bad = /** @type {Storage} */ (/** @type {unknown} */ ({ getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } }));
		expect(readRaw(bad)).toBeNull();
		expect(() => writeRaw(bad, emptyPersisted())).not.toThrow();
	});
});
