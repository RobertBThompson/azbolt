import { error } from '@sveltejs/kit';
import { OPPORTUNITIES } from '$lib/data.js';

/**
 * One record, or a not-found page. Never another record in its place.
 * @type {import('./$types').PageLoad}
 */
export function load({ params }) {
	const opportunity = Object.hasOwn(OPPORTUNITIES, params.id) ? OPPORTUNITIES[params.id] : null;
	if (!opportunity) error(404, 'Chief has not noticed anything with that id.');
	return { opportunity };
}
