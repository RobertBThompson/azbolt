import { error } from '@sveltejs/kit';
import { PEOPLE } from '$lib/data.js';
import { ready } from '$lib/live.js';
import { getPerson } from '$lib/pb.js';
import { status } from '$lib/state.svelte.js';

/**
 * A person, or a not-found page. Never another person in their place.
 * The signed-in account's own record once loaded; the sample directory
 * only when nobody is signed in.
 * @type {import('./$types').PageLoad}
 */
export async function load({ params }) {
	await ready();
	if (status.source === 'live') {
		const person = await getPerson(params.id);
		if (!person) error(404, 'There is no person with that id in your directory.');
		return { person };
	}
	const fixture = Object.hasOwn(PEOPLE, params.id) ? PEOPLE[params.id] : null;
	if (!fixture) error(404, 'There is no person with that id in your directory.');
	const [first, ...rest] = String(fixture.name).split(' ');
	return {
		person: {
			id: params.id,
			first: fixture.first ?? first,
			first_name: fixture.first ?? first,
			last_name: rest.join(' '),
			name: fixture.name,
			role: fixture.role,
			relationship: fixture.strength ?? '',
			spheres: fixture.spheres ?? [],
			cadence: fixture.cadence ?? '',
			email: fixture.email ?? '',
			phone: fixture.phone ?? '',
			notes: fixture.notes ?? '',
			strength: fixture.strength ?? '',
			last: fixture.last ?? '',
			next: fixture.next ?? '',
			endeavors: fixture.endeavors ?? ''
		}
	};
}
