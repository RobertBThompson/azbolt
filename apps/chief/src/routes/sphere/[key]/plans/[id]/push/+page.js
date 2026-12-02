import { getPlan } from '$lib/pb.js';
import { mustExist } from '$lib/notfound.js';

/** The plan whose paragraph is being pushed out. */
export async function load({ params, parent }) {
	await parent();
	const plan = mustExist(
		await getPlan(params.id ?? '').catch(() => null),
		'business plan',
		`/sphere/${params.key}`,
		'Back to the sphere'
	);
	return { plan };
}
