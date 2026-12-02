import { getPlan, pushedFrom } from '$lib/pb.js';
import { mustExist } from '$lib/notfound.js';

/**
 * A business plan, with what it has pushed out. A plan opened under the
 * wrong sphere is the plan still: its own sphere is the one it says.
 */
export async function load({ params, parent }) {
	await parent();
	const plan = mustExist(
		await getPlan(params.id ?? '').catch(() => null),
		'business plan',
		`/sphere/${params.key}`,
		'Back to the sphere'
	);
	const pushed = await pushedFrom(plan.id).catch(() => ({ endeavors: [], assets: [] }));
	return { plan, pushed };
}
