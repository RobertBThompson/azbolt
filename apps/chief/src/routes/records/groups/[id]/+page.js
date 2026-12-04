import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { currentBook } from '$lib/assets.js';

/**
 * A group, or a not-found page. Never another group in its place.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	if (!Object.hasOwn(currentBook().groups ?? {}, params.id)) error(404, 'There is no group with that id in your records.');
	return {};
}
