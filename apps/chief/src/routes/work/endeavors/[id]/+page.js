import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { work } from '$lib/state.svelte.js';

/**
 * An endeavor, or a not-found page. Never another endeavor in its place.
 * The account's own once loaded, the sample ones otherwise.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	const endeavor = Object.hasOwn(work.endeavors, params.id) ? work.endeavors[params.id] : null;
	if (!endeavor) error(404, 'There is no endeavor with that id.');
	return { endeavor };
}
