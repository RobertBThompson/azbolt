import { error } from '@sveltejs/kit';
import { ready } from '$lib/live.js';
import { assetOf } from '$lib/assets.js';

/**
 * Every screen under one asset reads the asset from here. An id that is
 * not in the book is a not-found page, never another asset in its place.
 * @type {import('./$types').LayoutLoad}
 */
export async function load({ params }) {
	await ready();
	const asset = assetOf(params.id);
	if (!asset) error(404, 'There is no asset with that id in your records.');
	return { asset };
}
