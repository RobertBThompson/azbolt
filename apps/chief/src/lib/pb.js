import { createPocketBase, pocketBaseReachable } from '@azbolt/lib/pocketbase';
import { sampleWork } from './work.js';
import { sampleRules } from './rules.js';
import { PEOPLE, ORGS } from './data.js';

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
 *   'error'   signed in, and the read failed
 *
 * 'anon' is kept distinct from 'fixture' because they need different
 * words on screen: one is an invitation to sign in, the other is not.
 *
 * 'error' returns nothing rather than fixtures. A signed-in account
 * shown design placeholders after a failed read cannot tell them from
 * its own records, and a note at the foot of the screen is not enough
 * when the rows above it look like data. The screen says the read
 * failed and offers to try again.
 */
export const pb = createPocketBase('', 'azbolt.chief.pb');

/* The SDK cancels a request when an identical one starts before it
   finishes, and the cancelled one fails. Two screens asking for the
   same list at once is ordinary here — a layout and the page under it
   — and one of them must not be told the server is down. */
pb.autoCancellation(false);

/** @typedef {'live'|'anon'|'fixture'|'error'} Source */

/** @type {boolean|null} */
let reachable = null;

/** Checked once per page load; the answer does not change mid-session. */
export async function backendUp() {
	if (reachable === null) reachable = await pocketBaseReachable(pb);
	return reachable;
}

/**
 * @template T
 * @param {() => Promise<T>} live
 * @param {() => T} fixture
 * @param {T} empty  what a failed read shows: nothing of this kind
 * @returns {Promise<{ data: T, source: Source, error?: string }>}
 */
async function readOr(live, fixture, empty) {
	if (!(await backendUp())) return { data: fixture(), source: 'fixture' };
	if (!pb.authStore.isValid) return { data: fixture(), source: 'anon' };
	try {
		return { data: await live(), source: 'live' };
	} catch (/** @type {any} */ err) {
		return {
			data: empty,
			source: 'error',
			error: err?.message || 'The server did not answer.'
		};
	}
}

/** What still leans on a record of each kind, for the message when it cannot go. */
const HELD_BY = {
	organizations:
		'It still has liabilities, cash entries or endeavors under it. Delete those, or move them to another organization, first.'
};

/**
 * Delete a record for good.
 *
 * What hangs off it goes with it where that is the only sensible
 * reading — an asset's values, history, proofs and ownership links.
 * Where something else would be left pointing at nothing, the server
 * refuses, and this says what is in the way instead of a status code.
 * @param {string} collection
 * @param {string} id
 */
export async function destroy(collection, id) {
	try {
		await pb.collection(collection).delete(id);
	} catch (/** @type {any} */ err) {
		if (err?.status === 404) return; // already gone
		if (err?.status === 400) {
			throw new Error(
				/** @type {Record<string, string>} */ (HELD_BY)[collection] ??
					'Something else still depends on it. Delete that first.'
			);
		}
		throw err;
	}
}

/** The id every write hangs its `owner` relation on. */
function ownerId() {
	const id = pb.authStore.record?.id;
	if (!id) throw new Error('Not signed in.');
	return id;
}

/** @param {Record<string, any>} p */
const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(' ');

/* ── Directory ──────────────────────────────────────────────────────── */

/**
 * @typedef {{ id: string, first_name: string, last_name: string, name: string,
 *             role: string, relationship: string, email: string, phone: string,
 *             notes: string, spheres: string[], organization: string }} PersonRow
 *
 * `organization` is the person's own type C organization (decision 3):
 * made with them, named for them, in the same spheres. It is what a jot,
 * an asset or an endeavor is filed under when it is theirs.
 */

/** @param {Record<string, any>} r @returns {PersonRow} */
function person(r) {
	return {
		id: r.id,
		first_name: r.first_name ?? '',
		last_name: r.last_name ?? '',
		name: fullName(r),
		role: r.role ?? '',
		relationship: r.relationship ?? '',
		email: r.email ?? '',
		phone: r.phone ?? '',
		notes: r.notes ?? '',
		spheres: Array.isArray(r.spheres) ? r.spheres : [],
		organization: r.organization ?? ''
	};
}

/** F1 Directory — D1. */
export function listPeople() {
	return readOr(
		async () => {
			const rows = await pb
				.collection('people')
				.getFullList({ sort: 'first_name', filter: 'archived = null' });
			return rows.map((r) => ({
				id: r.id,
				name: fullName(r),
				meta: [r.role, r.relationship].filter(Boolean).join(' · '),
				spheres: Array.isArray(r.spheres) ? r.spheres : [],
				/* For the card: their organization, and the ways to reach them. */
				organization: r.organization ?? '',
				phone: r.phone ?? '',
				email: r.email ?? ''
			}));
		},
		() =>
			Object.entries(PEOPLE).map(([id, p]) => ({
				id,
				name: p.name,
				meta: `${p.role} · ${p.next}`,
				spheres: p.spheres,
				organization: '',
				phone: '',
				email: ''
			})),
		[]
	);
}

/**
 * One person, or null when this account has no such record. A missing
 * record and a failed read are different answers, so only a 404 is
 * turned into null; anything else is thrown for the screen to report.
 * @param {string} id
 * @returns {Promise<PersonRow|null>}
 */
export async function getPerson(id) {
	if (!(await signedInLive())) return null;
	return orNull(async () => person(await pb.collection('people').getOne(id)));
}

/**
 * Add a person, and with them their own organization.
 *
 * A person is a type C organization (decision 3; Robert, 1 Dec: "I added
 * a person, and that should have automatically added an organization").
 * The organization is made first, named for them and in the same
 * spheres, so a person never exists without one. If the person then
 * fails to save, the organization is taken back out.
 *
 * @param {{ first_name: string, last_name?: string, role?: string,
 *           relationship?: string, email?: string, phone?: string, notes?: string,
 *           spheres?: string[] }} fields
 * @returns {Promise<PersonRow>}
 */
export async function createPerson(fields) {
	const name = [fields.first_name, fields.last_name].filter((s) => s?.trim()).join(' ');
	const org = await pb.collection('organizations').create({
		name: await freeOrgName(name),
		code: 'C',
		spheres: fields.spheres ?? [],
		owner: ownerId()
	});
	try {
		return person(
			await pb.collection('people').create({ ...fields, organization: org.id, owner: ownerId() })
		);
	} catch (err) {
		await pb
			.collection('organizations')
			.delete(org.id)
			.catch(() => {});
		throw err;
	}
}

/**
 * Change a person. Their name and spheres are their organization's too,
 * so those follow; an older person with no organization gets one now.
 * @param {string} id
 * @param {Partial<Omit<PersonRow, 'id'|'name'|'organization'>>} fields
 * @returns {Promise<PersonRow>}
 */
export async function updatePerson(id, fields) {
	const row = person(await pb.collection('people').update(id, fields));
	const renamed = 'first_name' in fields || 'last_name' in fields;
	if (!row.organization) {
		const org = await pb.collection('organizations').create({
			name: await freeOrgName(row.name),
			code: 'C',
			spheres: row.spheres,
			owner: ownerId()
		});
		return person(await pb.collection('people').update(id, { organization: org.id }));
	}
	/** @type {Record<string, any>} */
	const follow = {};
	if ('spheres' in fields) follow.spheres = row.spheres;
	if (renamed) follow.name = await freeOrgName(row.name, row.organization);
	if (Object.keys(follow).length)
		await pb.collection('organizations').update(row.organization, follow);
	return row;
}

/**
 * Delete a person, and their organization with them when nothing is
 * under it. One that still owns or owes something stays, and the answer
 * says so, so nothing it holds is lost with it.
 * @param {string} id
 * @returns {Promise<string>} a line to show when the organization stayed
 */
export async function deletePerson(id) {
	const row = await pb.collection('people').getOne(id);
	await pb.collection('people').delete(id);
	if (!row.organization) return '';
	try {
		await pb.collection('organizations').delete(row.organization);
		return '';
	} catch {
		return 'Their organization still holds or owes something, so it stays under Organizations.';
	}
}

/**
 * A name no other organization of this account has: organization names
 * are unique per account, and two people can share a name, or a person
 * an organization's.
 * @param {string} name
 * @param {string} [except]  the organization being renamed, which may keep its own name
 */
async function freeOrgName(name, except = '') {
	const base = name.trim() || 'Unnamed';
	const taken = new Set(
		(
			await pb
				.collection('organizations')
				.getFullList({ fields: 'id,name', filter: pb.filter('name ~ {:n}', { n: base }) })
		)
			.filter((o) => o.id !== except)
			.map((o) => o.name)
	);
	for (let n = 1; ; n++) {
		const tryName = n === 1 ? base : `${base} ${n}`;
		if (!taken.has(tryName)) return tryName;
	}
}

/**
 * `person` is set on a person's own organization: the person it is.
 * @typedef {{ id: string, name: string, code: string, charter: string,
 *             blurb: string, spheres: string[], self: boolean, person: string,
 *             units: number }} OrgRow  `units` is how many shares it is split
 *   into, or 0 for the usual 10,000.
 */

/** @param {Record<string, any>} r @returns {OrgRow} */
function organization(r) {
	return {
		id: r.id,
		name: r.name ?? '',
		code: r.code ?? '',
		charter: r.charter ?? '',
		blurb: r.blurb ?? '',
		spheres: Array.isArray(r.spheres) ? r.spheres : [],
		self: r.is_self === true,
		person: '',
		units: r.units ?? 0
	};
}

/**
 * Mark each person's own organization with the person it is.
 * @param {OrgRow[]} list
 */
async function withPeople(list) {
	const folk = await pb.collection('people').getFullList({ fields: 'id,organization' });
	const of = new Map(folk.filter((p) => p.organization).map((p) => [p.organization, p.id]));
	return list.map((o) => ({ ...o, person: of.get(o.id) ?? '' }));
}

/**
 * F1 Directory — D4 Organizations.
 *
 * An organization is a person or a grouping of people, and need not
 * include the Chief: "Wife" and "Chief and Wife" are both organizations.
 * It is not a sphere. A sphere is an area of a life — Family, Business,
 * Church — and lives in spheres.js, not here.
 *
 * The Chief's own organization leads the list. It is made here, the
 * first time the list is read, so an account never has to be told to
 * create itself.
 */
export function listOrganizations() {
	return readOr(
		async () => {
			await selfOrganization();
			const rows = await pb
				.collection('organizations')
				.getFullList({ sort: 'name', filter: 'archived = null' });
			const list = await withPeople(rows.map(organization));
			return [...list.filter((o) => o.self), ...list.filter((o) => !o.self)];
		},
		() =>
			Object.entries(ORGS).map(([id, o]) => ({
				id,
				name: o.name,
				code: o.code,
				charter: o.charter,
				blurb: o.blurb,
				spheres: o.spheres,
				self: false,
				person: '',
				units: 0
			})),
		[]
	);
}

/**
 * @param {string} id
 * @returns {Promise<OrgRow|null>}
 */
export async function getOrganization(id) {
	if (!(await signedInLive())) return null;
	return orNull(
		async () =>
			(await withPeople([organization(await pb.collection('organizations').getOne(id))]))[0]
	);
}

/**
 * `code` is one of the nine organization types, not a free label:
 * C, B, CO, CC, DO, DB, P, DN, CN.
 * @param {{ name: string, code: string, blurb?: string, charter?: string, spheres?: string[] }} fields
 * @returns {Promise<OrgRow>}
 */
export async function createOrganization(fields) {
	return organization(await pb.collection('organizations').create({ ...fields, owner: ownerId() }));
}

/**
 * @param {string} id
 * @param {{ name?: string, code?: string, blurb?: string, charter?: string, spheres?: string[], units?: number }} fields
 * @returns {Promise<OrgRow>}
 */
export async function updateOrganization(id, fields) {
	const row = organization(await pb.collection('organizations').update(id, fields));
	/* A person's own organization: the person is in the same spheres. */
	if ('spheres' in fields) {
		const who = await pb
			.collection('people')
			.getFirstListItem(pb.filter('organization = {:o}', { o: id }))
			.catch(() => null);
		if (who) await pb.collection('people').update(who.id, { spheres: row.spheres });
	}
	return row;
}

/**
 * The Chief's own organization: type C, one per account.
 *
 * No person owns anything, the Chief included. What the Chief holds is
 * held by this record, so every figure that says "yours" is a figure
 * about it. Made on first need rather than at sign-up, because an
 * account opened before this existed must end up with one too.
 * @returns {Promise<OrgRow>}
 */
export async function selfOrganization() {
	const mine = () =>
		pb.collection('organizations').getFirstListItem('is_self = true && archived = null');
	try {
		return organization(await mine());
	} catch (/** @type {any} */ err) {
		if (err?.status !== 404) throw err;
	}
	const user = pb.authStore.record;
	const name = user?.name || String(user?.email ?? '').split('@')[0] || 'Me';
	const make = (/** @type {string} */ n) =>
		pb.collection('organizations').create({ name: n, code: 'C', is_self: true, owner: ownerId() });
	try {
		return organization(await make(name));
	} catch {
		// Either another tab made it a moment ago, or an organization
		// already carries this name. Look again before trying a name
		// that cannot collide.
		try {
			return organization(await mine());
		} catch {
			return organization(await make(`${name} (me)`));
		}
	}
}

/** A live backend with somebody signed in: the only state with records to fetch. */
async function signedInLive() {
	return (await backendUp()) && pb.authStore.isValid;
}

/**
 * @template T
 * @param {() => Promise<T>} read
 * @returns {Promise<T|null>}
 */
async function orNull(read) {
	try {
		return await read();
	} catch (/** @type {any} */ err) {
		if (err?.status === 404) return null;
		throw err;
	}
}

/* ── Spheres ────────────────────────────────────────────────────────── */

/**
 * `parent` is the sphere it sits inside as a branch, or '' at the top.
 * @typedef {{ id: string, name: string, hue: string, blurb: string, parent: string }} SphereRow
 */

/** @param {any} r @returns {SphereRow} */
const sphereRow = (r) => ({
	id: r.id,
	name: r.name,
	hue: r.hue ?? '',
	blurb: r.blurb ?? '',
	parent: r.parent ?? ''
});

/** A Chief's own spheres, in the order they were made. */
export function listSpheres() {
	return readOr(
		async () => {
			const rows = await pb
				.collection('spheres')
				.getFullList({ sort: 'created', filter: 'archived = null && retired = false' });
			return rows.map(sphereRow);
		},
		() => [],
		[]
	);
}

/**
 * @param {string} name
 * @param {string} [blurb]  what the sphere is for, in a line
 * @param {string} [hue]
 * @param {string} [parent]  the sphere it sits inside, as a branch
 * @returns {Promise<SphereRow>}
 */
export async function writeSphere(name, blurb = '', hue = '', parent = '') {
	const row = await pb.collection('spheres').create({
		name: name.trim(),
		blurb: blurb.trim(),
		hue,
		retired: false,
		...(parent ? { parent } : {}),
		owner: ownerId()
	});
	return sphereRow(row);
}

/**
 * An organization's General endeavor: its default, where a task for it
 * goes when no other endeavor is named (stakes and sight, step 2). Made
 * the first time it is needed, and only once: an existing one is found
 * on the server first. With no organization given, it is your own.
 * @param {string} [orgId]
 * @returns {Promise<import('./work.js').Endeavor>}
 */
export async function generalEndeavorFor(orgId = '') {
	const org = orgId || (await selfOrganization())?.id;
	if (!org) throw new Error('There is no organization to put it under yet.');
	try {
		return endeavor(
			await pb
				.collection('endeavors')
				.getFirstListItem(
					pb.filter('organization = {:org} && general = true && archived = null', { org })
				)
		);
	} catch (/** @type {any} */ err) {
		if (err?.status !== 404) throw err;
	}
	return endeavor(
		await pb.collection('endeavors').create({
			name: 'General',
			outcome: '',
			organization: org,
			stage: 'Now',
			general: true,
			owner: ownerId()
		})
	);
}

/**
 * A sphere's name, what it is for, and, when given, what it sits inside
 * ('' for the top).
 * @param {string} id
 * @param {{ name: string, blurb: string, parent?: string }} f
 */
export async function updateSphere(id, f) {
	const row = await pb.collection('spheres').update(id, {
		name: f.name.trim(),
		blurb: f.blurb.trim(),
		...(f.parent !== undefined ? { parent: f.parent || null } : {})
	});
	return sphereRow(row);
}

/**
 * Delete a sphere. People and organizations that were in it simply
 * stop being in it; its branches have already moved up (spheres.svelte.js).
 * @param {string} id
 */
export function retireSphere(id) {
	return destroy('spheres', id);
}

/* ── Jots ───────────────────────────────────────────────────────────── */

/**
 * @typedef {{ id: string, text: string, created: string,
 *             organization: string, sphere: string, sphered: string,
 *             cleared: string, task: string }} JotRow
 */

/** @param {Record<string, any>} r @returns {JotRow} */
const jotRow = (r) => ({
	id: r.id,
	text: r.text,
	created: r.created,
	organization: r.organization ?? '',
	sphere: r.sphere ?? '',
	sphered: r.sphered ?? '',
	cleared: r.cleared ?? '',
	task: r.task ?? ''
});

/**
 * Jots still in a queue, newest first: thrown and waiting to be sphered,
 * or sphered and waiting under Task it for what is done with them next.
 * A jot leaves the queue when it becomes a task or is set aside
 * (`cleared`), and is still found under the person or organization it
 * was filed for.
 */
export function listJots() {
	return readOr(
		async () => {
			const rows = await pb.collection('jots').getFullList({
				sort: '-created',
				filter: 'archived = null && cleared = null'
			});
			return rows.map(jotRow);
		},
		() => [],
		[]
	);
}

/**
 * Every jot filed under one person's or organization's name, newest
 * first, whether still waiting or done with.
 * @param {string} organization
 */
export async function jotsFor(organization) {
	const rows = await pb.collection('jots').getFullList({
		sort: '-created',
		filter: pb.filter('archived = null && organization = {:o}', { o: organization })
	});
	return rows.map(jotRow);
}

/**
 * Sphere a jot: the person or organization it is for, and which of its
 * spheres (Robert, 1 Dec: "if I choose my wife, it will have church and
 * family next"). The sphere is always one the organization is in; the
 * screen offers only those, or puts the organization in the one chosen
 * when it was in none. The jot then waits under Task it.
 * @param {string} id
 * @param {string} organization  an organization record id
 * @param {string} sphere  a sphere record id
 */
export async function sphereJot(id, organization, sphere) {
	return jotRow(
		await pb
			.collection('jots')
			.update(id, { organization, sphere, sphered: new Date().toISOString() })
	);
}

/**
 * Take a sphered jot out of the queue: it became a task (`task`), or it
 * needs none and is kept as a record. Either way it stays under the
 * person or organization it was filed for.
 * @param {string} id
 * @param {string} [task]
 */
export async function clearJot(id, task = '') {
	return jotRow(
		await pb
			.collection('jots')
			.update(id, { cleared: new Date().toISOString(), ...(task ? { task } : {}) })
	);
}

/**
 * Keep a thrown jot.
 *
 * @param {string} text
 * @returns {Promise<JotRow>}
 */
export async function writeJot(text) {
	const row = await pb.collection('jots').create({ text: text.trim(), owner: ownerId() });
	return jotRow(row);
}

/* ── The asset book ─────────────────────────────────────────────────── */

/**
 * The categories a new account starts with: the lexicon's set. Written
 * once, the first time the book is read, and the Chief's to rename,
 * add to or retire from then on.
 */
/* Bank accounts, cash and wallets are not here: they are all Money, the
   fixed category made below. */
const STARTING_CATEGORIES = [
	'Real estate',
	'Vehicle',
	'Equipment',
	'Investment',
	'Stock',
	'Copyright',
	'Patent',
	'Trademark',
	'Contract',
	'MOU',
	'Company goodwill',
	'Accounts receivable',
	'Prepaid expense',
	'Product',
	'Services',
	'Skills',
	'Consulting',
	'Labor',
	'Inventory',
	'Office space',
	'Office supplies',
	'Department'
];

/**
 * @typedef {{ id: string, name: string, kind?: string }} CategoryRow
 * @typedef {{ id: string, asset: string, amount: number, currency: string,
 *             valued_on: string, note: string, count: number|null,
 *             count_unit: string, task: string, done_by: string,
 *             added: number }} ValuationRow  `count` is null unless the
 *   value was written as a count, in `count_unit`. `task`, `done_by` and
 *   `added`: a rise from a task, who did it, and what it added (step 5).
 * @typedef {{ id: string, holder: { cls: 'organization'|'asset', id: string },
 *             held: { cls: 'organization'|'asset', id: string },
 *             role: 'Owner'|'Manager'|'Guarantor', units: number|null,
 *             since: string, endeavor: string }} OwnershipRow
 * @typedef {{
 *   categories: CategoryRow[],
 *   assets: Record<string, any>[],
 *   valuations: ValuationRow[],
 *   ownerships: OwnershipRow[],
 *   liabilities: Record<string, any>[],
 *   cash: Record<string, any>[],
 *   events: Record<string, any>[],
 *   claims: Record<string, any>[],
 *   organizations: OrgRow[]
 * }} BookRows
 */

/**
 * Everything the Asset tab is worked out from, read together so the
 * figures on one screen cannot come from two different moments.
 */
export function readBook() {
	return readOr(
		async () => {
			await selfOrganization();
			const live = { filter: 'archived = null' };
			const categories = await ownCategories();
			await fixedAccount(categories);
			const [assets, valuations, ownerships, liabilities, cash, events, claims, organizations] =
				await Promise.all([
					pb.collection('assets').getFullList({ sort: 'name', filter: 'archived = null' }),
					pb.collection('valuations').getFullList({ sort: 'valued_on' }),
					pb.collection('ownerships').getFullList({ sort: 'created', filter: 'archived = null' }),
					pb.collection('liabilities').getFullList({ sort: 'name', ...live }),
					pb.collection('cash_entries').getFullList({ sort: '-date', ...live }),
					pb.collection('asset_events').getFullList({ sort: 'happened_on,created', ...live }),
					pb.collection('claims').getFullList({ sort: 'created', ...live }),
					pb.collection('organizations').getFullList({ sort: 'name', filter: 'archived = null' })
				]);
			return /** @type {BookRows} */ ({
				categories,
				assets,
				valuations: valuations.map((v) => ({
					id: v.id,
					asset: v.asset,
					amount: v.amount ?? 0,
					currency: v.currency || 'USD',
					valued_on: v.valued_on,
					note: v.note ?? '',
					count: v.count_unit ? (v.count ?? 0) : null,
					count_unit: v.count_unit ?? '',
					task: v.task ?? '',
					done_by: v.done_by ?? '',
					added: v.added ?? 0
				})),
				ownerships: ownerships.map(ownership),
				liabilities,
				cash,
				events,
				claims,
				organizations: organizations.map(organization)
			});
		},
		() => /** @type {BookRows|null} */ (null),
		/** @type {BookRows|null} */ ({
			categories: [],
			assets: [],
			valuations: [],
			ownerships: [],
			liabilities: [],
			cash: [],
			events: [],
			claims: [],
			organizations: []
		})
	);
}

/** @returns {Promise<CategoryRow[]>} */
async function ownCategories() {
	const list = () => pb.collection('asset_categories').getFullList({ sort: 'name' });
	let rows = await list();
	if (rows.length === 0) {
		// Never had any, archived ones included: a first visit. One at a
		// time, and a clash is ignored — it means another tab got there.
		for (const name of STARTING_CATEGORIES) {
			try {
				await pb.collection('asset_categories').create({ name, owner: ownerId() });
			} catch {
				/* already there */
			}
		}
		rows = await list();
	}
	/* Money is the one category every account has. Made here for an
	   account opened before it existed; an ordinary category already
	   called Money becomes it instead of clashing with it. */
	if (!rows.some((r) => r.kind === 'money')) {
		const named = rows.find((r) => r.name.toLowerCase() === 'money');
		try {
			if (named) await pb.collection('asset_categories').update(named.id, { kind: 'money' });
			else
				await pb
					.collection('asset_categories')
					.create({ name: 'Money', kind: 'money', owner: ownerId() });
			rows = await list();
		} catch {
			/* A server that has not had the migration yet: no Money category, and the app says so. */
		}
	}
	return rows
		.filter((r) => !r.archived)
		.map((r) => ({ id: r.id, name: r.name, ...(r.kind ? { kind: String(r.kind) } : {}) }))
		.sort((a, b) => Number(b.kind === 'money') - Number(a.kind === 'money'));
}

/**
 * The one money account every book has, and that cannot be deleted
 * (Robert, 19 Nov). Most likely a bank; a mattress if that is the
 * truth. An account opened before this existed fixes its oldest money
 * account rather than gaining a new one. Otherwise one called Cash is
 * made, wholly the Chief's own. A unique index on the server allows one
 * per person, so a second tab doing this at the same moment is refused,
 * and that is ignored.
 * @param {CategoryRow[]} categories
 */
async function fixedAccount(categories) {
	const money = categories.find((c) => c.kind === 'money');
	if (!money) return;
	try {
		const fixed = await pb.collection('assets').getList(1, 1, { filter: 'fixed = true' });
		if (fixed.totalItems) return;
		const oldest = await pb.collection('assets').getList(1, 1, {
			sort: 'created',
			filter: pb.filter('category = {:c} && let_go = null && archived = null', { c: money.id })
		});
		if (oldest.items.length) {
			await pb.collection('assets').update(oldest.items[0].id, { fixed: true });
			return;
		}
		const id = await createAsset({ name: 'Cash', category: money.id, money: true, fixed: true });
		const me = await selfOrganization();
		if (me) {
			const day = new Date().toISOString().slice(0, 10);
			await createOwnership(
				{ cls: 'organization', id: me.id },
				{ cls: 'asset', id },
				'Owner',
				10_000,
				day
			);
		}
	} catch {
		/* Another tab made it, or a server without the migration: nothing to fix here. */
	}
}

/** @param {string} id @param {string} name */
export function renameCategory(id, name) {
	return pb.collection('asset_categories').update(id, { name: name.trim() });
}

/** @param {string} name @returns {Promise<CategoryRow>} */
export async function createCategory(name) {
	const row = await pb
		.collection('asset_categories')
		.create({ name: name.trim(), owner: ownerId() });
	return { id: row.id, name: row.name };
}

/**
 * @param {{ name: string, category?: string, money?: boolean, state?: string, fixed?: boolean }} fields
 * @returns {Promise<string>} the new asset's id
 */
export async function createAsset(fields) {
	const row = await pb.collection('assets').create({
		name: fields.name.trim(),
		category: fields.category || null,
		state: fields.state || 'Now',
		fixed: !!fields.fixed,
		// Money can be spent as it stands, which is what liquid means.
		...(fields.money ? { liquidity: 'Liquid', tangibility: 'Intangible' } : {}),
		quantity: 1,
		units: 10_000,
		valuation: 'whole',
		owner: ownerId()
	});
	return row.id;
}

/**
 * @param {string} id
 * @param {Record<string, any>} fields
 */
export function updateAsset(id, fields) {
	return pb.collection('assets').update(id, fields);
}

/**
 * What an asset was worth on a day. Added, never edited over: the
 * figure it replaces stays on the record as what was believed then.
 * @param {string} asset
 * @param {number} cents
 * @param {string} day  YYYY-MM-DD
 * @param {string} [note]
 * @param {{ count?: number, unit?: string, task?: string, doneBy?: string, added?: number }|null} [more]
 *   when the value was written as a count: how many, and of what; when
 *   it is a task's rise: the task, the organization that did it, and
 *   what it added in cents
 */
export function addValuation(asset, cents, day, note = '', more = null) {
	return pb.collection('valuations').create({
		asset,
		amount: cents,
		currency: 'USD',
		// Noon UTC, so the day is the same day in every time zone the
		// Chief is likely to read it from.
		valued_on: `${day} 12:00:00.000Z`,
		note: note.trim(),
		...(more?.unit ? { count: more.count ?? 0, count_unit: more.unit } : {}),
		...(more?.task
			? { task: more.task, done_by: more.doneBy || null, added: more.added ?? 0 }
			: {}),
		owner: ownerId()
	});
}

/** @param {Record<string, any>} r @returns {OwnershipRow} */
function ownership(r) {
	return {
		id: r.id,
		holder: r.holder_org
			? { cls: 'organization', id: r.holder_org }
			: { cls: 'asset', id: r.holder_asset },
		held: r.held_org ? { cls: 'organization', id: r.held_org } : { cls: 'asset', id: r.held_asset },
		role: r.role,
		// Only an owner holds a share. Zero units on anyone else is the
		// number field's way of saying none.
		units: r.role === 'Owner' ? (r.units ?? 0) : null,
		since: r.since || r.created || '',
		endeavor: r.endeavor ?? ''
	};
}

/**
 * @param {{ cls: 'organization'|'asset', id: string }} holder
 * @param {{ cls: 'organization'|'asset', id: string }} held
 * @param {'Owner'|'Manager'|'Guarantor'} role
 * @param {number|null} units  the share, for an owner
 * @param {string} day  YYYY-MM-DD it began
 * @param {string} [endeavor]  for a manager of one endeavor only
 * @returns {Promise<string>} the new link's id
 */
export async function createOwnership(holder, held, role, units, day, endeavor = '') {
	const row = await pb.collection('ownerships').create({
		holder_org: holder.cls === 'organization' ? holder.id : null,
		holder_asset: holder.cls === 'asset' ? holder.id : null,
		held_org: held.cls === 'organization' ? held.id : null,
		held_asset: held.cls === 'asset' ? held.id : null,
		role,
		units: role === 'Owner' ? (units ?? 0) : 0,
		since: `${day} 12:00:00.000Z`,
		...(role === 'Manager' && endeavor ? { endeavor } : {}),
		owner: ownerId()
	});
	return row.id;
}

/**
 * The two ends are fixed; a different holder is a different link.
 * @param {string} id
 * @param {'Owner'|'Manager'|'Guarantor'} role
 * @param {number|null} units
 * @param {string} day
 * @param {string} [endeavor]  between organizations: the one endeavor a
 *   manager is over, '' for the whole; left out for anything else
 */
export function updateOwnership(id, role, units, day, endeavor = undefined) {
	return pb.collection('ownerships').update(id, {
		role,
		units: role === 'Owner' ? (units ?? 0) : 0,
		since: `${day} 12:00:00.000Z`,
		/* Only between organizations: one endeavor, or '' for the whole. */
		...(endeavor === undefined ? {} : { endeavor: role === 'Manager' ? endeavor : '' })
	});
}

/**
 * @typedef {{
 *   name: string, type: string, borrower: string, lender: string, asset: string,
 *   balance: number|null, startAmount: number|null, payment: number|null,
 *   rate: number|null, frequency: string, months: number|null,
 *   dueDay: number|null, started: string, notes?: string
 * }} LiabilityFields  amounts in cents; `started` is YYYY-MM-DD or ''
 */

/** @param {Partial<LiabilityFields>} f */
function liabilityBody(f) {
	/** @type {Record<string, any>} */
	const body = {};
	if (f.name !== undefined) body.name = f.name.trim();
	if (f.type !== undefined) body.type = f.type;
	if (f.borrower !== undefined) body.borrower = f.borrower;
	if (f.lender !== undefined) body.lender = f.lender || null;
	if (f.asset !== undefined) body.asset = f.asset || null;
	if (f.balance !== undefined) body.balance = f.balance ?? 0;
	if (f.startAmount !== undefined) body.start_amount = f.startAmount ?? 0;
	if (f.payment !== undefined) body.payment = f.payment ?? 0;
	if (f.rate !== undefined) body.rate = f.rate ?? 0;
	if (f.frequency !== undefined) body.frequency = f.frequency || 'Monthly';
	if (f.months !== undefined) body.months = f.months ?? 0;
	if (f.dueDay !== undefined) body.due_day = f.dueDay ?? 0;
	if (f.started !== undefined) body.started = f.started ? `${f.started} 12:00:00.000Z` : null;
	if (f.notes !== undefined) body.notes = f.notes.trim();
	return body;
}

/**
 * @param {Partial<LiabilityFields> & { name: string, borrower: string }} fields
 * @returns {Promise<string>} the new liability's id
 */
export async function createLiability(fields) {
	const row = await pb.collection('liabilities').create({
		frequency: 'Monthly',
		...liabilityBody(fields),
		currency: 'USD',
		owner: ownerId()
	});
	return row.id;
}

/**
 * @param {string} id
 * @param {Partial<LiabilityFields>} fields
 */
export function updateLiability(id, fields) {
	return pb.collection('liabilities').update(id, liabilityBody(fields));
}

/**
 * One dated fact about money. The amount is whole cents and positive;
 * which way it went is in the type.
 * @param {{ label: string, organization: string, type: string, category: string,
 *           amount: number, frequency: string, day: string,
 *           settles?: string, period?: string, liability?: string,
 *           asset?: string, account?: string }} e
 */
export function createCashEntry(e) {
	return pb.collection('cash_entries').create({
		label: e.label.trim(),
		organization: e.organization,
		type: e.type,
		category: e.category,
		amount: e.amount,
		currency: 'USD',
		frequency: e.frequency,
		date: `${e.day} 12:00:00.000Z`,
		settles: e.settles || null,
		period: e.period ?? '',
		liability: e.liability || null,
		asset: e.asset || null,
		account: e.account || null,
		owner: ownerId()
	});
}

/**
 * Correct a recorded entry.
 * @param {string} id
 * @param {{ label: string, organization: string, type: string, category: string,
 *           amount: number, frequency: string, day: string,
 *           liability?: string, asset?: string, account?: string }} e
 */
export function updateCashEntry(id, e) {
	return pb.collection('cash_entries').update(id, {
		label: e.label.trim(),
		organization: e.organization,
		type: e.type,
		category: e.category,
		amount: e.amount,
		frequency: e.frequency,
		date: `${e.day} 12:00:00.000Z`,
		liability: e.liability || null,
		asset: e.asset || null,
		account: e.account || null
	});
}

/**
 * An expected one-off that has now happened: the same entry, moved.
 * @param {string} id
 * @param {string} type  Cash In or Actual Expense
 * @param {number} cents
 * @param {string} day
 */
export function settleCashEntry(id, type, cents, day) {
	return pb
		.collection('cash_entries')
		.update(id, { type, amount: cents, date: `${day} 12:00:00.000Z` });
}

/**
 * A dated line in an asset's history. What the event changed is
 * changed on the asset or its ownership by the caller; this records
 * that it happened.
 * @param {string} asset
 * @param {'Acquired'|'Moved'|'Transferred'|'Upkeep'|'Let go'} type
 * @param {string} detail
 * @param {string} day  YYYY-MM-DD
 * @param {number|null} [cents]
 */
export function createAssetEvent(asset, type, detail, day, cents = null) {
	return pb.collection('asset_events').create({
		asset,
		type,
		detail: detail.trim(),
		amount: cents ?? 0,
		currency: 'USD',
		happened_on: `${day} 12:00:00.000Z`,
		owner: ownerId()
	});
}

/* ── Tasks and endeavors ────────────────────────────────────────────── */

/** @param {Record<string, any>} r @returns {import('./work.js').Task} */
function task(r) {
	return {
		id: r.id,
		name: r.name ?? '',
		state: r.state || 'Now',
		waiting: r.waiting_on ?? '',
		due: String(r.due ?? '').slice(0, 10),
		doneOn: String(r.done_on ?? '').slice(0, 10),
		endeavor: r.endeavor ?? '',
		notes: r.notes ?? '',
		asset: r.asset ?? '',
		effort: r.effort ?? '',
		gain: r.gain ?? 0,
		doneBy: r.done_by ?? '',
		gainCount: r.gain_count ?? 0,
		rise: r.rise ?? ''
	};
}

/**
 * The old stage words, read as the new ones, for a server that has not
 * run migration 1763102300 yet.
 * @type {Record<string, string>}
 */
const STAGE_WAS = { Active: 'Now', Planned: 'Soon' };

/** @param {Record<string, any>} r @returns {import('./work.js').Endeavor} */
function endeavor(r) {
	return {
		id: r.id,
		name: r.name ?? '',
		outcome: r.outcome ?? '',
		organization: r.organization ?? '',
		stage: STAGE_WAS[r.stage] ?? (r.stage || 'Now'),
		sphere: r.sphere ?? '',
		fromPlan: r.from_plan ?? '',
		general: !!r.general
	};
}

/**
 * Everything the Action tab reads, together: tasks, the endeavors they
 * go up to, and the organizations those belong to.
 */
export function readWork() {
	return readOr(
		async () => {
			await selfOrganization();
			const live = { filter: 'archived = null' };
			const [tasks, endeavors, orgs, rules] = await Promise.all([
				pb.collection('tasks').getFullList({ sort: 'created', ...live }),
				pb.collection('endeavors').getFullList({ sort: 'name', ...live }),
				pb.collection('organizations').getFullList({ sort: 'name', ...live }),
				/* A server that has not run migration 1763102400 has no rules
				   yet; the rest of the work still reads. */
				pb
					.collection('rules')
					.getFullList({ sort: 'created', ...live })
					.catch((/** @type {any} */ err) => {
						if (err?.status === 404) return [];
						throw err;
					})
			]);
			return {
				tasks: tasks.map(task),
				endeavors: endeavors.map(endeavor),
				orgs: await withPeople(orgs.map(organization)),
				rules: rules.map(rule)
			};
		},
		() => ({ ...sampleWork(), rules: sampleRules() }),
		{ tasks: [], endeavors: [], orgs: [], rules: [] }
	);
}

/* ── Business plans ──────────────────────────────────────────────────── */

/** What a server without migration 1763102500 answers, said plainly. */
const NO_PLANS =
	'This server has no business plans yet. Restart PocketBase after the pull so the latest change applies.';

/** @param {any} err */
const planFault = (err) => (err?.status === 404 ? new Error(NO_PLANS) : err);

/** @param {Record<string, any>} r @returns {import('./plans.js').Plan} */
function plan(r) {
	return {
		id: r.id,
		sphere: r.sphere ?? '',
		title: r.title ?? '',
		purpose: r.purpose ?? '',
		summary: r.summary ?? '',
		does: r.does ?? '',
		runs: r.runs ?? '',
		ownership: r.ownership ?? '',
		operations: r.operations ?? '',
		goals: r.goals ?? '',
		created: r.created ?? ''
	};
}

/** The account's plans. Signed out there are none: the samples are the design screens. */
export function listPlans() {
	return readOr(
		async () => {
			try {
				const rows = await pb
					.collection('plans')
					.getFullList({ sort: 'created', filter: 'archived = null' });
				return rows.map(plan);
			} catch (/** @type {any} */ err) {
				throw planFault(err);
			}
		},
		() => /** @type {import('./plans.js').Plan[]} */ ([]),
		/** @type {import('./plans.js').Plan[]} */ ([])
	);
}

/** @param {string} id */
export async function getPlan(id) {
	try {
		return plan(await pb.collection('plans').getOne(id));
	} catch (/** @type {any} */ err) {
		if (err?.status === 404) return null;
		throw err;
	}
}

/**
 * A plan in two points: a title and a purpose (UX Level 2).
 * @param {{ sphere: string, title: string, purpose: string }} f
 */
export async function createPlan(f) {
	try {
		return plan(
			await pb.collection('plans').create({
				sphere: f.sphere,
				title: f.title.trim(),
				purpose: f.purpose.trim(),
				owner: ownerId()
			})
		);
	} catch (/** @type {any} */ err) {
		throw planFault(err);
	}
}

/** @param {string} id @param {Partial<Omit<import('./plans.js').Plan, 'id'|'created'>>} f */
export async function updatePlan(id, f) {
	/** @type {Record<string, string>} */
	const body = {};
	for (const [k, v] of Object.entries(f)) body[k] = typeof v === 'string' ? v.trim() : v;
	return plan(await pb.collection('plans').update(id, body));
}

/**
 * What a plan has pushed out (UX Level 4), to follow up on.
 * @param {string} id
 * @returns {Promise<{ endeavors: import('./work.js').Endeavor[], assets: { id: string, name: string }[] }>}
 */
export async function pushedFrom(id) {
	const filter = pb.filter('from_plan = {:id} && archived = null', { id });
	const [endeavors, assets] = await Promise.all([
		pb.collection('endeavors').getFullList({ sort: 'created', filter }),
		pb.collection('assets').getFullList({ sort: 'created', filter })
	]);
	return {
		endeavors: endeavors.map(endeavor),
		assets: assets.map((a) => ({ id: a.id, name: a.name ?? '' }))
	};
}

/**
 * Push a paragraph to an endeavor, on an organization, pointing back at
 * the plan. Its words become the outcome, cut to what an outcome holds.
 * @param {string} planId
 * @param {{ name: string, paragraph: string, organization: string }} f
 */
export async function pushToEndeavor(planId, f) {
	return endeavor(
		await pb.collection('endeavors').create({
			name: f.name.trim(),
			outcome: f.paragraph.replace(/\s+/g, ' ').trim().slice(0, 400),
			organization: f.organization,
			stage: 'Now',
			from_plan: planId,
			owner: ownerId()
		})
	);
}

/**
 * Push a paragraph to an asset, held wholly by an organization,
 * pointing back at the plan. Its value is given on its own page.
 * @param {string} planId
 * @param {{ name: string, organization: string }} f
 */
export async function pushToAsset(planId, f) {
	const row = await pb.collection('assets').create({
		name: f.name.trim(),
		category: null,
		state: 'Now',
		fixed: false,
		quantity: 1,
		units: 10_000,
		valuation: 'whole',
		from_plan: planId,
		owner: ownerId()
	});
	const d = new Date();
	const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	await createOwnership(
		{ cls: 'organization', id: f.organization },
		{ cls: 'asset', id: row.id },
		'Owner',
		10_000,
		day
	);
	return row.id;
}

/* ── Rules ───────────────────────────────────────────────────────────── */

/** @param {Record<string, any>} r @returns {import('./rules.js').Rule} */
function rule(r) {
	return {
		id: r.id,
		text: r.text ?? '',
		organizations: r.organizations ?? [],
		endeavor: r.endeavor ?? '',
		watch: String(r.watch ?? '').slice(0, 10),
		repeats: r.repeats ?? '',
		guards: r.guards ?? '',
		outcome: r.outcome ?? '',
		outcomeOn: String(r.outcome_on ?? '').slice(0, 10),
		created: r.created ?? ''
	};
}

/** @param {Partial<import('./rules.js').Rule>} f */
function ruleBody(f) {
	/** @type {Record<string, any>} */
	const body = {};
	if (f.text !== undefined) body.text = f.text.trim();
	if (f.organizations !== undefined) body.organizations = f.organizations;
	if (f.endeavor !== undefined) body.endeavor = f.endeavor || null;
	if (f.watch !== undefined) body.watch = stamp(f.watch);
	if (f.repeats !== undefined) body.repeats = f.repeats || null;
	if (f.guards !== undefined) body.guards = f.guards.trim();
	if (f.outcome !== undefined) body.outcome = f.outcome || null;
	if (f.outcomeOn !== undefined) body.outcome_on = stamp(f.outcomeOn);
	return body;
}

/**
 * Write a rule: its words are enough (UX Level 1).
 * @param {string} text
 */
export async function createRule(text) {
	return rule(await pb.collection('rules').create({ text: text.trim(), owner: ownerId() }));
}

/** @param {string} id @param {Partial<import('./rules.js').Rule>} fields */
export async function updateRule(id, fields) {
	return rule(await pb.collection('rules').update(id, ruleBody(fields)));
}

/** A day as PocketBase keeps it, or null for none. @param {string|undefined} day */
const stamp = (day) => (day ? `${day} 12:00:00.000Z` : null);

/** @param {Partial<import('./work.js').Task>} f */
function taskBody(f) {
	/** @type {Record<string, any>} */
	const body = {};
	if (f.name !== undefined) body.name = f.name.trim();
	if (f.state !== undefined) body.state = f.state;
	if (f.waiting !== undefined) body.waiting_on = f.waiting.trim();
	if (f.due !== undefined) body.due = stamp(f.due);
	if (f.doneOn !== undefined) body.done_on = stamp(f.doneOn);
	if (f.endeavor !== undefined) body.endeavor = f.endeavor || null;
	if (f.notes !== undefined) body.notes = f.notes.trim();
	if (f.asset !== undefined) body.asset = f.asset || null;
	if (f.effort !== undefined) body.effort = f.effort || null;
	if (f.gain !== undefined) {
		body.gain = Math.max(0, Math.round(f.gain || 0));
		body.currency = 'USD';
	}
	if (f.doneBy !== undefined) body.done_by = f.doneBy || null;
	if (f.gainCount !== undefined) body.gain_count = Math.max(0, f.gainCount || 0);
	if (f.rise !== undefined) body.rise = f.rise || null;
	return body;
}

/**
 * @param {Partial<import('./work.js').Task> & { name: string }} fields
 * @param {string} [fromJot]  the jot this task was made from
 */
export async function createTask(fields, fromJot = '') {
	return task(
		await pb.collection('tasks').create({
			state: 'Now',
			...taskBody(fields),
			from_jot: fromJot || null,
			owner: ownerId()
		})
	);
}

/** @param {string} id @param {Partial<import('./work.js').Task>} fields */
export async function updateTask(id, fields) {
	return task(await pb.collection('tasks').update(id, taskBody(fields)));
}

/**
 * Add a task's rise to its asset (stakes and sight, step 5): the new
 * value, logged with the task, who did it and what it added; the new
 * count when the asset is counted; and the task marked Added.
 * @param {{ id: string, name: string }} t
 * @param {string} asset
 * @param {import('./rises.js').Rise} rise
 * @param {string} doneBy  the organization that did it
 * @param {string} day  YYYY-MM-DD
 */
export async function addRise(t, asset, rise, doneBy, day) {
	await addValuation(asset, rise.amount, day, t.name, {
		...(rise.unit ? { count: rise.count ?? 0, unit: rise.unit } : {}),
		task: t.id,
		doneBy,
		added: rise.added
	});
	if (rise.unit) await updateAsset(asset, { quantity: rise.count });
	await pb.collection('tasks').update(t.id, { rise: 'Added' });
}

/** @param {{ name: string, outcome: string, organization: string, stage: string }} f */
export async function createEndeavor(f) {
	return endeavor(
		await pb.collection('endeavors').create({
			name: f.name.trim(),
			outcome: f.outcome.trim(),
			organization: f.organization,
			stage: f.stage,
			owner: ownerId()
		})
	);
}

/**
 * @param {string} id
 * @param {Partial<{ name: string, outcome: string, organization: string, stage: string }>} f
 */
export async function updateEndeavor(id, f) {
	return endeavor(await pb.collection('endeavors').update(id, f));
}

/* ── The whole account ──────────────────────────────────────────────── */

/**
 * Every collection an account's records live in, children before the
 * records they point at. Deleting in this order never leaves a record
 * pointing at something already gone.
 */
const OWNED = [
	'rules',
	'plans',
	'sphere_overlaps',
	'claims',
	'tasks',
	'endeavors',
	'cash_entries',
	'liabilities',
	'ownerships',
	'asset_events',
	'valuations',
	'assets',
	'asset_categories',
	'jots',
	'people',
	'organizations',
	'spheres'
];

/**
 * Everything the account holds, as it is stored — archived records
 * included, since a copy that left out what was removed from view
 * would not be a copy.
 *
 * A collection this server does not have yet is reported as missing
 * rather than failing the whole export.
 */
export async function exportAccount() {
	const user = pb.authStore.record;
	/** @type {Record<string, Record<string, any>[]>} */
	const collections = {};
	/** @type {string[]} */
	const missing = [];
	for (const name of [...OWNED].reverse()) {
		try {
			collections[name] = await pb.collection(name).getFullList({ sort: 'created' });
		} catch (/** @type {any} */ err) {
			if (err?.status !== 404) throw err;
			missing.push(name);
		}
	}
	return {
		app: 'Chief',
		format: 1,
		exported_at: new Date().toISOString(),
		account: { id: user?.id ?? '', name: user?.name ?? '', email: user?.email ?? '' },
		note: 'Money is in whole cents. Shares are units out of the asset’s own units (10,000 unless it says otherwise).',
		missing,
		collections
	};
}

/**
 * Remove the account and everything it holds, for good.
 *
 * The records go first, in an order that never strands one, and the
 * account itself last — so if this stops partway the account still
 * exists and can sign in, see what is left, and run it again.
 *
 * @param {(done: number, total: number) => void} [progress]
 */
export async function deleteAccount(progress) {
	const id = ownerId();
	/** @type {[string, string][]} */
	const all = [];
	for (const name of OWNED) {
		try {
			const rows = await pb.collection(name).getFullList();
			for (const r of rows) {
				// The fixed Money category cannot be deleted on its own. It goes
				// with the account, at the last step.
				if (name === 'asset_categories' && r.kind === 'money') continue;
				if (name === 'assets' && r.fixed) continue;
				all.push([name, r.id]);
			}
		} catch (/** @type {any} */ err) {
			if (err?.status !== 404) throw err;
		}
	}
	let done = 0;
	for (const [name, row] of all) {
		await pb.collection(name).delete(row);
		progress?.(++done, all.length);
	}
	await pb.collection('users').delete(id);
	pb.authStore.clear();
}

/**
 * @param {string} current
 * @param {string} next
 */
export async function changePassword(current, next) {
	const user = pb.authStore.record;
	await pb
		.collection('users')
		.update(ownerId(), { oldPassword: current, password: next, passwordConfirm: next });
	// Changing the password ends every session, this one included.
	await pb.collection('users').authWithPassword(user?.email ?? '', next);
}

/** Ask the server to email a reset link. It answers the same whether or not the address is known. */
export function requestPasswordReset(/** @type {string} */ email) {
	return pb.collection('users').requestPasswordReset(email);
}

/* ── How spheres overlap ────────────────────────────────────────────── */

/* ── Claims ─────────────────────────────────────────────────────────── */

/**
 * Put a claim on file. When the file is to be kept here it is sent
 * with the record; otherwise only its fingerprint is.
 *
 * @param {{
 *   asset: string, kind: string, title: string, source: string,
 *   storage: 'server'|'elsewhere'|'paper', location: string,
 *   hash: string, size: number, fileName: string,
 *   file?: File|null, checked?: string
 * }} c  `checked`: YYYY-MM-DD when the file was fingerprinted just now
 * @returns {Promise<string>} the claim's id
 */
export async function createClaim(c) {
	const body = new FormData();
	const put = (/** @type {string} */ k, /** @type {string} */ v) => body.append(k, v);
	put('asset', c.asset);
	put('kind', c.kind);
	put('title', c.title.trim());
	put('source', c.source.trim());
	put('storage', c.storage);
	put('location', c.location.trim());
	put('hash', c.hash);
	put('size', String(c.size));
	put('file_name', c.fileName);
	if (c.checked) put('checked_on', `${c.checked} 12:00:00.000Z`);
	put('owner', ownerId());
	if (c.storage === 'server' && c.file) body.append('file', c.file);
	const row = await pb.collection('claims').create(body);
	return row.id;
}

/**
 * Correct what a claim says about itself. The file and its fingerprint
 * are not changed here: a different file is a different proof.
 * @param {string} id
 * @param {{ kind: string, title: string, source: string, location: string }} c
 */
export function updateClaim(id, c) {
	return pb.collection('claims').update(id, {
		kind: c.kind,
		title: c.title.trim(),
		source: c.source.trim(),
		location: c.location.trim()
	});
}

/**
 * Record that a claim was checked today — its file matched its
 * fingerprint, or, for paper, the Chief looked at it.
 * @param {string} id
 * @param {string} day  YYYY-MM-DD
 */
export function markClaimChecked(id, day) {
	return pb.collection('claims').update(id, { checked_on: `${day} 12:00:00.000Z` });
}

/**
 * A claim whose file no longer matches its fingerprint is not checked,
 * whatever it was before. It stops counting until it matches again.
 * @param {string} id
 */
export function markClaimFailed(id) {
	return pb.collection('claims').update(id, { checked_on: null });
}

/**
 * The bytes of a claim's file as the server holds them now. Files are
 * protected, so this asks for a short-lived pass first; the link is
 * never one that works on its own.
 * @param {string} id
 * @param {string} stored  the stored file name
 * @returns {Promise<ArrayBuffer>}
 */
export async function claimFile(id, stored) {
	const url = await claimFileUrl(id, stored);
	const res = await fetch(url);
	if (!res.ok) throw new Error(`The file could not be read (${res.status}).`);
	return res.arrayBuffer();
}

/** @param {string} id @param {string} stored */
export async function claimFileUrl(id, stored) {
	const token = await pb.files.getToken();
	return pb.files.getURL({ id, collectionName: 'claims', collectionId: 'claims' }, stored, {
		token
	});
}
