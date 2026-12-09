import { createPocketBase, pocketBaseReachable } from '@azbolt/lib/pocketbase';
import { PEOPLE, ORGS } from './data.js';
import { cleanLines } from './notes.js';
import {
	linkFromRow,
	orgFromRow,
	orgToRow,
	personFromRow,
	personToRow,
	sphereKey,
	sphereLabel,
	spheresFromRows
} from './rows.js';

/**
 * Chief's data layer.
 *
 * PocketBase is proxied under Chief's own origin at /api, so the client
 * needs no base URL and no CORS config.
 *
 * Every read reports where its rows came from, because showing design
 * placeholders as though they were the user's own records is the one
 * failure this layer must not have. There are three answers:
 *
 *   'live'    real records for the signed-in user
 *   'anon'    a backend is up but nobody is signed in, so the
 *             owner-scoped rules return nothing and fixtures stand in
 *   'fixture' no backend at all — the prototype's normal state
 *
 * 'anon' is kept distinct from 'fixture' because they need different
 * words on screen: one is an invitation to sign in, the other is not.
 */
/** False when users.createRule is closed (invite-only install). */
export const SIGNUP_OPEN = false;

export const pb = createPocketBase('', 'azbolt.chief.pb');

/** @typedef {'live'|'anon'|'fixture'} Source */

/** @type {boolean|null} */
let reachable = null;

/**
 * Checked once per page load. A yes is kept for the session; a no is kept
 * too, until forgetBackend() asks again (Try again, or a slow first answer
 * for someone who is signed in).
 * @param {number} [timeoutMs]
 */
export async function backendUp(timeoutMs) {
	if (reachable === null) reachable = await pocketBaseReachable(pb, timeoutMs);
	return reachable;
}

/** Forget the last answer, so the next backendUp() asks the server again. */
export function forgetBackend() {
	if (reachable !== true) reachable = null;
}

/**
 * True when this browser holds a session, expired or not. Someone with a
 * session must never be shown the sample as though it were theirs: when
 * their records cannot be read they get a retry, not placeholders.
 */
export const hasSession = () => Boolean(pb.authStore.token);

/**
 * @template T
 * @param {() => Promise<T>} live
 * @param {() => T} fixture
 * @returns {Promise<{ data: T, source: Source }>}
 */
async function readOr(live, fixture) {
	let up = await backendUp();
	// "Down" is remembered for the page; PocketBase may have come back
	// since (a restart). Ask once more before giving up.
	if (!up) {
		forgetBackend();
		up = await backendUp();
	}
	// Signed in: the account's own rows or an error the screen shows with
	// a retry. Never the placeholders.
	if (hasSession()) {
		if (!up || !pb.authStore.isValid) throw new Error('Your records could not be reached.');
		return { data: await live(), source: 'live' };
	}
	if (!up) return { data: fixture(), source: 'fixture' };
	return { data: fixture(), source: 'anon' };
}

/** The id every write hangs its `owner` relation on. */
function ownerId() {
	const id = pb.authStore.record?.id;
	if (!id) throw new Error('Not signed in.');
	return id;
}

/** F1 Directory — D1. Leads with the next interaction, not the job title. */
export function listPeople() {
	return readOr(
		async () => {
			const [rows, sph] = await Promise.all([
				pb.collection('people').getFullList({ sort: 'first_name' }),
				pb.collection('spheres').getFullList()
			]);
			// Spheres are records (wave 2), shown by key. Inventing one for a
			// single contact still costs only its name: ensureSpheres makes
			// the record on the way in.
			const { keyOf } = spheresFromRows(sph);
			return rows.map((r) => personFromRow(r, keyOf));
		},
		() =>
			Object.entries(PEOPLE).map(([id, p]) => ({
				id,
				name: p.name,
				meta: `${p.role} · ${p.next}`,
				spheres: p.spheres,
				cadence: p.cadence,
				email: p.email && p.email !== '—' ? p.email : '',
				phone: p.phone ?? '',
				stage: 'now',
				friendship: /** @type {number|null} */ (null)
			}))
	);
}

/**
 * F1 Directory — D4 Organizations.
 *
 * An organization is a person or a grouping of people, and need not
 * include the Chief: "Wife" and "Chief and Wife" are both organizations.
 * It is not a sphere. A sphere is an area of a life — Family, Business,
 * Church — and lives in spheres.js, not here.
 *
 * `kind` comes back as the Build code ('B', 'C', …) either way; the
 * stored coarse kind is mapped in rows.js.
 */
export function listOrganizations() {
	return readOr(
		async () => {
			const rows = await pb.collection('organizations').getFullList({ sort: 'name' });
			return rows.map(orgFromRow);
		},
		() =>
			Object.entries(ORGS).map(([id, o]) => ({
				id,
				name: o.name,
				meta: o.blurb,
				kind: o.code,
				isChief: false
			}))
	);
}

/**
 * Links between organizations. Units are read only off Owner links
 * (decision 5); a Manager holds no share. Live only: there are no
 * fixture rows in this shape (the sample book has its own).
 */
export async function listOrgLinks() {
	if (!(await backendUp()) || !pb.authStore.isValid) return [];
	const rows = await pb.collection('org_links').getFullList();
	return rows.map(linkFromRow);
}

/**
 * A person. Not their organization: that is a separate record which
 * points at the person (decision 3).
 * @param {Parameters<typeof personToRow>[0]} fields
 */
export async function createPerson(fields) {
	const idOf = await ensureSpheres(fields.spheres ?? []);
	return pb.collection('people').create(personToRow(fields, ownerId(), idOf));
}

/**
 * One person, as the screens show them. Null when they are not in this
 * account (or the backend refused the read).
 * @param {string} id
 */
export async function getPerson(id) {
	try {
		const [row, sph] = await Promise.all([
			pb.collection('people').getOne(id),
			pb.collection('spheres').getFullList()
		]);
		return personFromRow(row, spheresFromRows(sph).keyOf);
	} catch {
		return null;
	}
}

/**
 * @param {Parameters<typeof orgToRow>[0]} fields `code` is a Build code
 *   ('B', 'CO', …); the stored `kind` is derived from it.
 */
export function createOrganization(fields) {
	return pb.collection('organizations').create(orgToRow(fields, ownerId()));
}

/**
 * Writes the design fixtures in as real, owned records.
 *
 * A fresh account reads an empty Directory, which is correct but looks
 * identical to a broken one. This makes the round trip visible: the same
 * names arrive back through the API, owned by the signed-in user, and
 * the screens stop saying they are showing placeholders.
 *
 * Not idempotent by itself — the unique index on (owner, name) is what
 * stops a second run duplicating organizations, and the caller only offers
 * it when the live lists come back empty.
 *
 * @returns {Promise<{ people: number, organizations: number }>}
 */
export async function seedDirectory() {
	const owner = ownerId();

	let organizations = 0;
	for (const o of Object.values(ORGS)) {
		await pb
			.collection('organizations')
			.create(orgToRow({ name: o.name, code: o.code, blurb: o.blurb }, owner));
		organizations += 1;
	}

	const idOf = await ensureSpheres(Object.values(PEOPLE).flatMap((p) => p.spheres));
	let people = 0;
	for (const p of Object.values(PEOPLE)) {
		// Fixtures carry one display name; split on the first space so the
		// stored shape matches what the form writes rather than dumping
		// everything into first_name.
		const [first, ...rest] = String(p.name).split(' ');
		await pb.collection('people').create(
			personToRow(
				{
					first_name: first,
					last_name: rest.join(' '),
					role: p.role,
					relationship: p.strength,
					email: p.email,
					phone: p.phone,
					notes: p.notes,
					spheres: p.spheres,
					cadence: p.cadence
				},
				owner,
				idOf
			)
		);
		people += 1;
	}

	return { people, organizations };
}

/* ── Spheres ────────────────────────────────────────────────────────── */

/**
 * Makes sure each sphere key has a record, creating the missing ones,
 * and returns key → id for all of this account's spheres.
 * @param {string[]} wanted sphere keys
 * @returns {Promise<(key: string) => string|null>}
 */
export async function ensureSpheres(wanted) {
	const owner = ownerId();
	const rows = await pb.collection('spheres').getFullList();
	const have = new Set(rows.map((r) => sphereKey(r.name)));
	for (const key of [...new Set(wanted.map(sphereKey))].filter((k) => k && k !== 'all')) {
		if (have.has(key)) continue;
		rows.push(await pb.collection('spheres').create({ name: sphereLabel(key), owner }));
		have.add(key);
	}
	return spheresFromRows(rows).idOf;
}

/**
 * @param {string} name
 * @param {string} [parent] the record id of the sphere it sits under
 */
export function createSphere(name, parent = '') {
	/** @type {Record<string, string>} */
	const row = { name: sphereLabel(name), owner: ownerId() };
	if (parent) row.parent = parent;
	return pb.collection('spheres').create(row);
}

/**
 * Renames a sphere. Everything points at the record id, so no link
 * changes; only the name (and so the key the screens use) does.
 * @param {string} id
 * @param {string} name
 */
export function renameSphereRow(id, name) {
	return pb.collection('spheres').update(id, { name: sphereLabel(name) });
}

/**
 * Sets one pair's overlap (decision 10): 50 or 25 writes the pair's one
 * row, whichever way round it was stored; 0 deletes it.
 * @param {string} aId sphere record id
 * @param {string} bId sphere record id
 * @param {number} level
 * @param {string|null} rowId the pair's existing row, if any
 */
export async function saveOverlap(aId, bId, level, rowId) {
	const col = pb.collection('sphere_overlaps');
	if (!level) {
		if (rowId) await col.delete(rowId);
		return null;
	}
	if (rowId) return col.update(rowId, { overlap: String(level) });
	return col.create({ sphere_a: aId, sphere_b: bId, overlap: String(level), owner: ownerId() });
}

/* ── Everything the book and the queues need, in one go ─────────────── */

const LIVE = [
	'organizations',
	'org_links',
	'people',
	'spheres',
	'sphere_overlaps',
	'assets',
	'valuations',
	'asset_links',
	'claims',
	'liabilities',
	'cash_entries',
	'endeavors',
	'tasks',
	'milestones',
	'jots',
	'reporting',
	'jot_rules',
	'jot_suggestions',
	'asset_categories',
	'rules',
	'plans',
	'asset_groups'
];

/**
 * Every row of this account's that the screens read, by collection.
 * Live only; the caller decides what to show when it is not.
 * @returns {Promise<Record<string, Record<string, any>[]>>}
 */
export async function loadAll() {
	const lists = await Promise.all(
		LIVE.map((c) =>
			pb
				.collection(c)
				.getFullList()
				// A collection a later migration adds reads as empty until the
				// backend has been restarted with it; any other refusal is a failure.
				.catch((/** @type {any} */ e) => {
					if (e?.status === 404) return [];
					throw e;
				})
		)
	);
	return Object.fromEntries(LIVE.map((c, i) => [c, lists[i]]));
}

/** True when reads and writes go to the signed-in account's own rows. */
export async function isLive() {
	return (await backendUp()) && pb.authStore.isValid;
}

/* ── Writes for wave 2 ──────────────────────────────────────────────── */

/**
 * @param {string} collection
 * @param {Record<string, any>} row already shaped by rows.js, owner included
 */
export const createRow = (collection, row) => pb.collection(collection).create(row);

/**
 * @param {string} collection
 * @param {string} id
 * @param {Record<string, any>} patch
 */
export const updateRow = (collection, id, patch) => pb.collection(collection).update(id, patch);

/**
 * @param {string} collection
 * @param {string} id
 */
export const deleteRow = (collection, id) => pb.collection(collection).delete(id);

/** The id every new row is owned by. */
export const myId = () => ownerId();

/* ── Notes (wave 29) ────────────────────────────────────────────────── */

/** @param {Record<string, any>} row */
const notesRow = (row) => ({ id: String(row.id), lines: cleanLines(row.lines) });

/**
 * The signed-in account's one notes row, over PocketBase. A 404 means the
 * server has no notes collection yet (wave 29 not applied); notes.js
 * reads that as 'unavailable' and the device keeps them meanwhile.
 * @type {import('./notes.js').NotesApi}
 */
export const notesApi = {
	async get() {
		const page = await pb.collection('notes').getList(1, 1, { sort: 'created', requestKey: null });
		return page.items[0] ? notesRow(page.items[0]) : null;
	},
	async create(lines) {
		return notesRow(await pb.collection('notes').create({ owner: ownerId(), lines }, { requestKey: null }));
	},
	async update(id, lines) {
		return notesRow(await pb.collection('notes').update(id, { lines }, { requestKey: null }));
	}
};
