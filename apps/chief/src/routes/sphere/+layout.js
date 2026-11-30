import { load as loadSpheres, spheres } from '$lib/spheres.svelte.js';
import { open as openWork } from '$lib/work.svelte.js';

/**
 * The Sphere tab says what is in each sphere, which needs the spheres
 * and the endeavors and tasks that reach them, read before the screen
 * is built.
 */
export async function load() {
	if (!spheres.loaded) await loadSpheres();
	await openWork();
	return {};
}
