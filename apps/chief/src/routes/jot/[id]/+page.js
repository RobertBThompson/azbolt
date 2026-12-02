import { jots, jotOf, load as loadJots } from '$lib/jots.svelte.js';
import { listOrganizations } from '$lib/pb.js';
import { load as loadSpheres, spheres } from '$lib/spheres.svelte.js';
import { open as openWork } from '$lib/work.svelte.js';
import { mustExist } from '$lib/notfound.js';

/**
 * A jot in the Task it queue. Read with the organizations, to say whose
 * it is; the spheres, to say which; and the work, to find the sphere's
 * Build endeavor the task goes under.
 */
export async function load({ params }) {
	if (!jots.loaded) await loadJots();
	if (!spheres.loaded) await loadSpheres();
	mustExist(jotOf(params.id ?? ''), 'jot', '/', 'Back home');
	const [orgs] = await Promise.all([listOrganizations(), openWork()]);
	return { orgs };
}
