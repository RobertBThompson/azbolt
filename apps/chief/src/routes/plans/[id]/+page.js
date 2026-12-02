import { redirect } from '@sveltejs/kit';
import { getPlan } from '$lib/pb.js';
import { mustExist } from '$lib/notfound.js';

/**
 * A plan by its id alone, from a record that points back at it (an
 * endeavor or an asset it pushed out), sent on to its sphere's address.
 */
export async function load({ params }) {
	const plan = mustExist(
		await getPlan(params.id ?? '').catch(() => null),
		'business plan',
		'/sphere',
		'Your spheres'
	);
	redirect(307, `/sphere/${plan.sphere}/plans/${plan.id}`);
}
