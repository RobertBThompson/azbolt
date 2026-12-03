import { error } from '@sveltejs/kit';
import { CALENDAR_ITEMS } from '$lib/data.js';

/**
 * One record, or a not-found page. Never another record in its place.
 * @type {import('./$types').PageLoad}
 */
export function load({ params }) {
	const item = Object.hasOwn(CALENDAR_ITEMS, params.id) ? CALENDAR_ITEMS[params.id] : null;
	if (!item) error(404, 'There is no calendar item with that id.');
	return { item };
}
