/**
 * Task states (decision 8).
 *
 * A task is Now, Soon, Later or Done. "Waiting on…" is not a fifth state:
 * it is a tag that says who or what the task is held up by, and it sits
 * on top of whichever state the task is in. Something can be Now and
 * waiting on Daniel; when Daniel answers, the tag comes off and it is
 * still Now. Due date and priority stay separate from both.
 *
 * @typedef {'now'|'soon'|'later'|'done'} TaskState
 * @typedef {{ what: string, person?: string }} Waiting
 *   `what` is the words shown ("Daniel", "the bank's reply"); `person`
 *   is a People id when it is somebody in the Directory.
 * @typedef {'low'|'medium'|'high'} EffortImpact
 * @typedef {{
 *   name: string, when: string, who: string, endeavor: string,
 *   tags: string[], state: TaskState, waitingOn: Waiting|null,
 *   person?: string|null, org?: string|null, due?: Date|string|null,
 *   effort?: EffortImpact|'', impact?: EffortImpact|'', asset?: string|null,
 *   doneBy?: string|null, effect?: number|null, effectDone?: boolean,
 *   effectSkipped?: boolean, repeat?: ''|'daily'|'weekly'|'monthly',
 *   miss?: number|null, repeatSpawned?: boolean
 * }} Task
 *   `who` is the words shown; `person` is that person's People id, when
 *   they are in the Directory (null for you, the Chief). `endeavor` is an
 *   endeavor id ('' when not linked). `org` is the organization the task
 *   belongs in: who it is for, and who gets the value. `doneBy` is the
 *   organization that carries it out, when that is someone else.
 *   `effect` is the change it is expected to make to its `asset`, signed,
 *   in that asset's own unit (+1 token); `effectDone` says it has been
 *   written to the asset's value log (wave 14), and `effectSkipped` that
 *   its offer was left out without recording, the effect kept (wave 15).
 * @typedef {Task & { id: string }} TaskRow
 *
 * Decision 16: a task goes up to an endeavor, an endeavor to an
 * organization, and only the organization says which spheres it is in.
 * A task with an endeavor is always in that endeavor's organization.
 *
 * @typedef {'now'|'soon'|'later'|'done'} EndeavorState
 * @typedef {{
 *   name: string, org: string, state: EndeavorState, outcome: string,
 *   progress: number, milestones: string, next: string, owner: string,
 *   due: string, stats: [string, string][],
 *   sphere?: string|null, isDefault?: boolean
 * }} Endeavor
 *   The sample carries progress, milestones and next as words; a live
 *   endeavor leaves them empty and endeavorStatus works them out.
 * @typedef {{ endeavor: string, title: string, done: boolean, sort: number, due?: Date|string|null }} Milestone
 */

import { currentBook, orgSpheres } from './assets.js';
import { orgView, ownSpheres, rollUp } from './reach.js';

/** @type {{ key: TaskState, label: string }[]} */
export const TASK_STATES = [
	{ key: 'now', label: 'Now' },
	{ key: 'soon', label: 'Soon' },
	{ key: 'later', label: 'Later' },
	{ key: 'done', label: 'Done' }
];

const KEYS = TASK_STATES.map((s) => s.key);

/** @param {unknown} s @returns {s is TaskState} */
export const isTaskState = (s) => KEYS.includes(/** @type {TaskState} */ (s));

/** @param {string} s */
export const stateLabel = (s) => TASK_STATES.find((x) => x.key === s)?.label ?? 'Now';

/**
 * A task's state, read defensively: anything unknown is Now, because a
 * task nobody has sorted yet is one that wants looking at.
 * @param {{ state?: string|null }} t
 * @returns {TaskState}
 */
export const stateOf = (t) => (isTaskState(t.state) ? t.state : 'now');

/** @param {{ waitingOn?: Waiting|null }} t */
export const isWaiting = (t) => Boolean(t.waitingOn?.what?.trim());

/** "Waiting on Daniel", or '' when it is not waiting on anything. */
/** @param {{ waitingOn?: Waiting|null }} t */
export const waitingLine = (t) => (isWaiting(t) ? `Waiting on ${t.waitingOn?.what.trim()}` : '');

/**
 * @param {Record<string, Task>} tasks
 * @returns {TaskRow[]}
 */
export const taskRows = (tasks) => Object.entries(tasks).map(([id, t]) => ({ id, ...t }));

/**
 * The tasks in one state, in their own order. With `waiting`, only the
 * ones carrying a Waiting on… tag.
 * @param {TaskRow[]} rows
 * @param {TaskState} state
 * @param {{ waiting?: boolean }} [opt]
 */
export function tasksIn(rows, state, opt = {}) {
	return rows.filter((t) => stateOf(t) === state && (!opt.waiting || isWaiting(t)));
}

/**
 * Everything held up by someone, across every state but Done: blocked
 * work is what gets lost, so it is counted on its own.
 * @param {TaskRow[]} rows
 */
export const waitingTasks = (rows) => rows.filter((t) => stateOf(t) !== 'done' && isWaiting(t));

/**
 * How many in each state, and how many open ones are waiting.
 * @param {TaskRow[]} rows
 * @returns {Record<TaskState, number> & { waiting: number }}
 */
export function stateCounts(rows) {
	const out = { now: 0, soon: 0, later: 0, done: 0, waiting: 0 };
	for (const t of rows) out[stateOf(t)] += 1;
	out.waiting = waitingTasks(rows).length;
	return out;
}

/**
 * A copy moved to another state. The Waiting on… tag stays where it is,
 * except that a finished task is no longer waiting on anyone.
 * @template {Task} T
 * @param {T} t
 * @param {TaskState} state
 * @returns {T}
 */
export function withState(t, state) {
	if (!isTaskState(state)) throw new Error(`Not a task state: ${state}`);
	return { ...t, state, waitingOn: state === 'done' ? null : t.waitingOn };
}

/**
 * A copy waiting on someone or something, or not waiting when `what`
 * is blank. The state does not change.
 * @template {Task} T
 * @param {T} t
 * @param {string|null} what
 * @param {string} [person]
 * @returns {T}
 */
export function withWaiting(t, what, person) {
	const w = String(what ?? '').trim();
	return { ...t, waitingOn: w ? (person ? { what: w, person } : { what: w }) : null };
}

/**
 * Where a task's Who, Endeavor and Organization rows lead: the task's own
 * person, endeavor and organization, or nowhere when it has none.
 * @param {{ person?: string|null, endeavor?: string, org?: string|null }} t
 */
export const taskLinks = (t) => ({
	who: t.person ? `/people/${t.person}` : null,
	endeavor: t.endeavor ? `/work/endeavors/${t.endeavor}` : null,
	org: t.org ? `/organizations/${t.org}` : null
});

/** @type {{ key: EndeavorState, label: string }[]} */
export const ENDEAVOR_STATES = [
	{ key: 'now', label: 'Now' },
	{ key: 'soon', label: 'Soon' },
	{ key: 'later', label: 'Later' },
	{ key: 'done', label: 'Done' }
];

/** The old endeavor stages, read as the ones tasks and assets use. */
const OLD_ENDEAVOR_STATES = /** @type {Record<string, EndeavorState>} */ ({ next: 'soon', someday: 'later' });

/**
 * An endeavor's stage: Now, Soon, Later or Done, the same as tasks and
 * assets. The old Next and Someday read as Soon and Later; anything
 * unknown is Now.
 * @param {unknown} s
 * @returns {EndeavorState}
 */
export const endeavorStateOf = (s) => {
	const k = String(s ?? '');
	if (OLD_ENDEAVOR_STATES[k]) return OLD_ENDEAVOR_STATES[k];
	return ENDEAVOR_STATES.some((x) => x.key === k) ? /** @type {EndeavorState} */ (k) : 'now';
};

/** @param {unknown} s */
export const endeavorStateLabel = (s) => ENDEAVOR_STATES.find((x) => x.key === endeavorStateOf(s))?.label ?? 'Now';

/**
 * The organization a task is in: its endeavor's when it has one, so the
 * two can never disagree, otherwise its own.
 * @param {{ org?: string|null, endeavor?: string }} t
 * @param {Record<string, { org: string }>} endeavors
 * @returns {string|null}
 */
export const taskOrg = (t, endeavors) => (t.endeavor && endeavors[t.endeavor]?.org) || t.org || null;

/**
 * The organization's default (General) endeavor already on screen, if any:
 * the one marked default, else an older one with the General name. Since
 * wave 18 the server allows only one marked default per organization.
 * @param {Record<string, Endeavor>} endeavors
 * @param {string} org
 * @param {string} name the General name for this organization
 * @returns {string|null}
 */
export function findDefaultEndeavor(endeavors, org, name) {
	const mine = Object.entries(endeavors).filter(([, e]) => e.org === org);
	const marked = mine.find(([, e]) => e.isDefault);
	if (marked) return marked[0];
	const named = mine.find(([, e]) => e.name === name);
	return named ? named[0] : null;
}

/**
 * A copy whose organization follows its endeavor (decision 16).
 * @template {Task} T
 * @param {T} t
 * @param {Record<string, { org: string }>} endeavors
 * @returns {T}
 */
export function withEndeavor(t, endeavors) {
	const org = taskOrg(t, endeavors);
	return { ...t, org };
}

/**
 * The spheres a task is in, read through its organization.
 * @param {{ org?: string|null, endeavor?: string }} t
 * @param {Record<string, { org: string }>} endeavors
 * @param {import('./assets.js').Book} [book]
 * @returns {string[]}
 */
export function taskSpheres(t, endeavors, book = currentBook()) {
	const org = taskOrg(t, endeavors);
	return org ? orgSpheres(org, book) : [];
}

/**
 * Endeavors as rows, optionally one organization's.
 * @param {Record<string, Endeavor>} endeavors
 * @param {string} [org]
 */
export const endeavorRows = (endeavors, org) =>
	Object.entries(endeavors)
		.filter(([, e]) => !org || e.org === org)
		.map(([id, e]) => ({ id, ...e }));

/**
 * The spheres an endeavor is in: its organization's, and its own
 * `sphere` when the foundation "Build <Sphere>" row carries one.
 * @param {{ org?: string, sphere?: string|null }} e
 * @param {import('./assets.js').Book} [book]
 * @returns {string[]}
 */
export function endeavorSpheres(e, book = currentBook()) {
	const fromOrg = e.org ? orgSpheres(e.org, book) : [];
	return [...new Set([...(e.sphere ? [e.sphere] : []), ...fromOrg])];
}

/**
 * The spheres an endeavor is seen in (step 5): its own sphere, and every
 * sphere its organization is seen in — including those of whoever owns
 * part of it, up the chain — and the spheres above those.
 * @param {{ org?: string, sphere?: string|null }} e
 * @param {import('./assets.js').Book} [book]
 * @returns {string[]}
 */
export function viewEndeavorSpheres(e, book = currentBook()) {
	const fromOrg = e.org ? orgView(e.org, book) : [];
	if (!e.sphere) return fromOrg;
	return rollUp([...new Set([e.sphere, ...fromOrg])], book);
}

/**
 * The spheres a task is seen in (step 5): wherever its endeavor (or its
 * organization) is seen, and wherever the organization doing it is, so a
 * sphere shows every task its organizations do, whoever's endeavor it is
 * under. A task whose home is in no sphere is in every sphere.
 * @param {{ org?: string|null, endeavor?: string, doneBy?: string|null }} t
 * @param {Record<string, { org: string, sphere?: string|null }>} endeavors
 * @param {import('./assets.js').Book} [book]
 * @returns {string[]}
 */
export function viewTaskSpheres(t, endeavors, book = currentBook()) {
	const e = t.endeavor ? endeavors[t.endeavor] : null;
	const org = taskOrg(t, endeavors);
	const home = e ? viewEndeavorSpheres(e, book) : org ? orgView(org, book) : [];
	if (!home.length) return [];
	const doer = t.doneBy ? rollUp(ownSpheres(t.doneBy, book), book) : [];
	return [...new Set([...home, ...doer])];
}

/**
 * Sort endeavors by organization name, then by their own name.
 * @template {{ name?: string, org?: string }} T
 * @param {T[]} rows
 * @param {Record<string, { name?: string }>} orgs
 * @returns {T[]}
 */
export function sortByOrgName(rows, orgs) {
	return [...rows].sort((a, b) => {
		const an = (orgs[a.org ?? '']?.name ?? '￿').toLowerCase();
		const bn = (orgs[b.org ?? '']?.name ?? '￿').toLowerCase();
		return an.localeCompare(bn) || String(a.name ?? '').localeCompare(String(b.name ?? ''));
	});
}

const ORDER = { now: 0, soon: 1, later: 2, done: 3 };

/**
 * How an endeavor is going, from its records (decision 20): progress is
 * its milestones done out of all of them, or, with no milestones, its
 * tasks done out of all of them. The next action is its first open task
 * (Now before Soon before Later, high priority first), else its first
 * open milestone. The sample's words stand when it has them.
 *
 * @param {string} id
 * @param {Endeavor} e
 * @param {Record<string, Task>} tasks
 * @param {Record<string, Milestone>} milestones
 * @returns {{ progress: number, label: string, next: string, nextMeta: string, nextWhen: string,
 *             nextTask: string|null, steps: (Milestone & { id: string })[], open: number, people: number }}
 */
export function endeavorStatus(id, e, tasks, milestones) {
	const own = taskRows(tasks).filter((t) => t.endeavor === id);
	const open = own.filter((t) => stateOf(t) !== 'done');
	const steps = Object.entries(milestones)
		.filter(([, m]) => m.endeavor === id)
		.map(([mid, m]) => ({ id: mid, ...m }))
		.sort((a, b) => a.sort - b.sort || a.title.localeCompare(b.title));
	const people = new Set(own.map((t) => t.person).filter(Boolean)).size;
	const first = [...open].sort(
		(a, b) =>
			ORDER[stateOf(a)] - ORDER[stateOf(b)] ||
			Number(b.tags.includes('High priority')) - Number(a.tags.includes('High priority'))
	)[0];
	if (e.milestones && !steps.length) {
		return {
			progress: e.progress,
			label: e.milestones,
			next: e.next,
			nextMeta: e.next ? `Next action · ${e.owner}` : '',
			nextWhen: e.due,
			nextTask: null,
			steps,
			open: open.length,
			people
		};
	}
	let progress = 0;
	let label = 'Not started';
	if (steps.length) {
		const n = steps.filter((m) => m.done).length;
		progress = n / steps.length;
		label = `${n} of ${steps.length} milestone${steps.length === 1 ? '' : 's'}`;
	} else if (own.length) {
		const n = own.length - open.length;
		progress = n / own.length;
		label = `${n} of ${own.length} task${own.length === 1 ? '' : 's'} done`;
	}
	if (e.state === 'done') progress = 1;
	const step = steps.find((m) => !m.done);
	return {
		progress,
		label,
		next: first ? first.name : (step?.title ?? ''),
		nextMeta: first ? `Next action · ${first.who}` : step ? 'Next milestone' : '',
		nextWhen: first ? first.when : '',
		nextTask: first ? first.id : null,
		steps,
		open: open.length,
		people
	};
}

/**
 * A copy of the tasks with every task of `endeavor` in `org`: an endeavor
 * that moves takes its tasks with it (decision 17).
 * @param {Record<string, Task>} tasks
 * @param {string} endeavor
 * @param {string} org
 * @returns {{ tasks: Record<string, Task>, moved: string[] }}
 */
export function moveTasksWith(tasks, endeavor, org) {
	/** @type {string[]} */
	const moved = [];
	const out = Object.fromEntries(
		Object.entries(tasks).map(([id, t]) => {
			if (t.endeavor !== endeavor || t.org === org) return [id, t];
			moved.push(id);
			return [id, { ...t, org }];
		})
	);
	return { tasks: out, moved };
}

export const EFFORT_LEVELS = [
	{ key: '', label: 'Not set' },
	{ key: 'low', label: 'Low' },
	{ key: 'medium', label: 'Medium' },
	{ key: 'high', label: 'High' }
];

/**
 * Groups tasks under their endeavor. An old sphere-bound endeavor for
 * the focused sphere is first; tasks with no endeavor come last.
 *
 * @param {Array<Task & { id: string }>} tasks
 * @param {Record<string, { name?: string, sphere?: string|null }>} endeavors
 * @param {{ sphere?: string|null, names?: string[] }} [prefer]
 */
export function groupByEndeavor(tasks, endeavors, prefer = {}) {
	/** @type {Map<string, { id: string, name: string, sphere: string|null, tasks: typeof tasks }>} */
	const groups = new Map();
	for (const t of tasks) {
		const id = t.endeavor || '';
		if (!groups.has(id)) {
			const e = id ? endeavors[id] : null;
			groups.set(id, {
				id,
				name: e?.name || 'No endeavor yet',
				sphere: e?.sphere ?? null,
				tasks: []
			});
		}
		groups.get(id)?.tasks.push(t);
	}
	const names = new Set((prefer.names ?? []).map((n) => n.toLowerCase()));
	const sphere = prefer.sphere ?? '';
	// No endeavor is made for a sphere any more (wave 16), so none is shown
	// empty: a group is there because it has tasks.
	/** @param {{ id: string, name: string, sphere: string|null }} g */
	const rank = (g) => {
		if (!g.id) return 4;
		if (sphere && g.sphere === sphere && /^build /i.test(g.name)) return 0;
		if (sphere && g.sphere === sphere) return 1;
		if (names.has(g.name.toLowerCase()) || names.has(g.id.toLowerCase())) return 1;
		if (/^build /i.test(g.name)) return 2;
		return 3;
	};
	return [...groups.values()].sort(
		(a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)
	);
}

/**
 * "for <org> · by <done-by org>" when a task is done by an organization
 * other than the one it is for (wave 13), or ''.
 * @param {Task} t
 * @param {Record<string, { org: string }>} endeavors
 * @param {Record<string, { name?: string }>} orgs
 */
export function forBy(t, endeavors, orgs) {
	const home = taskOrg(t, endeavors);
	if (!t.doneBy || t.doneBy === home) return '';
	const name = (/** @type {string|null} */ id) => (id && orgs[id]?.name) || 'an organization';
	return `for ${name(home)} · by ${name(t.doneBy)}`;
}
