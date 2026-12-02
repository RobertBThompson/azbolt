import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	marking,
	monthsOn,
	needsAction,
	nextWatch,
	ruleLevel,
	ruleLine,
	ruleSpheres,
	rulesInOrder,
	sampleRules,
	watchPassed
} from './rules.js';

const NOW = new Date(2026, 11, 2); // 2 Dec 2026

/** @param {Partial<import('./rules.js').Rule>} f @returns {import('./rules.js').Rule} */
const rule = (f) => ({
	id: 'r',
	text: 'A rule',
	organizations: [],
	endeavor: '',
	watch: '',
	repeats: '',
	guards: '',
	outcome: '',
	outcomeOn: '',
	created: '2026-11-01 12:00:00.000Z',
	...f
});

/** @param {Partial<import('./work.js').Task>} f @returns {import('./work.js').Task} */
const task = (f) => ({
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
	...f
});

const orgs = [
	{ id: 'me', name: 'Robert (me)', code: 'C', spheres: ['family', 'business'], self: true },
	{ id: 'tn', name: 'Thompson Naef', code: 'B', spheres: ['business'], self: false }
];

test('a month on is held to the end of a short month', () => {
	assert.equal(monthsOn('2026-01-31', 1), '2026-02-28');
	assert.equal(monthsOn('2024-01-31', 1), '2024-02-29');
	assert.equal(monthsOn('2026-04-15', 12), '2027-04-15');
	assert.equal(monthsOn('2026-11-30', 3), '2027-02-28');
});

test('the next watch date is the first after the day given', () => {
	assert.equal(nextWatch('2026-04-15', 'Every year', '2026-12-02'), '2027-04-15');
	assert.equal(
		nextWatch('2024-04-15', 'Every year', '2026-12-02'),
		'2027-04-15',
		'skips missed years'
	);
	assert.equal(
		nextWatch('2026-04-15', 'Every year', '2026-04-15'),
		'2027-04-15',
		'not the same day'
	);
	assert.equal(nextWatch('2026-11-20', 'Every month', '2026-12-02'), '2026-12-20');
	assert.equal(nextWatch('2026-04-15', '', '2026-12-02'), '2026-04-15', 'once keeps its date');
	assert.equal(nextWatch('', 'Every year', '2026-12-02'), '');
});

test('a watch date gone by unchecked needs action; marking settles it', () => {
	const once = rule({ watch: '2026-11-15' });
	assert.equal(watchPassed(once, NOW), true);
	assert.equal(needsAction(once, NOW), true);
	assert.equal(watchPassed({ ...once, outcome: 'Kept', outcomeOn: '2026-11-20' }, NOW), false);
	assert.equal(watchPassed(rule({ watch: '2026-12-25' }), NOW), false, 'not yet');
	assert.equal(watchPassed(rule({ watch: '2026-12-02' }), NOW), false, 'today is not past');
	/* A repeating rule marked last year, its date moved on, and gone by again. */
	const yearly = rule({ watch: '2026-04-15', repeats: 'Every year', outcome: 'Kept' });
	assert.equal(watchPassed(yearly, NOW), true);
});

test('missed stays in red until it is marked kept', () => {
	const r = rule({ outcome: 'Missed', outcomeOn: '2026-11-30' });
	assert.equal(needsAction(r, NOW), true);
	assert.equal(needsAction({ ...r, outcome: 'Kept' }, NOW), false);
});

test('marking a repeating rule moves its watch date on; a one-off keeps it', () => {
	const yearly = rule({ watch: '2026-04-15', repeats: 'Every year' });
	assert.deepEqual(marking(yearly, 'Kept', NOW), {
		outcome: 'Kept',
		outcomeOn: '2026-12-02',
		watch: '2027-04-15'
	});
	/* Kept ahead of its date: answered for that date, so it moves past it. */
	const ahead = rule({ watch: '2027-04-15', repeats: 'Every year' });
	assert.equal(marking(ahead, 'Kept', NOW).watch, '2028-04-15');
	const once = rule({ watch: '2026-11-15' });
	assert.deepEqual(marking(once, 'Missed', NOW), {
		outcome: 'Missed',
		outcomeOn: '2026-12-02',
		watch: '2026-11-15'
	});
});

test('a rule is in the spheres of whoever it is tied to', () => {
	assert.deepEqual(ruleSpheres(rule({ organizations: ['me', 'tn'] }), orgs), [
		'family',
		'business'
	]);
	assert.deepEqual(ruleSpheres(rule({}), orgs), []);
	assert.deepEqual(ruleSpheres(rule({ organizations: ['gone'] }), orgs), []);
});

test('its level follows how far it has been built out', () => {
	const tasks = [task({ endeavor: 'e1' })];
	assert.equal(ruleLevel(rule({}), tasks), 1);
	assert.equal(ruleLevel(rule({ organizations: ['tn'] }), tasks), 2);
	assert.equal(ruleLevel(rule({ organizations: ['tn'], endeavor: 'e2' }), tasks), 3);
	assert.equal(ruleLevel(rule({ watch: '2027-04-15' }), tasks), 3);
	assert.equal(ruleLevel(rule({ endeavor: 'e1' }), tasks), 4);
});

test('the line says only what there is', () => {
	assert.equal(ruleLine(rule({}), [], orgs, NOW), 'Not tied to anyone yet');
	const taxes = rule({
		organizations: ['me', 'tn'],
		endeavor: 'e1',
		watch: '2027-04-15',
		repeats: 'Every year'
	});
	const tasks = [task({ endeavor: 'e1' }), task({ id: 't2', endeavor: 'e1', state: 'Done' })];
	assert.equal(
		ruleLine(taxes, tasks, orgs, NOW),
		'You, Thompson Naef · Watch 15 Apr 2027, every year · 1 open task'
	);
	assert.equal(
		ruleLine(rule({ organizations: ['tn'], watch: '2026-11-15' }), [], orgs, NOW),
		'Thompson Naef · Watch date passed 15 Nov'
	);
	assert.equal(
		ruleLine(
			rule({
				organizations: ['tn'],
				watch: '2026-11-15',
				outcome: 'Kept',
				outcomeOn: '2026-11-20'
			}),
			[],
			orgs,
			NOW
		),
		'Thompson Naef · Kept 12 days ago',
		'a one-off kept goes quiet'
	);
	assert.equal(
		ruleLine(rule({ outcome: 'Missed', outcomeOn: '2026-12-01' }), [], orgs, NOW),
		'Not tied to anyone yet · Missed yesterday'
	);
});

test('rules needing action come first, then those just written, then by watch date', () => {
	const list = rulesInOrder(
		[
			rule({ id: 'quiet', organizations: ['tn'], created: '2026-01-01' }),
			rule({ id: 'later', organizations: ['tn'], watch: '2027-06-01' }),
			rule({ id: 'soon', organizations: ['tn'], watch: '2027-01-01' }),
			rule({ id: 'old-loose', created: '2026-10-01' }),
			rule({ id: 'new-loose', created: '2026-11-30' }),
			rule({ id: 'passed', organizations: ['tn'], watch: '2026-11-01' }),
			rule({ id: 'missed', organizations: ['tn'], outcome: 'Missed', outcomeOn: '2026-11-02' })
		],
		NOW
	).map((r) => r.id);
	assert.deepEqual(list.slice(2), ['new-loose', 'old-loose', 'soon', 'later', 'quiet']);
	assert.deepEqual(new Set(list.slice(0, 2)), new Set(['passed', 'missed']));
});

test('the sample tax rule is watched on the next April 15', () => {
	const [taxes, supplier] = sampleRules(NOW);
	assert.equal(taxes.watch, '2027-04-15');
	assert.equal(supplier.organizations.length, 0);
	assert.equal(sampleRules(new Date(2026, 0, 5))[0].watch, '2026-04-15');
});
