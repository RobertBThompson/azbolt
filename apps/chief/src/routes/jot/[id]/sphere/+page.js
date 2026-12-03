import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { work } from '$lib/state.svelte.js';

/**
 * A jot — the account's own when signed in, the sample's otherwise — or
 * a not-found page. Never a made-up "Untitled jot" standing in for one
 * that is not there.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	const jot = Object.hasOwn(work.jots, params.id) ? work.jots[params.id] : null;
	if (!jot) error(404, 'There is no jot with that id.');
	return { jot };
}
