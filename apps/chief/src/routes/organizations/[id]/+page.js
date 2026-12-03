import { error } from '@sveltejs/kit';
import { currentBook } from '$lib/assets.js';
import { ready } from '$lib/live.js';

/**
 * An organization, or a not-found page. Never another organization in its
 * place. The account's own once loaded, the sample ones otherwise.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	const orgs = /** @type {Record<string, any>} */ (currentBook().orgs);
	const org = Object.hasOwn(orgs, params.id) ? orgs[params.id] : null;
	if (!org) error(404, 'There is no organization with that id in your directory.');
	return { org };
}
