import { describe, expect, it } from 'vitest';
import {
	TASK_STATES,
	isWaiting,
	stateCounts,
	stateOf,
	taskRows,
	tasksIn,
	waitingLine,
	waitingTasks,
	withEndeavor,
	findDefaultEndeavor,
	withState,
	withWaiting,
	taskOrg,
	taskSpheres,
	endeavorRows,
	endeavorSpheres,
	sortByOrgName,
	endeavorStateOf,
	endeavorStatus,
	moveTasksWith
} from './tasks.js';
import { ENDEAVORS, TASKS } from './data.js';
import { SAMPLE_BOOK, assetSpheres, orgSpheres } from './assets.js';

/** @param {Partial<import('./tasks.js').Task>} over @returns {import('./tasks.js').Task} */
const task = (over) => ({
	name: 'Thing',
	when: '',
	who: '',
	endeavor: '',
	tags: [],
	state: 'now',
	waitingOn: null,
	...over
});

describe('task states (decision 8)', () => {
	it('are Now, Soon, Later and Done, in that order', () => {
		expect(TASK_STATES.map((s) => s.label)).toEqual(['Now', 'Soon', 'Later', 'Done']);
	});
	it('an unknown state reads as Now', () => {
		expect(stateOf({ state: 'in progress' })).toBe('now');
		expect(stateOf({})).toBe('now');
	});
	it('waiting is a tag on any state, not a state', () => {
		const rows = taskRows({
			a: task({ state: 'now', waitingOn: { what: 'Daniel' } }),
			b: task({ state: 'later', waitingOn: { what: 'the bank' } }),
			c: task({ state: 'now' }),
			d: task({ state: 'done' })
		});
		expect(tasksIn(rows, 'now').map((t) => t.id)).toEqual(['a', 'c']);
		expect(tasksIn(rows, 'now', { waiting: true }).map((t) => t.id)).toEqual(['a']);
		expect(waitingTasks(rows).map((t) => t.id)).toEqual(['a', 'b']);
		expect(stateCounts(rows)).toEqual({ now: 2, soon: 0, later: 1, done: 1, waiting: 2 });
	});
	it('a blank waiting tag is not waiting', () => {
		expect(isWaiting(task({ waitingOn: { what: '  ' } }))).toBe(false);
		expect(waitingLine(task({ waitingOn: { what: ' Daniel ' } }))).toBe('Waiting on Daniel');
		expect(waitingLine(task({}))).toBe('');
	});
	it('moving a task keeps its tag, except that Done is waiting on nobody', () => {
		const t = task({ state: 'now', waitingOn: { what: 'Daniel' } });
		expect(withState(t, 'soon').waitingOn).toEqual({ what: 'Daniel' });
		expect(withState(t, 'done').waitingOn).toBeNull();
		expect(() => withState(t, /** @type {any} */ ('waiting'))).toThrow();
		expect(t.state).toBe('now');
	});
	it('setting or clearing the tag leaves the state alone', () => {
		const t = task({ state: 'later' });
		const w = withWaiting(t, 'June', 'june');
		expect(w).toMatchObject({ state: 'later', waitingOn: { what: 'June', person: 'june' } });
		expect(withWaiting(w, '').waitingOn).toBeNull();
	});
	it('every sample task has a real state', () => {
		for (const t of Object.values(TASKS)) expect(TASK_STATES.map((s) => s.key)).toContain(t.state);
		expect(stateCounts(taskRows(TASKS)).waiting).toBe(2);
	});
});

describe('where a task belongs (decision 16)', () => {
	const ends = { e1: { org: 'azbolt' } };
	it("a task with an endeavor is in the endeavor's organization", () => {
		expect(taskOrg({ org: 'ward', endeavor: 'e1' }, ends)).toBe('azbolt');
		expect(withEndeavor(task({ org: 'ward', endeavor: 'e1' }), ends).org).toBe('azbolt');
		expect(taskOrg({ org: 'ward', endeavor: '' }, ends)).toBe('ward');
		expect(taskOrg({ endeavor: 'gone' }, ends)).toBeNull();
	});
	it("its spheres are its organization's", () => {
		expect(taskSpheres({ endeavor: 'website' }, ENDEAVORS, SAMPLE_BOOK)).toEqual(['business', 'career']);
		expect(taskSpheres({ org: 'ward', endeavor: '' }, ENDEAVORS, SAMPLE_BOOK)).toEqual(['church']);
		expect(taskSpheres({ endeavor: '' }, ENDEAVORS, SAMPLE_BOOK)).toEqual([]);
	});
	it('every sample task is placed, and an endeavor task agrees with its endeavor', () => {
		for (const t of Object.values(TASKS)) {
			expect(t.org).toBeTruthy();
			if (t.endeavor) expect(t.org).toBe(ENDEAVORS[t.endeavor].org);
		}
	});
	it('endeavors list by organization; an unknown state is Now', () => {
		expect(endeavorRows(ENDEAVORS, 'azbolt').map((e) => e.id)).toEqual(expect.arrayContaining(['website', 'build', 'build-business']));
		expect(endeavorStateOf('weird')).toBe('now');
		expect(endeavorStateOf('later')).toBe('later');
	});
	it('endeavor stages match tasks and assets: Next is Soon, Someday is Later', () => {
		expect(endeavorStateOf('next')).toBe('soon');
		expect(endeavorStateOf('someday')).toBe('later');
		expect(endeavorStateOf('done')).toBe('done');
		expect(endeavorStateOf('soon')).toBe('soon');
	});
});

describe('spheres come through organizations (decision 16)', () => {
	const book = {
		...SAMPLE_BOOK,
		orgs: {
			top: { name: 'Top', spheres: ['family'] },
			mid: { name: 'Mid', spheres: [], controlledBy: null },
			low: { name: 'Low', spheres: [], controlledBy: 'mid' }
		},
		orgShares: [{ owner: 'top', owned: 'mid', role: /** @type {const} */ ('Owner'), units: 10000, startValue: null, since: '', claims: 0 }],
		assetLinks: []
	};
	it("an organization with none of its own takes its holders', one step only", () => {
		expect(orgSpheres('top', book)).toEqual(['family']);
		expect(orgSpheres('mid', book)).toEqual(['family']);
		// Two steps up is too far: a sphere is never more than two links away.
		expect(orgSpheres('low', book)).toEqual([]);
	});
	it("an asset is in its owners' spheres", () => {
		expect(assetSpheres('family-home', SAMPLE_BOOK)).toEqual(['family', 'business']);
		expect(assetSpheres('delivery-van', SAMPLE_BOOK)).toEqual(['business', 'career']);
	});
});

describe('how an endeavor is going (decision 20)', () => {
	/** @type {import('./tasks.js').Endeavor} */
	const e = { name: 'Launch', org: 'a', state: 'now', outcome: '', progress: 0, milestones: '', next: '', owner: '', due: '', stats: [] };
	/** @param {string} name @param {import('./tasks.js').TaskState} state @param {string[]} [tags] */
	const task = (name, state, tags = []) => ({ name, when: 'Soon', who: 'You', endeavor: 'e', tags, state, waitingOn: null, org: 'a', person: null });
	const tasks = {
		t1: task('Write copy', 'done'),
		t2: task('Later thing', 'later'),
		t3: task('Approve homepage', 'now', ['High priority']),
		t4: task('Other', 'now'),
		x: { ...task('Not ours', 'now'), endeavor: 'other' }
	};
	it('with no milestones, progress is its tasks done', () => {
		const how = endeavorStatus('e', e, tasks, {});
		expect(how.progress).toBe(0.25);
		expect(how.label).toBe('1 of 4 tasks done');
		expect(how).toMatchObject({ next: 'Approve homepage', nextTask: 't3', open: 3 });
	});
	it('with milestones, progress is milestones done; next is still the first open task', () => {
		const ms = {
			m1: { endeavor: 'e', title: 'B', done: true, sort: 2 },
			m2: { endeavor: 'e', title: 'A', done: false, sort: 1 },
			m3: { endeavor: 'other', title: 'Z', done: true, sort: 1 }
		};
		const how = endeavorStatus('e', e, tasks, ms);
		expect(how.progress).toBe(0.5);
		expect(how.label).toBe('1 of 2 milestones');
		expect(how.steps.map((m) => m.title)).toEqual(['A', 'B']);
		expect(how.next).toBe('Approve homepage');
		expect(endeavorStatus('e', e, {}, ms)).toMatchObject({ next: 'A', nextMeta: 'Next milestone', nextTask: null });
	});
	it('nothing yet is not started; done is done; the sample keeps its words', () => {
		expect(endeavorStatus('e', e, {}, {})).toMatchObject({ progress: 0, label: 'Not started', next: '' });
		expect(endeavorStatus('e', { ...e, state: 'done' }, tasks, {}).progress).toBe(1);
		expect(endeavorStatus('website', ENDEAVORS.website, TASKS, {})).toMatchObject({ progress: 0.68, label: '8 of 12 milestones', next: 'Approve homepage' });
	});
});

describe('an endeavor that moves takes its tasks (decision 17)', () => {
	it('moves only its own tasks, and says which', () => {
		const { tasks, moved } = moveTasksWith(TASKS, 'website', 'ame');
		expect(moved.sort()).toEqual(Object.entries(TASKS).filter(([, t]) => t.endeavor === 'website').map(([id]) => id).sort());
		for (const id of moved) expect(tasks[id].org).toBe('ame');
		expect(tasks['bench-plans'].org).toBe(TASKS['bench-plans'].org);
		expect(TASKS.carmen.org).toBe('azbolt');
	});
});

describe('endeavor list: sphere filter and org sort', () => {
	/** @type {any} */
	const book = {
		orgs: {
			household: { name: 'Household', spheres: ['family'] },
			azbolt: { name: 'Azbolt', spheres: ['business'] },
			ward: { name: 'Ward', spheres: ['church'] }
		}
	};
	/** @type {any} */
	const endeavors = {
		b: { name: 'Build Business', org: 'azbolt', state: 'now', sphere: 'business' },
		f: { name: 'Build Family', org: 'household', state: 'now', sphere: 'family' },
		c: { name: 'Service rota', org: 'ward', state: 'now', sphere: 'church' }
	};

	it('reads an endeavor\'s spheres through its organization', () => {
		expect(endeavorSpheres(endeavors.f, book)).toEqual(['family']);
		expect(endeavorSpheres({ org: 'azbolt', sphere: 'career' }, book).sort()).toEqual(['business', 'career']);
	});

	it('the sphere filter keeps only endeavors in that sphere', () => {
		const rows = endeavorRows(endeavors);
		const family = rows.filter((e) => endeavorSpheres(e, book).includes('family')).map((e) => e.id);
		expect(family).toEqual(['f']);
		expect(rows.filter((e) => endeavorSpheres(e, book).includes('business')).map((e) => e.id)).toEqual(['b']);
	});

	it('sorts by organization name, then the endeavor name', () => {
		const names = sortByOrgName(endeavorRows(endeavors), book.orgs).map((e) => `${book.orgs[e.org].name}:${e.name}`);
		expect(names).toEqual(['Azbolt:Build Business', 'Household:Build Family', 'Ward:Service rota']);
	});
});

describe('findDefaultEndeavor', () => {
	const e = (/** @type {any} */ x) => ({ name: '', org: 'o1', state: 'now', outcome: '', progress: 0, milestones: '', next: '', owner: '', due: '', stats: [], ...x });
	it('finds the marked default first, then a General by name, never another organization’s', () => {
		const list = { a: e({ name: 'Paint' }), b: e({ name: 'General · Home' }), c: e({ name: 'x', isDefault: true }), d: e({ org: 'o2', isDefault: true }) };
		expect(findDefaultEndeavor(list, 'o1', 'General · Home')).toBe('c');
		expect(findDefaultEndeavor({ a: list.a, b: list.b }, 'o1', 'General · Home')).toBe('b');
		expect(findDefaultEndeavor({ a: list.a, d: list.d }, 'o1', 'General · Home')).toBeNull();
	});
});
