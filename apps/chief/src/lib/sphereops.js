/**
 * Deleting a sphere (decision 24).
 *
 * A sphere is the Chief's own word for part of their life, so any of them
 * can go, the usual seven included. What uses it is said first: the
 * people and organizations in it, and how many overlaps it has. On
 * confirming, it is taken off each of them (they stay, in their other
 * spheres or in none), its overlaps go, and then the sphere itself.
 * Nothing else is touched.
 *
 * Takes a signed-in PocketBase client, so it can be tested on its own.
 */

/** The collections that list spheres, as relation fields called `spheres`. */
export const SPHERE_USERS = /** @type {const} */ (['people', 'organizations']);

/**
 * @param {any} pb the PocketBase client (for pb.filter)
 * @param {string} id sphere record id
 * @returns {string} a filter for overlaps on either side of it
 */
const pairFilter = (pb, id) => pb.filter('sphere_a = {:id} || sphere_b = {:id}', { id });

/**
 * Rows whose `spheres` list holds this sphere. pb.filter() quotes and escapes
 * the id, so it cannot change the meaning of the filter.
 * @param {any} pb
 * @param {string} id sphere record id
 */
const usesFilter = (pb, id) => pb.filter('spheres ~ {:id}', { id });

/**
 * What uses a sphere.
 * @param {any} pb
 * @param {string} id sphere record id
 * @returns {Promise<{ people: number, organizations: number, overlaps: number }>}
 */
export async function sphereUsage(pb, id) {
	assertId(id);
	/** @param {string} c @param {string} filter */
	const count = async (c, filter) => (await pb.collection(c).getList(1, 1, { filter, fields: 'id' })).totalItems;
	return {
		people: await count('people', usesFilter(pb, id)),
		organizations: await count('organizations', usesFilter(pb, id)),
		overlaps: await count('sphere_overlaps', pairFilter(pb, id))
	};
}

/**
 * Takes a sphere off everything that lists it, removes its overlaps, then
 * removes the sphere.
 * @param {any} pb
 * @param {string} id sphere record id
 * @returns {Promise<{ people: number, organizations: number, overlaps: number }>} how many were changed
 */
export async function deleteSphere(pb, id) {
	assertId(id);
	await pb.collection('spheres').getOne(id, { fields: 'id' }); // the account's own, or a 404
	const out = { people: 0, organizations: 0, overlaps: 0 };
	for (const c of SPHERE_USERS) {
		const rows = await pb.collection(c).getFullList({ filter: usesFilter(pb, id), fields: 'id,spheres' });
		for (const r of rows) {
			const left = (r.spheres ?? []).filter((/** @type {string} */ s) => s !== id);
			if (left.length === (r.spheres ?? []).length) continue;
			await pb.collection(c).update(r.id, { spheres: left });
			out[c] += 1;
		}
	}
	for (const o of await pb.collection('sphere_overlaps').getFullList({ filter: pairFilter(pb, id), fields: 'id' })) {
		await pb.collection('sphere_overlaps').delete(o.id);
		out.overlaps += 1;
	}
	await pb.collection('spheres').delete(id);
	return out;
}

/** PocketBase ids are 15 lower-case letters and digits; nothing else goes into a filter. */
function assertId(/** @type {string} */ id) {
	if (!/^[a-z0-9]{15}$/.test(String(id))) throw new Error('Not a sphere id.');
}
