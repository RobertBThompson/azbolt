import { error } from '@sveltejs/kit';
import { PLACEMENT_RULES } from '$lib/data.js';
import { ready } from '$lib/live.js';
import { status, work } from '$lib/state.svelte.js';

/**
 * One record, or a not-found page. Never another record in its place.
 * Signed in, the account's own rule; otherwise a sample one.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	if (status.source === 'live') {
		const mine = Object.hasOwn(work.rules, params.id) ? work.rules[params.id] : null;
		if (!mine) error(404, 'There is no placement rule with that id.');
		return { rule: null, mine };
	}
	const rule = Object.hasOwn(PLACEMENT_RULES, params.id) ? PLACEMENT_RULES[params.id] : null;
	if (!rule) error(404, 'There is no placement rule with that id.');
	return { rule, mine: null };
}
