import { openBook } from '$lib/book.svelte.js';
import { listOrganizations, listPeople } from '$lib/pb.js';
import { load as loadSpheres, spheres } from '$lib/spheres.svelte.js';
import { open as openWork } from '$lib/work.svelte.js';

/**
 * The People tab's cards are organizations, each with small stamps for
 * its open tasks and the assets it holds, so the work and the asset book
 * are read before the list is drawn.
 */
export async function load() {
	await Promise.all([spheres.loaded ? null : loadSpheres(), openWork(), openBook()]);
	const [orgs, people] = await Promise.all([listOrganizations(), listPeople()]);
	return { orgs, people };
}
