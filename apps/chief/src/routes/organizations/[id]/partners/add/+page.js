import { getOrganization } from '$lib/pb.js';
import { openBook } from '$lib/book.svelte.js';
import { open as openWork } from '$lib/work.svelte.js';
import { mustExist } from '$lib/notfound.js';

/**
 * The organization being given an owner or a manager, with the links it
 * already has (the book) and its endeavors (the work), so the checks
 * see everything before anything is saved.
 */
export async function load({ params }) {
	const org = mustExist(
		await getOrganization(params.id ?? ''),
		'organization',
		'/people',
		'People and organizations'
	);
	await Promise.all([openBook(), openWork()]);
	return { org };
}
