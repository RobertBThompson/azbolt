import { error } from '@sveltejs/kit';
import { ENTITIES, entityById } from '$lib/data/seed.js';

/** Prerender every measured entity, so profiles open offline. */
/** @type {import('./$types').EntryGenerator} */
export function entries() {
	return ENTITIES.map((e) => ({ id: e.id }));
}

/** @type {import('./$types').PageLoad} */
export function load({ params }) {
	const en = entityById(params.id);
	if (!en) error(404, 'Not measured');
	return { en };
}
