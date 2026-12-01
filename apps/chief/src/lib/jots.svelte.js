/**
 * The jot queue.
 *
 * Throw it used to empty the box and keep nothing, which is the one
 * thing the word promises not to do. A thrown jot is now written to
 * the server and is there tomorrow.
 *
 * It appears in the queue the moment it is thrown rather than when the
 * server answers, because a capture tool that makes you wait is one
 * you stop using mid-thought. The cost of that is that a write can
 * fail after the jot is on screen, so each one carries its own state
 * and a failed one says so and offers to go again. Nothing is ever
 * quietly dropped.
 *
 * Signed out, or with no server, jots live here for the session only
 * and the composer says so.
 *
 * Two queues, one list. A thrown jot waits under Sphere it. Sphered (a
 * person or organization, and one of its spheres) it waits under Task
 * it, "in a queue for action next" (Robert, 1 Dec), until it becomes a
 * task or is set aside, and so cleared. Before, a sphered jot left the
 * list and no screen read it again.
 */
import { clearJot, listJots, sphereJot, writeJot, destroy } from './pb.js';

/**
 * @typedef {{
 *   id: string, text: string, meta: string, thrown: string,
 *   state: 'kept'|'saving'|'failed', fault: string,
 *   organization: string, sphere: string, sphered: boolean
 * }} Jot
 */

/** @type {{ list: Jot[], source: import('./pb.js').Source, error: string, loaded: boolean }} */
export const jots = $state({ list: [], source: 'fixture', error: '', loaded: false });

/** Whether a thrown jot will outlive this session. */
export const kept = () => jots.source === 'live';

let seq = 0;

/** @param {string} iso */
function timeOf(iso) {
	const d = iso ? new Date(iso) : new Date();
	return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/**
 * @param {{ id: string, text: string, created?: string, organization?: string,
 *           sphere?: string, sphered?: string }} row
 * @returns {Jot}
 */
function shape(row) {
	const at = timeOf(row.created ?? '');
	return {
		id: row.id,
		text: row.text,
		meta: `Thrown ${at}`,
		thrown: at,
		state: 'kept',
		fault: '',
		organization: row.organization ?? '',
		sphere: row.sphere ?? '',
		sphered: !!row.sphered
	};
}

/** Thrown and not yet sphered: the Sphere it queue. */
export const waiting = () => jots.list.filter((j) => !j.sphered);

/** Sphered and waiting for what is done next: the Task it queue. */
export const ready = () => jots.list.filter((j) => j.sphered);

/** Read the queue once, and again whenever something asks. */
export async function load() {
	const { data, source, error } = await listJots();
	jots.list = data.map(shape);
	jots.source = source;
	jots.error = error ?? '';
	jots.loaded = true;
}

/**
 * Keep a thrown jot. It is in the list before the write finishes, and
 * tells the truth about itself either way.
 * @param {string} text
 */
export async function throwJot(text) {
	const body = text.trim();
	if (!body) return '';

	if (!kept()) {
		const jot = shape({ id: `j-local-${++seq}`, text: body });
		jots.list.unshift(jot);
		return jot.id;
	}

	const temp = `j-pending-${++seq}`;
	jots.list.unshift({ ...shape({ id: temp, text: body }), state: 'saving' });
	await send(temp, body);
	return temp;
}

/**
 * @param {string} tempId
 * @param {string} body
 */
async function send(tempId, body) {
	const at = jots.list.findIndex((j) => j.id === tempId);
	if (at < 0) return;
	try {
		const row = await writeJot(body);
		jots.list[at] = shape(row);
	} catch (/** @type {any} */ err) {
		jots.list[at] = {
			...jots.list[at],
			state: 'failed',
			fault: err?.message || 'The server did not answer.'
		};
	}
}

/**
 * Sphere a jot: the person or organization it is for, and one of its
 * spheres. It moves from the Sphere it queue to the Task it queue.
 * @param {string} id
 * @param {string} organization  an organization record id
 * @param {string} sphere  a sphere key
 */
export async function place(id, organization, sphere) {
	if (kept()) await sphereJot(id, organization, sphere);
	const jot = jotOf(id);
	if (jot) Object.assign(jot, { organization, sphere, sphered: true });
}

/**
 * Take a sphered jot out of the Task it queue: it became a task, or
 * needs none. It is still found under the person or organization.
 * @param {string} id
 * @param {string} [task]
 */
export async function clear(id, task = '') {
	if (kept()) await clearJot(id, task);
	jots.list = jots.list.filter((j) => j.id !== id);
}

/**
 * Delete a jot for good. One that was never kept is simply dropped.
 * @param {string} id
 */
export async function drop(id) {
	const jot = jotOf(id);
	if (kept() && jot?.state === 'kept') await destroy('jots', id);
	jots.list = jots.list.filter((j) => j.id !== id);
}

/** Try a failed write again. @param {string} id */
export function retry(id) {
	const jot = jots.list.find((j) => j.id === id);
	if (!jot || jot.state !== 'failed') return;
	jot.state = 'saving';
	jot.fault = '';
	return send(id, jot.text);
}

/** @param {string} id */
export function jotOf(id) {
	return jots.list.find((j) => j.id === id) ?? null;
}
