import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { work } from '$lib/state.svelte.js';

/**
 * One reporting link — the account's own when signed in, the sample's
 * otherwise — or a not-found page. Never another record in its place.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	const report = Object.hasOwn(work.reporting, params.id) ? work.reporting[params.id] : null;
	if (!report) error(404, 'There is no reporting relationship with that id.');
	return { report };
}
