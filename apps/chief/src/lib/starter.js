import { ORGS, PEOPLE } from './data.js';
import { orgToRow, personToRow, sphereKey, sphereLabel, spheresFromRows } from './rows.js';

/**
 * What a brand-new account starts with (4 Dec 2026 decision, plan
 * section 1). It replaces the whole sample written on first load:
 *
 *   · three spheres, FAMILY, CHURCH and BUSINESS;
 *   · the account's own Chief organization (the Main account is added by
 *     ensureFoundations on the same load);
 *   · a few examples: three people and two organizations, taken from the
 *     sample under the same names, so Load sample data later reuses them
 *     instead of doubling them.
 *
 * The full sample stays opt-in behind Settings → Your data → Load sample
 * data. The starter is recorded in users.chief_sample under `starter`
 * only: it has no `created` list and no `complete: false`, so the account
 * still reads as "no sample loaded" and Load sample data stays offered.
 * Having a chief_sample at all is what stops a second starter (canSeed).
 *
 * It takes the PocketBase client as an argument and imports nothing from
 * SvelteKit, like seed.js.
 */

export const STARTER_SPHERES = ['FAMILY', 'CHURCH', 'BUSINESS'];

/**
 * Sample people used as examples, with the starter's own spheres: between
 * them they cover all three starter spheres and none other.
 * @type {{ key: keyof typeof PEOPLE, spheres: string[] }[]}
 */
export const STARTER_PEOPLE = [
	{ key: 'june', spheres: ['family', 'church'] },
	{ key: 'maia', spheres: ['family'] },
	{ key: 'dev', spheres: ['business'] }
];

/** @type {{ key: keyof typeof ORGS, spheres: string[] }[]} */
export const STARTER_ORGS = [
	{ key: 'household', spheres: ['family'] },
	{ key: 'azbolt', spheres: ['business'] }
];

/** @param {unknown} s */
const same = (s) => String(s ?? '').trim().toLowerCase();

/**
 * The name of the account's own organization: the account's name, or
 * "Me" until it has one.
 * @param {Record<string, any>|null|undefined} user
 */
export function chiefNameOf(user) {
	const n = String(user?.name ?? '').trim();
	return n || 'Me';
}

/**
 * Writes the starter set into the signed-in account. The caller checks
 * canSeed (an empty account that was never given anything).
 * @param {any} pb a PocketBase client, signed in
 * @param {Date} [now]
 * @returns {Promise<Record<string, string[]>>} ids written, by collection
 */
export async function startAccount(pb, now = new Date()) {
	const user = pb.authStore.record;
	const owner = user?.id;
	if (!owner) throw new Error('Not signed in.');

	// Claimed first, so a second tab or device that loads at the same
	// moment sees a chief_sample and does not start the account again.
	const at = now.toISOString();
	await pb.collection('users').update(owner, { chief_sample: { starter: { at, done: false } } });

	/** @type {Record<string, string[]>} */
	const made = {};
	/** @param {string} c @param {Record<string, any>} row */
	const put = async (c, row) => {
		const r = await pb.collection(c).create(row);
		(made[c] ??= []).push(r.id);
		return r;
	};

	try {
		/* Spheres: the three, reusing any the account already has. */
		/** @type {Record<string, any>[]} */
		const spheres = await pb.collection('spheres').getFullList();
		const have = new Set(spheres.map((r) => sphereKey(r.name)));
		let sort = spheres.length;
		for (const name of STARTER_SPHERES) {
			if (have.has(sphereKey(name))) continue;
			spheres.push(await put('spheres', { name: sphereLabel(name), sort: (sort += 1), owner }));
			have.add(sphereKey(name));
		}
		const { idOf } = spheresFromRows(spheres);

		/* The account's own organization, unless it already has one. */
		/** @type {Record<string, any>[]} */
		const orgs = await pb.collection('organizations').getFullList();
		if (!orgs.some((o) => o.is_chief)) {
			const chief = await put(
				'organizations',
				orgToRow(
					{ name: chiefNameOf(user), code: 'C', blurb: 'Your own organization', spheres: ['family'], is_chief: true },
					owner,
					idOf
				)
			);
			orgs.push(chief);
		}

		/* Example people. */
		/** @type {Record<string, any>[]} */
		const people = await pb.collection('people').getFullList();
		for (const { key, spheres: keys } of STARTER_PEOPLE) {
			const p = PEOPLE[key];
			if (!p || people.some((r) => same(`${r.first_name} ${r.last_name}`) === same(p.name))) continue;
			const [first, ...rest] = String(p.name).split(' ');
			await put(
				'people',
				personToRow(
					{
						first_name: first,
						last_name: rest.join(' '),
						role: p.role,
						relationship: p.strength,
						email: p.email,
						phone: p.phone,
						notes: p.notes,
						spheres: keys,
						cadence: p.cadence
					},
					owner,
					idOf
				)
			);
		}

		/* Example organizations. */
		for (const { key, spheres: keys } of STARTER_ORGS) {
			const o = ORGS[key];
			if (!o || orgs.some((r) => same(r.name) === same(o.name))) continue;
			await put('organizations', orgToRow({ name: o.name, code: o.code, blurb: o.blurb, spheres: keys }, owner, idOf));
		}
	} finally {
		await pb.collection('users').update(owner, { chief_sample: { starter: { at, done: true, made } } });
	}
	return made;
}
