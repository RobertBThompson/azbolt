import { beforeEach, describe, expect, it } from 'vitest';
import { alreadySaved, hold, isNetwork, newRecordId, release, waiting } from './outbox.js';

/** A small stand-in for the browser's storage. */
const store = new Map();
globalThis.localStorage = /** @type {any} */ ({
	getItem: (/** @type {string} */ k) => store.get(k) ?? null,
	setItem: (/** @type {string} */ k, /** @type {string} */ v) => store.set(k, v),
	removeItem: (/** @type {string} */ k) => store.delete(k)
});

describe('outbox', () => {
	beforeEach(() => store.clear());

	it('makes ids in the server form', () => {
		const id = newRecordId();
		expect(id).toMatch(/^[a-z0-9]{15}$/);
		expect(newRecordId()).not.toBe(id);
	});

	it('keeps throws per account until released', () => {
		hold('a', { id: 'x1', text: 'one', at: '2026-12-08' });
		hold('a', { id: 'x2', text: 'two', at: '2026-12-08' });
		hold('b', { id: 'y1', text: 'other', at: '2026-12-08' });
		expect(waiting('a').map((w) => w.text)).toEqual(['one', 'two']);
		release('a', 'x1');
		expect(waiting('a').map((w) => w.id)).toEqual(['x2']);
		expect(waiting('b')).toHaveLength(1);
		release('a', 'x2');
		expect(store.has('chief.outbox.v1:a')).toBe(false);
	});

	it('holding the same id twice keeps one', () => {
		hold('a', { id: 'x1', text: 'one', at: '' });
		hold('a', { id: 'x1', text: 'one', at: '' });
		expect(waiting('a')).toHaveLength(1);
	});

	it('tells the network from a refusal, and a repeat from a refusal', () => {
		expect(isNetwork({ status: 0 })).toBe(true);
		expect(isNetwork({ status: 0, isAbort: true })).toBe(false);
		expect(alreadySaved({ status: 400, response: { data: { id: { code: 'validation_not_unique' } } } })).toBe(true);
		expect(alreadySaved({ status: 400, response: { data: { text: { code: 'validation_required' } } } })).toBe(false);
	});
});
