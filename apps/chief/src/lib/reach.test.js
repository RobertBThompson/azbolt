import { describe, expect, it } from 'vitest';
import { bookFromRows } from './rows.js';
import { UNOWNED, countedShare, isOwnOrg, isUnowned, orgView, assetView, reachNote, reachOf, rollUp, sphereSet } from './reach.js';
import { viewEndeavorSpheres, viewTaskSpheres } from './tasks.js';
import { weightOf } from './focus.js';
import { sphereEquity, tokenTotals } from './asset-board.js';
import { dashboard } from './dash.js';

/**
 * Generic: Family with sub-spheres k1..k4 and a separate sphere s. A group
 * divided into 6, owned 1 of 6 each by six people orgs (four in k1..k4,
 * one in s, the chief in fam). The group owns a token asset in full and
 * has a $600 asset; one person owns a $100 asset outright.
 */
function book(groupSpheres = /** @type {string[]} */ ([]), orphan = false) {
	const people = ['k1', 'k2', 'k3', 'k4', 's', 'fam'];
	return bookFromRows(
		{
			spheres: [
				{ id: 'fam', name: 'Fam' },
				{ id: 's', name: 'S' },
				...['k1', 'k2', 'k3', 'k4'].map((id) => ({ id, name: id, parent: 'fam' }))
			],
			organizations: [
				{ id: 'g', name: 'Group', code: 'B', stake_units: 6, spheres: groupSpheres },
				...people.map((sp, i) => ({ id: `p${i + 1}`, name: `P${i + 1}`, code: 'C', spheres: [sp], is_chief: sp === 'fam' }))
			],
			assets: [
				{ id: 'tok', name: 'Goodwill', category: 'equipment', unit: 'tokens' },
				{ id: 'van', name: 'Van', category: 'equipment' },
				{ id: 'bike', name: 'Bike', category: 'equipment' },
				{ id: 'bell', name: 'Bell', category: 'equipment', parent: 'bike' },
				...(orphan ? [{ id: 'lost', name: 'Lost', category: 'equipment' }, { id: 'lostpart', name: 'Part', category: 'equipment', parent: 'lost' }] : [])
			],
			valuations: [
				{ id: 'v1', asset: 'tok', amount_cents: 600, as_of: '2026-11-01 00:00:00.000Z' },
				{ id: 'v2', asset: 'van', amount_cents: 60000, as_of: '2026-11-01 00:00:00.000Z' },
				{ id: 'v3', asset: 'bike', amount_cents: 10000, as_of: '2026-11-01 00:00:00.000Z' },
				...(orphan ? [{ id: 'v4', asset: 'lost', amount_cents: 2185100, as_of: '2026-11-01 00:00:00.000Z' }] : [])
			],
			org_links: people.map((_, i) => ({ id: `l${i}`, from_org: `p${i + 1}`, to_org: 'g', role: 'Owner', units: 1 })),
			asset_links: [
				{ id: 'a1', from_org: 'g', to_asset: 'tok', role: 'Owner', units: 10000 },
				{ id: 'a2', from_org: 'g', to_asset: 'van', role: 'Owner', units: 10000 },
				{ id: 'a3', from_org: 'p2', to_asset: 'bike', role: 'Owner', units: 10000 }
			]
		},
		(id) => id
	);
}

describe('step 5: what a sphere reaches', () => {
	it('a parent sphere includes its sub-spheres, and a record rolls up', () => {
		const b = book();
		expect([...sphereSet('fam', b)].sort()).toEqual(['fam', 'k1', 'k2', 'k3', 'k4']);
		expect(rollUp(['k2'], b).sort()).toEqual(['fam', 'k2']);
		expect(isOwnOrg('p2', 'fam', b)).toBe(true);
		expect(isOwnOrg('p2', 'k1', b)).toBe(false);
	});
	it('reaches through ownership, with the share named', () => {
		const b = book();
		const g = { cls: /** @type {const} */ ('organization'), id: 'g' };
		expect(reachOf(g, 'k2', b).share).toBeCloseTo(1 / 6);
		expect(reachNote(g, 'k2', b)).toBe("through P2's 1/6");
		// The group's asset, one step further: shares multiply (1/6 × all).
		expect(reachNote({ cls: 'asset', id: 'tok' }, 'k2', b)).toBe("through P2's 1/6");
		expect(orgView('g', b).sort()).toEqual(['fam', 'k1', 'k2', 'k3', 'k4', 's']);
		expect(weightOf(assetView('tok', b), 'k2', [])).toBe(1);
	});
	it("a sphere's own things carry no note, and a part goes with its parent", () => {
		const b = book();
		expect(reachNote({ cls: 'asset', id: 'bike' }, 'k2', b)).toBe('');
		expect(reachOf({ cls: 'asset', id: 'bell' }, 'k2', b)).toMatchObject({ share: 1, direct: true });
		expect(weightOf(assetView('bike', b), 'k1', [])).toBe(0);
	});
	it('counts by share inside a sphere, never twice in a roll-up', () => {
		const b = book();
		expect(countedShare('tok', 'k2', b)).toBeCloseTo(1 / 6);
		// Family: the chief and four kids, 5 of 6.
		expect(countedShare('tok', 'fam', b)).toBeCloseTo(5 / 6);
		expect(reachNote({ cls: 'asset', id: 'tok' }, 'fam', b)).toBe('through P1, P2 and 3 more, 5/6 in all');
		expect(countedShare('tok', 'all', b)).toBe(1);
		// A group in Family itself is Family's in full, not 1 + 5/6.
		const own = book(['fam']);
		expect(countedShare('tok', 'fam', own)).toBe(1);
		expect(reachNote({ cls: 'asset', id: 'tok' }, 'fam', own)).toBe('');
		// Kid2's own view still counts by her share.
		expect(countedShare('tok', 'k2', own)).toBeCloseTo(1 / 6);
	});
	it('totals by share, and keeps tokens out of money', () => {
		const b = book();
		const now = new Date(2026, 11, 1);
		const k2 = sphereEquity(['tok', 'van', 'bike'], 'k2', now, b);
		expect(k2.value.total).toBeCloseTo(200);
		expect(tokenTotals(['tok', 'van', 'bike'], 'k2', b)).toEqual([{ unit: 'tokens', total: 1 }]);
		expect(tokenTotals(['tok'], 'all', b)).toEqual([{ unit: 'tokens', total: 6 }]);
		expect(sphereEquity(['tok', 'van', 'bike'], 'all', now, b).value.total).toBe(700);
	});
	it('shows a task where its endeavor shows, and where its doer is', () => {
		const b = book();
		const endeavors = { e1: { org: 'g', name: 'Down Stairs' } };
		const t = { endeavor: 'e1', doneBy: 'p2' };
		expect(viewTaskSpheres(t, endeavors, b)).toContain('k2');
		expect(viewEndeavorSpheres(endeavors.e1, b)).toContain('s');
		const solo = { e2: { org: 'p5', name: 'Mine' } };
		const done = { endeavor: 'e2', doneBy: 'p2' };
		expect(viewTaskSpheres(done, solo, b).sort()).toEqual(['fam', 'k2', 's']);
	});
	it('the Dash counts a sphere by share, tokens apart', () => {
		const b = book();
		const now = new Date(2026, 11, 1);
		const d = dashboard({ book: b, tasks: {}, endeavors: {}, jots: {}, focus: 'k2', overlaps: [], now });
		expect(d.figures.value).toBeCloseTo(200);
		expect(d.figures.tokens).toEqual([{ unit: 'tokens', total: 1 }]);
		const all = dashboard({ book: b, tasks: {}, endeavors: {}, jots: {}, focus: 'all', overlaps: [], now });
		expect(all.figures.value).toBe(700);
		expect(all.figures.tokens).toEqual([{ unit: 'tokens', total: 6 }]);
	});
});

describe('wave 16: assets nobody owns', () => {
	it('an asset with no owner (and no owned parent) is in no sphere, only All', () => {
		const b = book([], true);
		expect(isUnowned('lost', b)).toBe(true);
		expect(isUnowned('lostpart', b)).toBe(true);
		expect(isUnowned('bell', b)).toBe(false);
		expect(isUnowned('van', b)).toBe(false);
		expect(assetView('lost', b)).toEqual([UNOWNED]);
		expect(assetView('lostpart', b)).toEqual([UNOWNED]);
		// Under a sphere it gets no weight (hidden); under All it is shown.
		expect(weightOf(assetView('lost', b), 'fam', [])).toBe(0);
		expect(weightOf(assetView('lost', b), 'all', [])).toBe(1);
		// An owned one still rolls up.
		expect(assetView('bike', b)).not.toContain(UNOWNED);
	});
	it('does not add its value to a sphere row', () => {
		const withIt = book([], true);
		const without = book();
		const total = (/** @type {any} */ b) => dashboard({ book: b, tasks: {}, endeavors: {}, focus: 'fam', overlaps: [], jots: {}, now: new Date(2026, 10, 16) });
		expect(total(without).inFocus?.focused).toBeGreaterThan(0);
		expect(total(withIt).inFocus?.focused).toBe(total(without).inFocus?.focused);
	});
});
