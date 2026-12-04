import { describe, expect, it } from 'vitest';
import { SAMPLE_BOOK, stageOf, isHeld, events, bookEquity } from './assets.js';
import { SAMPLE_OVERLAPS, focusView } from './focus.js';
import { groupByEndeavor } from './tasks.js';
import {
	FOCUS_VIEWS,
	assetsInStage,
	assetHomeList,
	holderOf,
	recentChanges,
	workOn,
	workHint,
	tasksForAssets
} from './asset-board.js';

describe('asset stages', () => {
	it('treats let-go and Done as not held', () => {
		expect(stageOf(SAMPLE_BOOK.assets['office-printer'])).toBe('done');
		expect(isHeld(SAMPLE_BOOK.assets['office-printer'])).toBe(false);
		expect(stageOf(SAMPLE_BOOK.assets['family-home'])).toBe('now');
		expect(stageOf(SAMPLE_BOOK.assets['storage-racking'])).toBe('soon');
		expect(stageOf(SAMPLE_BOOK.assets['upright-piano'])).toBe('later');
	});

	it('keeps Done assets out of totals', () => {
		const onlyPrinter = bookEquity(new Date(), SAMPLE_BOOK, ['office-printer']);
		expect(onlyPrinter.value.total).toBe(0);
		expect(assetsInStage(SAMPLE_BOOK, 'done')).toContain('office-printer');
		expect(assetsInStage(SAMPLE_BOOK, 'now')).not.toContain('office-printer');
	});
});

describe('asset board', () => {
	it('has four plain views', () => {
		expect(FOCUS_VIEWS.map((v) => v.key)).toEqual(['changes', 'tasks', 'stage', 'assets']);
		expect(FOCUS_VIEWS[0].label).toBe('Recent changes');
		for (const v of FOCUS_VIEWS) expect(v.empty.length).toBeGreaterThan(20);
	});

	it('derives status events from valuations, stages and loans', () => {
		const now = events('family-home');
		expect(now.some((e) => e.type === 'Re-valued' || e.type === 'Acquired')).toBe(true);
		const staged = events('storage-racking');
		expect(staged.some((e) => e.type === 'Stage changed')).toBe(true);
	});

	it('ties tasks to assets and ranks work by impact', () => {
		const ids = ['family-home', 'storage-racking'];
		/** @type {any} */
		const tasks = {
			'house-value': {
				name: 'Review the house value',
				when: 'This week',
				who: 'You',
				endeavor: 'build-family',
				tags: [],
				state: 'now',
				waitingOn: null,
				effort: 'low',
				impact: 'high',
				asset: 'family-home'
			},
			other: {
				name: 'Unrelated',
				when: '',
				who: 'You',
				endeavor: '',
				tags: [],
				state: 'now',
				waitingOn: null
			}
		};
		const tied = tasksForAssets(ids, tasks, SAMPLE_BOOK);
		expect(tied.map((t) => t.id)).toContain('house-value');
		expect(tied.map((t) => t.id)).not.toContain('other');
		const ranked = workOn(ids, tasks, SAMPLE_BOOK);
		expect(ranked[0].id).toBe('house-value');
		expect(ranked.filter((t) => t.id === 'house-value')).toHaveLength(1);
		expect(workHint(tasks['house-value'])).toBe('Effort low · Impact high');
		expect(workHint({} )).toBe('');
	});

	it('folds completed asset work into recent changes', () => {
		const ids = ['family-home'];
		/** @type {any} */
		const tasks = {
			'done-house': {
				name: 'Kitchen remodel',
				when: 'Last month',
				who: 'You',
				endeavor: 'build-family',
				tags: [],
				state: 'done',
				waitingOn: null,
				asset: 'family-home'
			}
		};
		const rows = recentChanges(ids, tasks, new Date(2026, 10, 13), SAMPLE_BOOK);
		expect(rows.some((r) => r.kind === 'task' && r.line === 'Kitchen remodel completed')).toBe(true);
		expect(rows.some((r) => r.kind === 'event' && /Family home/i.test(r.line))).toBe(true);
	});
});

describe('groupByEndeavor', () => {
	it('puts the Build endeavor for the focused sphere first', () => {
		/** @type {any} */
		const tasks = [
			{ id: 't1', name: 'A', when: '', who: 'You', endeavor: 'website', tags: [], state: 'now', waitingOn: null },
			{ id: 't2', name: 'B', when: '', who: 'You', endeavor: 'build-family', tags: [], state: 'now', waitingOn: null }
		];
		const endeavors = {
			website: { name: 'Website launch', sphere: 'business' },
			'build-family': { name: 'Build Family', sphere: 'family' }
		};
		const groups = groupByEndeavor(tasks, endeavors, { sphere: 'family', names: ['Build Family'] });
		expect(groups[0].id).toBe('build-family');
		expect(groups[0].tasks.map((t) => t.id)).toEqual(['t2']);
	});

	it('shows no empty endeavor for the focused sphere (wave 16): groups are there for their tasks', () => {
		/** @type {any} */
		const tasks = [
			{ id: 't1', name: 'A', when: '', who: 'You', endeavor: 'website', tags: [], state: 'now', waitingOn: null }
		];
		const endeavors = {
			website: { name: 'Website launch', sphere: 'business' },
			'build-family': { name: 'Build Family', sphere: 'family' }
		};
		const family = groupByEndeavor(tasks, endeavors, { sphere: 'family' });
		expect(family.map((g) => g.id)).toEqual(['website']);
		const all = groupByEndeavor(tasks, endeavors, { sphere: '' });
		expect(all.map((g) => g.id)).toEqual(['website']);
	});
});

describe('Asset home list', () => {
	const now = new Date(2026, 3, 15);

	it('lists Now assets in the sphere first, and hides other spheres', () => {
		const all = assetHomeList(SAMPLE_BOOK, {}, { stage: 'now', sphere: 'all', overlaps: SAMPLE_OVERLAPS, now, focusView });
		expect(all.listed.length).toBeGreaterThan(0);
		for (const id of all.listed) expect(stageOf(SAMPLE_BOOK.assets[id])).toBe('now');
		expect(all.emptySphere).toBe(false);

		const family = assetHomeList(SAMPLE_BOOK, {}, { stage: 'now', sphere: 'family', overlaps: [], now, focusView });
		expect(family.listed.length).toBeLessThanOrEqual(all.listed.length);
		expect(family.hidden).toBeGreaterThan(0);
	});

	it('keeps Soon, Later and Done behind the stage filter', () => {
		const soon = assetHomeList(SAMPLE_BOOK, {}, { stage: 'soon', sphere: 'all', overlaps: SAMPLE_OVERLAPS, now, focusView });
		expect(soon.listed).toContain('storage-racking');
		expect(soon.listed.every((id) => stageOf(SAMPLE_BOOK.assets[id]) === 'soon')).toBe(true);
		const done = assetHomeList(SAMPLE_BOOK, {}, { stage: 'done', sphere: 'all', overlaps: SAMPLE_OVERLAPS, now, focusView });
		expect(done.listed).toContain('office-printer');
		expect(soon.stageCounts.now).toBeGreaterThan(0);
		expect(soon.stageCounts.soon).toBeGreaterThan(0);
	});

	it('ranks Now, Soon, Later in one list, with Done kept apart', () => {
		const r = assetHomeList(SAMPLE_BOOK, {}, { stage: 'ranked', sphere: 'all', overlaps: SAMPLE_OVERLAPS, now, focusView });
		const ranks = r.listed.map((id) => ['now', 'soon', 'later'].indexOf(stageOf(SAMPLE_BOOK.assets[id])));
		expect(ranks.every((x) => x >= 0)).toBe(true);
		expect([...ranks].sort((a, b) => a - b)).toEqual(ranks);
		expect(r.listed).toContain('storage-racking');
		expect(r.listed).not.toContain('office-printer');
		expect(r.done).toContain('office-printer');
	});

	it('returns no open tasks when none are tied, and tasks when they are', () => {
		const none = assetHomeList(SAMPLE_BOOK, {}, { stage: 'now', sphere: 'all', overlaps: SAMPLE_OVERLAPS, now, focusView });
		expect(none.todo).toEqual([]);
		/** @type {any} */
		const tasks = {
			'house-value': {
				name: 'Review the house value',
				when: 'This week',
				who: 'You',
				endeavor: '',
				tags: [],
				state: 'now',
				waitingOn: null,
				asset: 'family-home'
			}
		};
		const withWork = assetHomeList(SAMPLE_BOOK, tasks, { stage: 'later', sphere: 'all', overlaps: SAMPLE_OVERLAPS, now, focusView });
		// Follow-up stays visible even when the list is on Later.
		expect(withWork.todo.some((t) => t.id === 'house-value')).toBe(true);
		expect(withWork.listed).not.toContain('family-home');
	});

	it('names the holding organization for a placed asset', () => {
		const held = holderOf('family-home', SAMPLE_BOOK);
		expect(held?.name).toBeTruthy();
		expect(held?.href).toMatch(/^\/organizations\//);
		expect(holderOf('no-such-asset', SAMPLE_BOOK)).toBeNull();
	});

	it('is empty when the book has no assets', () => {
		/** @type {any} */
		const empty = { assets: {}, orgs: {}, categories: SAMPLE_BOOK.categories, chief: '' };
		const home = assetHomeList(empty, {}, { stage: 'now', sphere: 'all', overlaps: [], now, focusView });
		expect(home.listed).toEqual([]);
		expect(home.emptySphere).toBe(true);
		expect(home.todo).toEqual([]);
		expect(home.recent).toEqual([]);
	});
});
