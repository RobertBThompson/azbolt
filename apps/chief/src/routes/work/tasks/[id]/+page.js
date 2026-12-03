import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { work } from '$lib/state.svelte.js';

/**
 * A task, or a not-found page. Never another task in its place. Reads
 * the account's own tasks once loaded, the sample ones otherwise.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	const task = Object.hasOwn(work.tasks, params.id) ? work.tasks[params.id] : null;
	if (!task) error(404, 'There is no task with that id.');
	return { task };
}
