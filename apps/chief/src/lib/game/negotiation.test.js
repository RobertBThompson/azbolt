import { describe, expect, it } from 'vitest';
import { choose, newRun } from './engine.js';
import { offer, prepare, prepMoves, walkAway, weigh } from './negotiation.js';

/** The supplier's table, open. */
function atSupplier() {
	const run = newRun('shop', 'real', 21);
	run.event = 'supplier';
	const i = 0; // "Sit down and negotiate"
	expect(choose(run, i)).toBeNull();
	expect(run.table).toBeTruthy();
	return run;
}

describe('the negotiation table', () => {
	it('hides their reasons until you ask or listen', () => {
		const run = atSupplier();
		expect(run.table?.revealed).toEqual([]);
		prepare(run, 'listen');
		expect(run.table?.revealed).toHaveLength(1);
		expect(run.trust['Supplier']).toBe(1);
		expect(prepMoves(run).find((m) => m.id === 'listen')?.open).toBe(false);
	});

	it('the same offer always gets the same answer', () => {
		const a = atSupplier();
		const b = atSupplier();
		const picks = [1, 2, 1];
		expect(weigh(a, picks)?.accept).toBe(weigh(b, picks)?.accept);
	});

	it('an offer that serves their real interests can be a win-win', () => {
		const run = atSupplier();
		const r = offer(run, [1, 2, 1]); // +10%, 12 months, 15 days
		expect(r && 'outcome' in r ? r.outcome : null).toBe('winwin');
		expect(run.table).toBeNull();
		expect(run.counts.lifted).toBe(1);
		expect(run.journal.at(-1)?.choice).toMatch(/^Negotiated/);
	});

	it('a declined offer says why; three declines end it with no deal', () => {
		const run = atSupplier();
		const low = [3, 0, 0]; // hold the price, nothing in return
		const r1 = offer(run, low);
		expect(r1 && 'declined' in r1).toBe(true);
		offer(run, low);
		const r3 = offer(run, low);
		expect(r3 && 'outcome' in r3 ? r3.outcome : null).toBe('walk');
		expect(run.event).toBeNull();
	});

	it('pressure pushes a deal through and costs trust and standing', () => {
		const run = atSupplier();
		const rep = run.reputation;
		const r = offer(run, [3, 0, 0], { press: true });
		expect(r && 'outcome' in r ? r.outcome : null).toBe('pressure');
		expect(run.trust['Supplier']).toBe(-2);
		expect(run.reputation).toBe(rep - 1);
	});

	it('walking away carries no penalty', () => {
		const run = atSupplier();
		const before = { cash: run.cash, rep: run.reputation };
		walkAway(run);
		expect({ cash: run.cash, rep: run.reputation }).toEqual(before);
	});
});
