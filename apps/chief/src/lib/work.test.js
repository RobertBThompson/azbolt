/**
 * The rules behind the Action tab: what is late, what order a list
 * reads in, how far along an endeavor is, and where a task's sphere
 * comes from.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	ENDEAVOR_STAGES,
	TASK_STATES,
	buildName,
	buildOf,
	byEndeavor,
	gainPerEffort,
	inOrder,
	inSphere,
	isLate,
	nextOn,
	openTasksOf,
	progressOf,
	rankWork,
	spheresOf,
	taskLine,
	taskSpheresOf,
	doerOf,
	generalOf
} from './work.js';

const now = new Date(2026, 10, 14);

/** @param {Partial<import('./work.js').Task>} over @returns {import('./work.js').Task} */
const task = (over) => ({
	id: 't',
	name: 'Task',
	state: 'Now',
	waiting: '',
	due: '',
	doneOn: '',
	endeavor: '',
	notes: '',
	asset: '',
	effort: '',
	gain: 0,
	...over
});

const endeavors = [
	{ id: 'e1', name: 'Roof', outcome: '', organization: 'o1', stage: 'Now', sphere: '' },
	{ id: 'e2', name: 'Books', outcome: '', organization: 'o2', stage: 'Now', sphere: '' }
];

test('a task is late only when open and its day has passed', () => {
	assert.equal(isLate(task({ due: '2026-11-13' }), now), true);
	assert.equal(isLate(task({ due: '2026-11-14' }), now), false, 'due today is not late');
	assert.equal(isLate(task({ due: '2026-11-13', state: 'Done' }), now), false);
	assert.equal(isLate(task({}), now), false, 'no date, never late');
});

test('decision 8: waiting is a tag on the line, not a state', () => {
	const t = task({ state: 'Soon', waiting: 'Daniel', endeavor: 'e1', due: '2026-11-15' });
	assert.equal(taskLine(t, endeavors, now), 'Due tomorrow · Roof · Waiting on Daniel');
	assert.equal(t.state, 'Soon');
});

test('the line says only what there is to say', () => {
	assert.equal(taskLine(task({}), endeavors, now), '');
	assert.equal(taskLine(task({ due: '2026-11-10' }), endeavors, now), 'Was due 4 days ago');
	assert.equal(
		taskLine(task({ state: 'Done', doneOn: '2026-11-14', waiting: 'x' }), endeavors, now),
		'Done today',
		'a done task is not waiting on anyone'
	);
});

test('a list reads earliest first, the undated after the dated', () => {
	const list = inOrder([
		task({ id: 'a', name: 'A' }),
		task({ id: 'b', name: 'B', due: '2026-11-20' }),
		task({ id: 'c', name: 'C', due: '2026-11-12' })
	]);
	assert.deepEqual(
		list.map((t) => t.id),
		['c', 'b', 'a']
	);
});

test('progress is done over all of the endeavor’s own tasks', () => {
	const tasks = [
		task({ endeavor: 'e1', state: 'Done' }),
		task({ endeavor: 'e1' }),
		task({ endeavor: 'e1', state: 'Later' }),
		task({ endeavor: 'e2', state: 'Done' })
	];
	assert.deepEqual(progressOf('e1', tasks), { done: 1, total: 3, share: 1 / 3 });
	assert.equal(progressOf('none', tasks).share, null, 'no tasks is no figure, not zero');
});

test('next on an endeavor is a Now before a Soon, whatever the dates', () => {
	const tasks = [
		task({ id: 'soon', endeavor: 'e1', state: 'Soon', due: '2026-11-01' }),
		task({ id: 'now', endeavor: 'e1', state: 'Now' }),
		task({ id: 'done', endeavor: 'e1', state: 'Done' })
	];
	assert.equal(nextOn('e1', tasks)?.id, 'now');
	assert.equal(nextOn('e2', tasks), null);
});

test('a task’s spheres are its endeavor’s organization’s, and nothing else’s', () => {
	const orgs = [
		{ id: 'o1', name: 'Me', code: 'C', spheres: ['family'], self: true },
		{ id: 'o2', name: 'Co', code: 'B', spheres: ['business', 'church'], self: false }
	];
	assert.deepEqual(spheresOf(endeavors[1], orgs), ['business', 'church']);
	assert.deepEqual(spheresOf(null, orgs), [], 'no endeavor, no sphere');
});

test('a Build endeavor is in the one sphere it builds, not its organization’s', () => {
	const orgs = [
		{ id: 'me', name: 'Me', code: 'C', spheres: ['family', 'business', 'church'], self: true }
	];
	const build = {
		id: 'b',
		name: buildName('Family'),
		outcome: '',
		organization: 'me',
		stage: 'Now',
		sphere: 'family'
	};
	assert.equal(build.name, 'Build Family');
	assert.deepEqual(spheresOf(build, orgs), ['family']);
	assert.deepEqual(
		spheresOf({ ...build, sphere: '' }, orgs),
		['family', 'business', 'church'],
		'without the marker it would show in every sphere the Chief is in'
	);
});

test('tasks gather under their endeavor, the most pressing group first, none last', () => {
	const tasks = [
		task({ id: 'a', name: 'Later roof', endeavor: 'e1', due: '2026-12-01' }),
		task({ id: 'b', name: 'Loose', endeavor: '', due: '2026-11-01' }),
		task({ id: 'c', name: 'Soon books', endeavor: 'e2', due: '2026-11-15' }),
		task({ id: 'd', name: 'Early roof', endeavor: 'e1', due: '2026-11-10' })
	];
	const groups = byEndeavor(tasks, endeavors);
	assert.deepEqual(
		groups.map((g) => g.endeavor?.id ?? null),
		['e1', 'e2', null],
		'Roof leads on its earliest task; the loose task is last though earliest of all'
	);
	assert.deepEqual(
		groups[0].tasks.map((t) => t.id),
		['d', 'a']
	);
});

test('quick wins are small tasks by gain; the rest rank by gain per effort, none twice', () => {
	const tasks = [
		task({ id: 'small-low', name: 'a', asset: 'x', effort: 'Small', gain: 10_000 }),
		task({ id: 'small-high', name: 'b', asset: 'x', effort: 'Small', gain: 90_000 }),
		task({ id: 'medium', name: 'c', asset: 'x', effort: 'Medium', gain: 100_000 }),
		task({ id: 'large', name: 'd', asset: 'x', effort: 'Large', gain: 360_000 }),
		task({ id: 'unsized', name: 'e', asset: 'x', effort: 'Medium', gain: 0 }),
		task({ id: 'no-effort', name: 'f', asset: 'x', effort: '', gain: 50_000 }),
		task({ id: 'done', name: 'g', asset: 'x', effort: 'Small', gain: 1_000_000, state: 'Done' }),
		task({ id: 'no-asset', name: 'h', asset: '', effort: 'Small', gain: 1_000_000 })
	];
	const { quick, best, unsized } = rankWork(tasks);
	assert.deepEqual(
		quick.map((t) => t.id),
		['small-high', 'small-low']
	);
	assert.equal(gainPerEffort(tasks[2]), 50_000, 'Medium counts twice');
	assert.equal(gainPerEffort(tasks[3]), 90_000, 'Large counts four times');
	assert.deepEqual(
		best.map((t) => t.id),
		['large', 'medium'],
		'$3,600 over four beats $1,000 over two'
	);
	assert.deepEqual(unsized.map((t) => t.id).sort(), ['no-effort', 'unsized']);
	const all = [...quick, ...best, ...unsized].map((t) => t.id);
	assert.ok(!all.includes('done'), 'done work is not work to do');
	assert.ok(!all.includes('no-asset'), 'work not on an asset belongs to the Action tab');
});

test('a sphere holds its people and organizations, the endeavors that reach it, and their Now tasks', () => {
	const orgs = [
		{ id: 'me', name: 'Me', code: 'C', spheres: ['family', 'business'], self: true },
		{ id: 'co', name: 'Co', code: 'B', spheres: ['business'], self: false },
		{ id: 'p2org', name: 'Doug', code: 'C', spheres: ['business'], self: false, person: 'p2' }
	];
	const people = [
		{ id: 'p1', spheres: ['family'] },
		{ id: 'p2', spheres: ['business', 'church'] }
	];
	const ends = [
		{
			id: 'b1',
			name: 'Build Family',
			outcome: '',
			organization: 'me',
			stage: 'Now',
			sphere: 'family'
		},
		{
			id: 'b2',
			name: 'Build Business',
			outcome: '',
			organization: 'me',
			stage: 'Now',
			sphere: 'business'
		},
		{ id: 'e3', name: 'Units', outcome: '', organization: 'co', stage: 'Now', sphere: '' },
		{ id: 'e4', name: 'Old', outcome: '', organization: 'co', stage: 'Done', sphere: '' }
	];
	const tasks = [
		task({ id: 't1', endeavor: 'e3' }),
		task({ id: 't2', endeavor: 'b1' }),
		task({ id: 't3', endeavor: 'e3', state: 'Soon' }),
		task({ id: 't4' })
	];
	const biz = inSphere('business', { people, orgs, endeavors: ends, tasks });
	assert.deepEqual(
		biz.people.map((p) => p.id),
		['p2']
	);
	assert.deepEqual(
		biz.orgs.map((o) => o.id),
		['me', 'co']
	);
	assert.deepEqual(
		biz.endeavors.map((e) => e.id),
		['b2', 'e3'],
		'not Build Family, not the done one'
	);
	assert.deepEqual(
		biz.now.map((t) => t.id),
		['t1'],
		'Now only, and only under its endeavors'
	);
	const all = inSphere('all', { people, orgs, endeavors: ends, tasks });
	assert.equal(all.now.length, 2, 'a task under no endeavor is in no sphere, even All spheres');
	assert.equal(buildOf('family', ends)?.id, 'b1');
	assert.equal(buildOf('church', ends), null);
});

test('a task shows where its owner is, and where whoever does it is', () => {
	/* Robert's example: Household Group owns Down Stairs; Child2 sweeps. */
	const orgs = [
		{ id: 'me', name: 'Me', code: 'C', spheres: ['family', 'business'], self: true },
		{ id: 'hg', name: 'Household Group', code: 'CO', spheres: ['family'], self: false },
		{ id: 'c2', name: 'Child2', code: 'C', spheres: ['kid2'], self: false, person: 'p2' }
	];
	const ends = [
		{ id: 'down', name: 'Down Stairs', outcome: '', organization: 'hg', stage: 'Now', sphere: '' },
		{
			id: 'gen',
			name: 'General',
			outcome: '',
			organization: 'hg',
			stage: 'Now',
			sphere: '',
			general: true
		}
	];
	const sweep = task({ id: 'sweep', endeavor: 'down', doneBy: 'c2' });
	const mine = task({ id: 'mine', endeavor: 'down', doneBy: 'me' });
	const bare = task({ id: 'bare', endeavor: 'down' });
	assert.deepEqual(taskSpheresOf(sweep, ends, orgs), ['family', 'kid2'], 'owner and doer');
	assert.deepEqual(taskSpheresOf(bare, ends, orgs), ['family'], 'done by you: the owner only');
	assert.deepEqual(
		taskSpheresOf(mine, ends, orgs),
		['family'],
		'naming yourself adds none of your spheres'
	);
	assert.equal(doerOf(sweep, orgs)?.name, 'Child2');
	assert.equal(doerOf(mine, orgs), null);
	assert.equal(doerOf(bare, orgs), null);
	const kid2 = inSphere('kid2', { people: [], orgs, endeavors: ends, tasks: [sweep, bare] });
	assert.deepEqual(
		kid2.now.map((t) => t.id),
		['sweep'],
		"her chore shows in Kid2, though Household Group's endeavor does not"
	);
	assert.deepEqual(kid2.endeavors, []);
	assert.deepEqual(
		openTasksOf('c2', [sweep, bare], ends).map((t) => t.id),
		['sweep'],
		'Child2 carries the one she is doing'
	);
	assert.deepEqual(
		openTasksOf('hg', [sweep, bare], ends).map((t) => t.id),
		['sweep', 'bare'],
		'Household Group owns both'
	);
	assert.equal(generalOf('hg', ends)?.id, 'gen');
	assert.equal(generalOf('c2', ends), null);
});

test('endeavors move in the same four words as tasks', () => {
	assert.deepEqual(ENDEAVOR_STAGES, TASK_STATES);
});

test('a sphere with branches takes in what its branches hold', () => {
	const orgs = [
		{ id: 'hg', name: 'Household Group', code: 'CO', spheres: ['family'], self: false },
		{ id: 'c2', name: 'Child2', code: 'C', spheres: ['kid2'], self: false, person: 'p2' },
		{ id: 'sp', name: 'Wife', code: 'C', spheres: ['spouse'], self: false, person: 'p1' }
	];
	const ends = [
		{ id: 'down', name: 'Down Stairs', outcome: '', organization: 'hg', stage: 'Now', sphere: '' },
		{ id: 'piano', name: 'Piano', outcome: '', organization: 'c2', stage: 'Now', sphere: '' }
	];
	const tasks = [task({ id: 't1', endeavor: 'down' }), task({ id: 't2', endeavor: 'piano' })];
	const book = { people: [], orgs, endeavors: ends, tasks };
	const own = inSphere('family', book);
	const rolled = inSphere('family', book, ['family', 'kid2']);
	assert.deepEqual(
		own.endeavors.map((e) => e.id),
		['down'],
		'placed in Family itself'
	);
	assert.deepEqual(
		rolled.endeavors.map((e) => e.id),
		['down', 'piano'],
		'with Kid2 taken in'
	);
	assert.deepEqual(
		rolled.now.map((t) => t.id),
		['t1', 't2']
	);
	assert.deepEqual(
		inSphere('kid2', book).endeavors.map((e) => e.id),
		['piano'],
		'a branch alone does not take in its parent'
	);
});
