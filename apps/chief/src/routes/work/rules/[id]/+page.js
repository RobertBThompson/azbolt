import { ruleOf } from '$lib/work.svelte.js';
import { mustExist } from '$lib/notfound.js';

/** A rule, the account's own or, signed out, a sample. */
export async function load({ params, parent }) {
	await parent();
	mustExist(ruleOf(params.id ?? ''), 'rule', '/work/rules', 'All rules');
	return {};
}
