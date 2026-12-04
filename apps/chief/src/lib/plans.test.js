import { reachOf } from './reach.js';
import { describe, expect, it } from 'vitest';
import { SAMPLE_BOOK, orgSpheres } from './assets.js';
import { ENDEAVORS } from './data.js';
import {
	PLAN_SECTIONS,
	nextParagraphId,
	orgsInSphere,
	planFromRow,
	planOrg,
	planToRow,
	movementOf,
	plansIn,
	pushName,
	readParagraphs,
	sectionLabel,
	sphereBranches,
	sphereHome,
	subSpheres
} from './plans.js';

describe('business plans', () => {
	it('starts in two points: a title and a purpose', () => {
		const row = planToRow({ title: ' Yard plan ', purpose: ' Keep it green ', sphere: 'yard' }, (k) => (k === 'yard' ? 's1' : null), 'u1');
		expect(row).toEqual({ title: 'Yard plan', purpose: 'Keep it green', sphere: 's1', owner: 'u1' });
		const plan = planFromRow({ id: 'x', title: 'Yard plan', purpose: 'Keep it green', sphere: 's1', paragraphs: null }, (id) => (id === 's1' ? 'yard' : null));
		expect(plan).toMatchObject({ id: 'x', title: 'Yard plan', sphere: 'yard', org: null, paragraphs: [] });
	});

	it('reads paragraphs defensively and keeps what each became', () => {
		const list = readParagraphs(
			JSON.stringify([
				{ id: 'p1', section: 'goals', text: 'Plant two trees.', pushed: { kind: 'endeavor', id: 'e1' } },
				{ id: 'p2', section: 'nonsense', text: '  ' },
				{ section: 'summary', text: 'A shady yard.', pushed: { kind: 'boat', id: 'z' } },
				'junk'
			])
		);
		expect(list).toHaveLength(2);
		expect(list[0]).toEqual({ id: 'p1', section: 'goals', text: 'Plant two trees.', pushed: { kind: 'endeavor', id: 'e1' } });
		expect(list[1].pushed).toBeNull();
		expect(list[1].section).toBe('summary');
		expect(nextParagraphId(list)).not.toBe('p1');
		expect(sectionLabel('goals')).toBe('Near-term goals');
		expect(PLAN_SECTIONS.map((s) => s.label)).toContain('Who runs it');
	});

	it('names a pushed paragraph by its first sentence', () => {
		expect(pushName('Plant two maples by the fence. Water weekly.')).toBe('Plant two maples by the fence');
		expect(pushName('')).toBe('From the Perfection Plan');
		const long = pushName('Build a raised garden bed along the whole south side of the house with cedar boards and drip lines');
		expect(long.length).toBeLessThanOrEqual(61);
		expect(long.endsWith('…')).toBe(true);
	});

	it('pushes to an organization in the sphere, never the sphere itself', () => {
		const fam = orgsInSphere('family', SAMPLE_BOOK);
		expect(fam.length).toBeGreaterThan(0);
		for (const o of fam) expect(orgSpheres(o, SAMPLE_BOOK)).toContain('family');
		const to = planOrg({ title: 't', purpose: '', sphere: 'family', org: null, paragraphs: [], at: '' }, SAMPLE_BOOK);
		expect(SAMPLE_BOOK.orgs[to]).toBeTruthy();
		const own = planOrg({ title: 't', purpose: '', sphere: 'family', org: fam[0], paragraphs: [], at: '' }, SAMPLE_BOOK);
		expect(own).toBe(fam[0]);
		const none = planOrg({ title: 't', purpose: '', sphere: 'nowhere', org: null, paragraphs: [], at: '' }, SAMPLE_BOOK);
		expect(none).toBe(SAMPLE_BOOK.chief);
	});

	it('lists plans per sphere and sub-spheres under their parent', () => {
		const plans = {
			a: { title: 'Household', purpose: '', sphere: 'household', org: null, paragraphs: [], at: '2026-01-01' },
			b: { title: 'Yard', purpose: '', sphere: 'yard', org: null, paragraphs: [], at: '2026-02-01' }
		};
		expect(plansIn(plans, 'yard').map((p) => p.id)).toEqual(['b']);
		expect(plansIn(plans, 'all').map((p) => p.id)).toEqual(['b', 'a']);
		expect(subSpheres('household', { yard: 'household', 'inside house': 'household', family: '' })).toEqual(['inside house', 'yard']);
	});

	it('gathers a sphere home through its organizations', () => {
		const home = sphereHome('family', { book: SAMPLE_BOOK, endeavors: ENDEAVORS, plans: {}, parents: { yard: 'family' } });
		expect(home.orgs.length).toBeGreaterThan(0);
		expect(home.subs).toEqual(['yard']);
		expect(home.parent).toBeNull();
		expect(home.assets).toContain('family-home');
		for (const e of home.endeavors) expect(e.state).not.toBe('done');
		const empty = sphereHome('nowhere', { book: SAMPLE_BOOK, endeavors: ENDEAVORS, plans: {}, parents: {} });
		expect(empty).toMatchObject({ orgs: [], endeavors: [], assets: [], plans: [], subs: [] });
	});

	it('trees sub-spheres under their parent and filters movement by organization', () => {
		expect(sphereBranches(['household', 'yard', 'inside house', 'career'], { yard: 'household', 'inside house': 'household' }).map((b) => [b.key, b.children.map((c) => c.key)])).toEqual([
			['household', ['yard', 'inside house']],
			['career', []]
		]);
		const home = sphereHome('family', { book: SAMPLE_BOOK, endeavors: ENDEAVORS, plans: {}, parents: {} });
		const one = movementOf(home, 'tn', SAMPLE_BOOK);
		expect(one.assets).toContain('family-home');
		// Its own, and those of organizations it owns part of (step 5).
		expect(
			one.endeavors.every(
				(e) => e.org === 'tn' || reachOf({ cls: 'organization', id: e.org }, 'family', home.book).paths.some((p) => p.org === 'tn')
			)
		).toBe(true);
		const hold = movementOf(home, 'household', SAMPLE_BOOK);
		expect(hold.endeavors.some((e) => e.name === 'Build Family')).toBe(true);
		expect(hold.assets).not.toContain('family-home');
		expect(movementOf(home, 'all', SAMPLE_BOOK).assets).toEqual(home.assets);
	});
});
