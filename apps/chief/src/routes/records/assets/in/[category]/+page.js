import { error } from '@sveltejs/kit';
import { currentBook } from '$lib/assets.js';
import { ready } from '$lib/live.js';

/**
 * "all", or a category that exists. A mistyped one is a not-found page
 * rather than an empty list under a name nobody chose.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	if (params.category !== 'all' && !currentBook().categories.some((c) => c.id === params.category))
		error(404, 'There is no asset category with that name.');
}
