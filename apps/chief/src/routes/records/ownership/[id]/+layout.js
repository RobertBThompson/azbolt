import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { linkOf } from '$lib/assets.js';

/**
 * An ownership link, or a not-found page. Never the first link in its place.
 * @type {import('./$types').LayoutLoad}
 */
export async function load({ params }) {
	await ready();
	const link = linkOf(params.id);
	if (!link) error(404, 'There is no ownership link with that id in your records.');
	return { link };
}
