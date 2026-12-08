/**
 * What Home does to records: finish a task, add one tied to what it is
 * about, and change marks. Every change is made at once and comes back
 * with an undo that is itself a change (spec §3.4).
 *
 * A task added from a subject is tied to it the way the subject's own
 * page ties it: a person's task goes in their Person Org (their associate
 * side) and names them; an asset's task names the asset and belongs to
 * the organization that holds it; an organization's task belongs to it.
 */
import { currentBook } from './assets.js';
import { holderOf } from './asset-board.js';
import { addTask, saveTask } from './live.js';
import { setMarks } from './now-marks.svelte.js';
import { personOrgOf } from './personorg.js';
import { status, work } from './state.svelte.js';
import { withState } from './tasks.js';

/**
 * Marks a task done. Returns how to undo it, or null when it was not
 * changed (status.error says why).
 * @param {string} id
 * @returns {Promise<(() => Promise<void>)|null>}
 */
export async function doneTask(id) {
	const before = work.tasks[id];
	if (!before) return null;
	if (!(await saveTask(id, withState(before, 'done')))) return null;
	return async () => {
		await saveTask(id, before);
	};
}

/**
 * Where a new task about a subject belongs, and what it names.
 * @param {{ kind: string, id: string }} subject
 * @returns {{ org: string, person: string|null, asset: string|null, who: string }}
 */
export function tiesFor(subject) {
	const book = /** @type {any} */ (currentBook());
	const chief = book.chief ?? '';
	if (subject.kind === 'person') {
		const po = personOrgOf(subject.id, book);
		return { org: po || chief, person: subject.id, asset: null, who: work.people[subject.id]?.name ?? 'Someone' };
	}
	if (subject.kind === 'asset') {
		return { org: holderOf(subject.id, book)?.id ?? chief, person: null, asset: subject.id, who: 'You' };
	}
	if (subject.kind === 'org') return { org: subject.id, person: null, asset: null, who: 'You' };
	return { org: chief, person: null, asset: null, who: 'You' };
}

/**
 * Adds a Now task tied to a subject. Returns the new task's id.
 * @param {string} name
 * @param {{ kind: string, id: string }} subject
 * @param {{ org?: string, asset?: string|null, person?: string|null }} [over] the Chief's own picks
 */
export async function addTaskFor(name, subject, over = {}) {
	const ties = tiesFor(subject);
	const org = over.org || ties.org;
	if (!org) {
		status.error = 'Pick the organization this task belongs in.';
		return null;
	}
	const person = over.person !== undefined ? over.person : ties.person;
	return addTask({
		name: name.trim(),
		when: 'Now',
		due: null,
		who: person ? (work.people[person]?.name ?? ties.who) : 'You',
		person,
		endeavor: '',
		org,
		tags: [],
		state: 'now',
		waitingOn: null,
		asset: over.asset !== undefined ? over.asset : ties.asset
	});
}

/**
 * Changes marks and returns how to put them back.
 * @param {Record<string, Partial<import('./now.js').Mark>>} changes
 */
export function changeMarks(changes) {
	const before = setMarks(changes);
	return () => {
		setMarks(before);
	};
}
