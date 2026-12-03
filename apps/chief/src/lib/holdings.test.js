import { describe, expect, it } from 'vitest';
import { bookFromRows, assetLinkTerms, assetToRow, taskFromRow, taskToRow, unitOf } from './rows.js';
import { assetControl, controlOf, controlProblem, ownershipOf, ownershipProblem, ownershipRoom, shareLabel, unitsTotal } from './holdings.js';
import { bookEquity, links, orgWorth, sumValue, valueWithUnit } from './assets.js';
import { openOwnerOrgEdges, orgLoopMessage } from './cycles.js';
import { forBy } from './tasks.js';

/** A generic group divided into 6, owned 1 of 6 by six people orgs. */
function groupBook() {
	const people = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];
	return bookFromRows(
		{
			organizations: [
				{ id: 'g', name: 'Group', code: 'B', stake_units: 6 },
				{ id: 'chief', name: 'Chief', code: 'C', is_chief: true },
				...people.map((id, i) => ({ id, name: `Person ${i + 1}`, code: 'C' }))
			],
			assets: [
				{ id: 'tok', name: 'Goodwill', category: 'equipment', unit: 'tokens' },
				{ id: 'car', name: 'Car', category: 'equipment' }
			],
			valuations: [
				{ id: 'v1', asset: 'tok', amount_cents: 500, as_of: '2026-11-01 00:00:00.000Z' },
				{ id: 'v2', asset: 'car', amount_cents: 1000000, as_of: '2026-11-01 00:00:00.000Z' }
			],
			org_links: [
				...people.map((p, i) => ({ id: `l${i}`, from_org: p, to_org: 'g', role: 'Owner', units: 1 })),
				...people.map((p, i) => ({ id: `c${i}`, from_org: p, to_org: 'g', role: 'Control', units: 0, notes: i ? '' : 'House rules' }))
			],
			asset_links: [
				{ id: 'a1', from_org: 'g', to_asset: 'tok', role: 'Owner', units: 10000 },
				{ id: 'a2', from_org: 'chief', to_asset: 'car', role: 'Owner', units: 10000 },
				{ id: 'a3', from_org: 'chief', to_asset: 'tok', role: 'Control', units: 0 }
			]
		},
		() => null
	);
}

describe('wave 13: ownership', () => {
	it('reads "1 of 6" and normalizes the share for the money math', () => {
		const book = groupBook();
		expect(book.orgShares.find((s) => s.rowId === 'l0')).toMatchObject({ parts: 1, of: 6, units: 10000 / 6 });
		expect(unitsTotal({ cls: 'organization', id: 'g' }, book)).toBe(6);
		expect(unitsTotal({ cls: 'organization', id: 'chief' }, book)).toBeNull();
	});
	it('lists owners and what an organization owns, apart from control', () => {
		const book = groupBook();
		const g = ownershipOf('g', book);
		expect(g.ownedBy).toHaveLength(6);
		expect(g.owns.map((l) => l.owned.id)).toEqual(['tok']);
		expect(ownershipOf('chief', book).owns.map((l) => l.owned.id)).toEqual(['car']);
	});
	it('says the share in words', () => {
		const l0 = links(groupBook()).find((l) => l.id === 'l0');
		expect(shareLabel(/** @type {any} */ (l0))).toBe('1 of 6');
		expect(shareLabel({ units: 2500 })).toBe('25%');
		expect(shareLabel({ units: null })).toBe('share not recorded yet');
	});
	it('refuses an ownership loop, owning itself, and more than is left', () => {
		const book = groupBook();
		expect(ownershipProblem({ from: 'g', held: { cls: 'organization', id: 'p1' } }, book)).toMatch(/This would close a loop: /);
		expect(ownershipProblem({ from: 'g', held: { cls: 'organization', id: 'g' } }, book)).toMatch(/cannot own itself/);
		expect(ownershipProblem({ from: 'chief', held: { cls: 'organization', id: 'g' }, parts: 1, of: 6 }, book)).toMatch(/Only 0 of 6/);
		expect(ownershipProblem({ from: 'chief', held: { cls: 'organization', id: 'g' }, parts: 1, of: 4 }, book)).toMatch(/divided into 6/);
		expect(ownershipProblem({ from: 'p1', held: { cls: 'asset', id: 'car' }, parts: 10, of: 100 }, book)).toMatch(/Only 0 of 100/);
		expect(ownershipProblem({ from: 'p1', held: { cls: 'organization', id: 'chief' } }, book)).toBe('');
		expect(ownershipRoom({ cls: 'organization', id: 'g' }, book)).toMatchObject({ total: 6, left: 0, recorded: true });
	});
	it('counts a raw share out of the held total and clamps it', () => {
		expect(assetLinkTerms({ role: 'Owner', parts: 1 })).toMatchObject({ units: 1 });
		expect(assetLinkTerms({ role: 'Owner', units: 2500 })).toMatchObject({ units: 2500 });
		expect(assetLinkTerms({ role: 'Owner', parts: 5e12 }).units).toBe(1e9);
	});
});

describe('wave 13: control', () => {
	it('is its own link: who decides, with no share', () => {
		const book = groupBook();
		expect(controlOf('g', book).controlledBy).toHaveLength(6);
		expect(controlOf('chief', book).controls.map((r) => r.node.id)).toEqual(['tok']);
		expect(controlOf('g', book).controlledBy.find((r) => r.node.id === 'p1')?.note).toBe('House rules');
		expect(assetLinkTerms({ role: 'Control', parts: 3, note: 'Rules' })).toMatchObject({ role: 'Control', units: 0, notes: 'Rules' });
		// Control does not count toward net worth or ownership.
		expect(orgWorth('chief', new Date(2026, 11, 1), book).value).toBe(10000);
	});
	it('checks control loops apart from ownership loops', () => {
		const book = groupBook();
		// Person 1 owns and controls Group. Group controlling Person 1 closes a loop of control.
		expect(controlProblem({ from: 'g', held: { cls: 'organization', id: 'p1' } }, book)).toMatch(/loop of control/);
		expect(controlProblem({ from: 'p1', held: { cls: 'organization', id: 'g' } }, book)).toMatch(/already controls/);
		expect(controlProblem({ from: 'chief', held: { cls: 'organization', id: 'g' } }, book)).toBe('');
		// Control edges are not ownership edges.
		expect(openOwnerOrgEdges(book)).toHaveLength(6);
		expect(openOwnerOrgEdges(book, 'Control')).toHaveLength(6);
		const onlyControl = bookFromRows(
			{
				organizations: [{ id: 'a', name: 'A', code: 'C' }, { id: 'b', name: 'B', code: 'C' }],
				org_links: [{ id: 'x', from_org: 'a', to_org: 'b', role: 'Control', units: 0 }]
			},
			() => null
		);
		// B may own A even though A controls B: separate chains.
		expect(orgLoopMessage('b', 'a', onlyControl)).toBe('');
		expect(orgLoopMessage('b', 'a', onlyControl, undefined, 'Control')).toBe('This would close a loop of control: B → A → B.');
	});
});

describe('wave 14: control is managing, and carries up a chain', () => {
	const chain = () =>
		bookFromRows(
			{
				organizations: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase(), code: 'B' })),
				assets: [{ id: 'x', name: 'Press', category: 'equipment' }],
				org_links: [
					{ id: '1', from_org: 'a', to_org: 'b', role: 'Control', units: 0 },
					// An old Manager link reads as Control.
					{ id: '2', from_org: 'b', to_org: 'c', role: 'Manager', units: 0, notes: 'runs it' },
					{ id: '3', from_org: 'c', to_org: 'd', role: 'Owner', units: 10000 }
				],
				asset_links: [{ id: '4', from_org: 'c', to_asset: 'x', role: 'Control', units: 0 }]
			},
			() => null
		);
	it('reads the old Manager as Control, in the book and when saving', () => {
		expect(links(chain()).find((l) => l.id === '2')?.role).toBe('Control');
		expect(assetLinkTerms({ role: 'Manager' }).role).toBe('Control');
	});
	it('A controls B and B controls C, so A has a say over C, through B', () => {
		const c = controlOf('c', chain());
		expect(c.controlledBy.map((r) => [r.node.id, r.direct, r.via])).toEqual([
			['b', true, []],
			['a', false, ['B']]
		]);
		const a = controlOf('a', chain());
		expect(a.controls.map((r) => [r.node.id, r.direct, r.via])).toEqual([
			['b', true, []],
			['c', false, ['B']],
			['x', false, ['B', 'C']]
		]);
		// Ownership of D is not control of D.
		expect(a.controls.some((r) => r.node.id === 'd')).toBe(false);
	});
	it('shows who has a say over an asset, up the chain', () => {
		expect(assetControl('x', chain()).map((r) => [r.node.id, r.direct, r.via])).toEqual([
			['c', true, []],
			['b', false, ['C']],
			['a', false, ['B', 'C']]
		]);
	});
	it('still refuses a loop along the chain, and not for ownership', () => {
		const book = chain();
		expect(controlProblem({ from: 'c', held: { cls: 'organization', id: 'a' } }, book)).toMatch(/loop of control: C → A → B → C|loop of control/);
		expect(ownershipProblem({ from: 'c', held: { cls: 'organization', id: 'a' } }, book)).toBe('');
	});
});

describe('wave 13: asset units', () => {
	it('defaults to US dollars and writes the unit back', () => {
		expect(unitOf('')).toBe('usd');
		expect(unitOf('tokens')).toBe('tokens');
		expect(assetToRow({ name: 'x', category: 'equipment', unit: 'tokens' }).unit).toBe('tokens');
		expect(assetToRow({ name: 'x', category: 'equipment', unit: 'usd' }).unit).toBe('');
		expect(assetToRow({ name: 'x', category: 'equipment' }).unit).toBeUndefined();
	});
	it('never adds tokens to the money totals', () => {
		const book = groupBook();
		const now = new Date(2026, 11, 1);
		expect(book.assets.tok.unit).toBe('tokens');
		expect(valueWithUnit(book.assets.tok)).toBe('5 tokens');
		expect(sumValue(['tok', 'car'].map((id) => book.assets[id])).total).toBe(10000);
		expect(bookEquity(now, book).equity).toBe(10000);
		expect(orgWorth('g', now, book).value).toBe(0);
	});
});

describe('wave 13: done by', () => {
	it('reads and writes the organization that does a task', () => {
		const t = taskFromRow({ id: 't', name: 'Sweep', organization: 'g', done_by: 'p2', state: 'now' });
		expect(t.doneBy).toBe('p2');
		expect(taskToRow({ ...t, doneBy: null }).done_by).toBe('');
		expect(taskToRow(t).done_by).toBe('p2');
	});
	it('says "for … · by …" only when they differ', () => {
		const orgs = { g: { name: 'Group' }, p2: { name: 'Person 2' } };
		const t = /** @type {any} */ ({ name: 'Sweep', org: 'g', doneBy: 'p2' });
		expect(forBy(t, {}, orgs)).toBe('for Group · by Person 2');
		expect(forBy({ ...t, doneBy: 'g' }, {}, orgs)).toBe('');
		expect(forBy({ ...t, doneBy: null }, {}, orgs)).toBe('');
	});
});
