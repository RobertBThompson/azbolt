import { redirect } from '@sveltejs/kit';

/**
 * Organizations are on the People tab now, every card an organization
 * (Robert, 2 Dec). The old address still works: it opens that list on
 * Organizations.
 */
export function load({ url }) {
	const added = url.searchParams.get('added');
	redirect(307, `/people?show=organizations${added ? `&added=${added}` : ''}`);
}
