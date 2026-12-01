import { jots, jotOf, load as loadJots } from '$lib/jots.svelte.js';
import { listOrganizations } from '$lib/pb.js';
import { load as loadSpheres, spheres } from '$lib/spheres.svelte.js';
import { mustExist } from '$lib/notfound.js';

/**
 * A jot in the Task it queue. Read with the organizations, to say whose
 * it is, and the spheres, to say which.
 */
export async function load({ params }) {
	if (!jots.loaded) await loadJots();
	if (!spheres.loaded) await loadSpheres();
	mustExist(jotOf(params.id ?? ''), 'jot', '/', 'Back home');
	return { orgs: await listOrganizations() };
}
