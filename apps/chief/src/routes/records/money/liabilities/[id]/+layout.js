import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { liabilityOf } from '$lib/assets.js';

/**
 * A liability, or a not-found page. Never another liability in its place.
 * @type {import('./$types').LayoutLoad}
 */
export async function load({ params }) {
	await ready();
	const liability = liabilityOf(params.id);
	if (!liability) error(404, 'There is no liability with that id in your records.');
	return { liability };
}
