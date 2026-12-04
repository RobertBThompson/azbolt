import { describe, expect, it } from 'vitest';
import { STARTER_ORGS, STARTER_PEOPLE, STARTER_SPHERES, chiefNameOf, startAccount } from './starter.js';
import { canSeed, canLoadSample, sampleStateOf } from './seed.js';

/** An in-memory stand-in for the PocketBase client, enough for the starter. */
function fakePb(user = { id: 'u1', name: 'Pat Doe' }, seed = /** @type {Record<string, any[]>} */ ({})) {
	/** @type {Record<string, any[]>} */
	const db = { users: [{ ...user }], ...structuredClone(seed) };
	let n = 0;
	const pb = {
		db,
		authStore: { record: db.users[0] },
		/** @param {string} c */
		collection: (c) => ({
			getFullList: async () => [...(db[c] ?? [])],
			getList: async () => ({ totalItems: (db[c] ?? []).length, items: (db[c] ?? []).slice(0, 1) }),
			/** @param {any} row */
			create: async (row) => {
				const r = { id: `${c}_${(n += 1)}`, ...row };
				(db[c] ??= []).push(r);
				return r;
			},
			/** @param {string} id @param {any} patch */
			update: async (id, patch) => {
				const r = (db[c] ?? []).find((x) => x.id === id);
				Object.assign(r, patch);
				return r;
			}
		})
	};
	return pb;
}

describe('startAccount', () => {
	it('writes three spheres, the Chief organization and the examples', async () => {
		const pb = fakePb();
		await startAccount(pb);
		expect(pb.db.spheres.map((s) => s.name)).toEqual(STARTER_SPHERES);
		const chief = pb.db.organizations.filter((o) => o.is_chief);
		expect(chief.map((o) => o.name)).toEqual(['Pat Doe']);
		expect(pb.db.people).toHaveLength(STARTER_PEOPLE.length);
		expect(pb.db.organizations).toHaveLength(1 + STARTER_ORGS.length);
		// No sphere beyond the three, and nobody in Australian Rugby.
		const ids = new Set(pb.db.spheres.map((s) => s.id));
		for (const r of [...pb.db.people, ...pb.db.organizations]) for (const s of r.spheres ?? []) expect(ids.has(s)).toBe(true);
	});

	it('leaves the account as "no sample loaded", so Load sample data stays offered', async () => {
		const pb = fakePb();
		await startAccount(pb);
		const u = pb.db.users[0];
		expect(u.chief_sample.starter.done).toBe(true);
		expect(sampleStateOf(u)).toBe('none');
		expect(canLoadSample(pb)).toBe(true);
		expect(await canSeed(pb)).toBe(false);
	});

	it('reuses spheres and organizations the account already has', async () => {
		const pb = fakePb({ id: 'u1', name: '' }, {
			spheres: [{ id: 's1', name: 'Family' }],
			organizations: [{ id: 'o1', name: 'Mine', is_chief: true }]
		});
		await startAccount(pb);
		expect(pb.db.spheres.filter((s) => s.name.toLowerCase() === 'family')).toHaveLength(1);
		expect(pb.db.organizations.filter((o) => o.is_chief)).toHaveLength(1);
	});

	it('names the Chief organization "Me" until the account has a name', () => {
		expect(chiefNameOf({ name: '  ' })).toBe('Me');
		expect(chiefNameOf({ name: 'Robert' })).toBe('Robert');
	});
});
