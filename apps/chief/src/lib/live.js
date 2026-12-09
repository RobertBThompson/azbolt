import { invalidateAll } from '$app/navigation';
import { ASSET_CATEGORIES, activeAssets, categoryName, currentBook, slug, useBook } from './assets.js';
import { isMoneyCategory } from './money.js';
import { LAST_MONEY_MESSAGE, MAIN_MONEY_NAME, holdingOrgId, wouldLeaveNoMoney } from './foundations.js';
import { accept, decisionFromRow, decisionToRow, ruleFromRow, ruleToRow, suggestFor } from './jotrules.js';
import { followThroughName, lifeRuleFromRow, lifeRuleToRow } from './liferules.js';
import { personOrgFields, personOrgOf } from './personorg.js';
import { nextParagraphId, planFromRow, planOrg, planToRow, pushName } from './plans.js';
import { SAMPLE_OVERLAPS, setOverlap } from './focus.js';
import { alreadySaved, hold, isNetwork, newRecordId, release, waiting } from './outbox.js';
import { backendUp, createRow, createSphere, deleteRow, ensureSpheres, forgetBackend, hasSession, loadAll, myId, pb, renameSphereRow, saveOverlap, updateRow } from './pb.js';
import { deleteSphere, sphereUsage } from './sphereops.js';
import { canSeed, removeSample, sampleStateOf, seedAccount } from './seed.js';
import { STARTER_SPHERES, startAccount } from './starter.js';
import { blockingUsage, describeUsage, unlinkPatches, usageFromRows, usageItems } from './remove.js';
import { endeavorStateOf, findDefaultEndeavor, moveTasksWith, taskOrg, withEndeavor } from './tasks.js';
import { pendingEffect } from './valuelog.js';
import { lapse, missLines, nextOccurrence } from './repeat.js';
import {
	assetLinkTerms,
	assetLinkToRow,
	assetToRow,
	bookFromRows,
	cashToRow,
	endeavorFromRow,
	endeavorToRow,
	fullName,
	jotFromRow,
	goneOn,
	jotToRow,
	liabilityToRow,
	milestoneFromRow,
	milestoneToRow,
	reportFromRow,
	reportToRow,
	overlapsFromRows,
	orgToRow,
	personFromRow,
	personToRow,
	ownerLinkToRow,
	orgLinkTerms,
	orgLinkToRow,
	pbDay,
	toPbDay,
	sphereKey,
	sphereLabel,
	spheresFromRows,
	taskFromRow,
	taskToRow,
	valuationToRow
} from './rows.js';
import { SPHERES } from './spheres.js';
import { controlProblem, ownershipProblem, ownershipRoom, unitsTotal } from './holdings.js';
import { sampleWork, setSphere, shell, status, useSphereAccount, work } from './state.svelte.js';

/**
 * Chief's records, live or sample, in one place.
 *
 * Signed in with a backend up, every screen reads the account's own rows
 * (wave 1 and 2 collections), turned into the same shapes the sample uses
 * so the rules in assets.js, tasks.js and focus.js read them unchanged.
 * Otherwise the sample book, tasks and spheres stand in, and the screens
 * say so (status.source).
 *
 * Writes go to PocketBase first and then the records load again, so what
 * is on screen is always what was stored. Task and overlap changes are
 * shown at once and stored behind, because they are taps, not forms.
 */

/** @type {Promise<{ source: string, version: number }>|null} */
let loading = null;

/** Key ↔ sphere id for the loaded account. */
let spheres = spheresFromRows([]);

/** Loads once per page load (or after refresh), shared by every caller. */
export function ready() {
	return (loading ??= load());
}

/** Loads the records again and redraws the screens from them. */
export async function refresh() {
	loading = null;
	await invalidateAll();
}

/**
 * Signing in, out or as someone else loads that account's records (or the
 * sample). A token refresh for the same account changes nothing, so it
 * does not reload.
 */
let account = pb.authStore.record?.id ?? '';
if (typeof window !== 'undefined') {
	pb.authStore.onChange(() => {
		const now = pb.authStore.isValid ? (pb.authStore.record?.id ?? '') : '';
		if (now === account) return;
		account = now;
		if (loading) refresh();
	}, false);
}

function sample(/** @type {'anon'|'fixture'} */ source) {
	status.problem = '';
	useSphereAccount('');
	useBook(null);
	spheres = spheresFromRows([]);
	shell.spheres = Object.keys(SPHERES).filter((k) => k !== 'all');
	shell.sphereParents = {};
	shell.overlaps = SAMPLE_OVERLAPS.map((o) => ({ ...o }));
	Object.assign(work, sampleWork());
	status.source = source;
	status.version += 1;
	return { source, version: status.version };
}

/**
 * Someone signed in whose records cannot be shown. Nothing is put in their
 * place: the screens are emptied and the layout shows what happened and
 * what to do (status.problem), never the sample.
 * @param {'unreachable'|'expired'} problem
 */
function blocked(problem) {
	useBook(bookFromRows(/** @type {any} */ ({}), () => null));
	for (const k of /** @type {(keyof typeof work)[]} */ (Object.keys(work))) work[k] = /** @type {any} */ ({});
	status.source = 'fixture';
	status.problem = problem;
	status.version += 1;
	return { source: 'fixture', version: status.version };
}

/**
 * The server did not answer. If your records are already on screen, keep
 * them there and say they may be out of date (status.stale): swapping the
 * screen away would lose your place and anything half-typed. Only a first
 * load with nothing to show gets the full "can't reach" screen.
 */
function unreachable() {
	if (status.source === 'live' && !status.problem) {
		status.stale = true;
		return { source: /** @type {const} */ ('live'), version: status.version };
	}
	return blocked('unreachable');
}

/** The session is over: forget it here too, then say so. */
function endSession() {
	// Set first, so the auth store's change does not start another load.
	account = '';
	pb.authStore.clear();
	return blocked('expired');
}

/** @param {any} e */
const authRefused = (e) => e?.status === 401 || e?.status === 403;

/** The token is checked with the server once per page load. */
let sessionChecked = false;

// A session lasts 7 days (wave 30). It is renewed when the app opens (in load)
// and again when the app comes back to the front after a few hours, so a
// window left open for days is not signed out under someone who is using it.
const RENEW_AFTER_MS = 6 * 60 * 60 * 1000;
let renewedAt = Date.now();
if (typeof document !== 'undefined') {
	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState !== 'visible' || !pb.authStore.isValid) return;
		if (Date.now() - renewedAt < RENEW_AFTER_MS) return;
		renewedAt = Date.now();
		pb.collection('users')
			.authRefresh()
			// Offline or a hiccup: the next return to the app tries again.
			.catch(() => (renewedAt = 0));
	});
}

/** Try again after a problem: ask the server afresh. */
export function retryLoad() {
	forgetBackend();
	return refresh();
}

async function load() {
	const session = hasSession();
	let up = await backendUp();
	// A slow first answer is not a missing server. Someone signed in gets a
	// second, longer wait before being told it cannot be reached.
	if (!up && session && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
		forgetBackend();
		up = await backendUp(8000);
	}
	if (!up) return session ? unreachable() : sample('fixture');
	if (!session) return sample('anon');
	if (!pb.authStore.isValid) return endSession();
	if (!sessionChecked) {
		try {
			// Confirms the account still exists and renews the 7-day token (wave 30).
			await pb.collection('users').authRefresh();
			sessionChecked = true;
			renewedAt = Date.now();
		} catch (/** @type {any} */ e) {
			if (authRefused(e) || e?.status === 404) return endSession();
			return unreachable();
		}
	}
	/** @type {Record<string, Record<string, any>[]>} */
	let rows;
	try {
		rows = await loadAll();
		// A brand-new account starts with the starter set, once (starter.js).
		if (await firstVisit(rows)) rows = await loadAll();
		// Existing accounts also get Build endeavors and a Main account
		// (decisions 37 and 38) once they have an organization.
		if (await ensureFoundations(rows)) rows = await loadAll();
		// A repeating task with a cost for missing it, whose date went by.
		if (await settleLapses(rows)) rows = await loadAll();
	} catch (/** @type {any} */ e) {
		// A reachable backend that refuses the read is still a failed read:
		// say so, and never fall back to the sample for a signed-in account.
		return authRefused(e) ? endSession() : unreachable();
	}
	status.problem = '';
	status.stale = false;
	useSphereAccount(pb.authStore.record?.id ?? '');
	spheres = spheresFromRows(rows.spheres);
	useBook(bookFromRows(rows, spheres.keyOf));
	shell.spheres = spheres.list.map((s) => s.key);
	shell.sphereParents = spheres.parents;
	shell.overlaps = overlapsFromRows(rows.sphere_overlaps, spheres.keyOf);
	if (shell.sphere !== 'all' && !shell.spheres.includes(shell.sphere)) setSphere('all');
	const names = new Map(rows.people.map((p) => [p.id, fullName(p)]));
	const orgNames = new Map(rows.organizations.map((o) => [o.id, o.name]));
	/** person id → their Person Org, and back */
	const personOrgs = new Map(rows.organizations.filter((o) => o.person).map((o) => [o.person, o.id]));
	const orgPeople = new Map(rows.organizations.filter((o) => o.person).map((o) => [o.id, o.person]));
	work.endeavors = Object.fromEntries(
		rows.endeavors.map((r) => {
			const { id, ...e } = endeavorFromRow(r, (o) => orgNames.get(o) ?? '');
			return [id, { ...e, sphere: e.sphere ? spheres.keyOf(e.sphere) : null }];
		})
	);
	work.tasks = Object.fromEntries(
		rows.tasks.map((r) => {
			const { id, ...t } = taskFromRow(r, { nameOf: (p) => names.get(p) ?? null });
			// Read through the endeavor, so a move the server has not finished
			// still shows the task where its endeavor is (decision 17).
			return [id, withEndeavor(t, work.endeavors)];
		})
	);
	work.milestones = Object.fromEntries(
		rows.milestones.map((r) => {
			const { id, ...m } = milestoneFromRow(r);
			return [id, m];
		})
	);
	work.jots = Object.fromEntries(
		[...rows.jots]
			.sort((a, b) => String(b.created).localeCompare(String(a.created)))
			.map((r) => {
				const { id, ...j } = jotFromRow(r, undefined, spheres.keyOf);
				return [id, j];
			})
	);
	// A throw discarded more than 30 days ago is deleted for good now.
	for (const [id, j] of Object.entries(work.jots)) {
		const gone = j.stage === 'discarded' ? goneOn(j) : null;
		if (!gone || gone > new Date()) continue;
		const { [id]: _, ...rest } = work.jots;
		work.jots = rest;
		deleteRow('jots', id).catch(() => {});
	}
	// Throws still waiting on this device show with the rest, marked as
	// waiting to sync, and are sent once the page is up (syncOutbox).
	for (const w of waiting(pb.authStore.record?.id ?? '')) {
		if (work.jots[w.id]) release(pb.authStore.record?.id ?? '', w.id);
		else work.jots = { [w.id]: waitingJot(w), ...work.jots };
	}
	work.reporting = Object.fromEntries(
		rows.reporting.map((r) => {
			const { id, ...x } = reportFromRow(r, (p) => names.get(p) ?? null, {
				orgName: (o) => orgNames.get(o) ?? null,
				personOrg: (p) => personOrgs.get(p) ?? null,
				personOf: (o) => orgPeople.get(o) ?? null
			});
			return [id, x];
		})
	);
	work.people = Object.fromEntries(
		rows.people.map((p) => {
			const rec = personFromRow(p, spheres.keyOf);
			return [
				p.id,
				{
					name: rec.name || 'Someone',
					spheres: rec.spheres,
					email: rec.email,
					phone: rec.phone,
					friendship: rec.friendship,
					// For Home's NOW (now.js): the person's stage and a line about them.
					stage: rec.stage,
					role: rec.role,
					relationship: rec.relationship
				}
			];
		})
	);
	work.rules = Object.fromEntries(
		(rows.jot_rules ?? []).map((r) => {
			const { id, ...x } = ruleFromRow(r);
			return [id, x];
		})
	);
	work.decisions = Object.fromEntries(
		(rows.jot_suggestions ?? []).map((r) => {
			const { id, ...x } = decisionFromRow(r);
			return [id, x];
		})
	);
	work.lifeRules = Object.fromEntries(
		(rows.rules ?? []).map((r) => {
			const { id, ...x } = lifeRuleFromRow(r);
			return [id, x];
		})
	);
	work.plans = Object.fromEntries(
		(rows.plans ?? []).map((r) => {
			const { id, ...x } = planFromRow(r, spheres.keyOf);
			return [id, x];
		})
	);
	status.source = 'live';
	status.version += 1;
	return { source: 'live', version: status.version };
}

const isLive = () => status.source === 'live';

/**
 * Open repeating tasks that say what a miss costs, and whose date has gone
 * by: each missed occurrence writes a lower line to the asset's value log
 * ("the task missed", −1), credited to the task's organization,
 * and the task moves on to its next date. The date moves first, so a
 * second tab does not log the same miss twice. True when it wrote anything.
 * @param {Record<string, Record<string, any>[]>} rows
 * @param {Date} [now]
 */
async function settleLapses(rows, now = new Date()) {
	let wrote = false;
	/** @type {Map<string, number>} */
	const latest = new Map();
	for (const v of [...(rows.valuations ?? [])].sort((a, b) =>
		`${pbDay(a.as_of)?.getTime() ?? 0}${a.created}`.localeCompare(`${pbDay(b.as_of)?.getTime() ?? 0}${b.created}`)
	)) {
		latest.set(v.asset, Number(v.amount_cents) / 100);
	}
	for (const r of rows.tasks ?? []) {
		const t = taskFromRow(r);
		const l = lapse(t, now);
		if (!l || !t.asset || !latest.has(t.asset)) continue;
		const moved = await attempt(() => updateRow('tasks', r.id, { due: toPbDay(l.next) }));
		if (moved === null) continue;
		const endeavor = rows.endeavors?.find((e) => e.id === r.endeavor);
		const org = endeavor?.organization || r.organization || '';
		for (const line of missLines(latest.get(t.asset) ?? 0, t.miss ?? 0, l.missed, t.name)) {
			const made = await attempt(() =>
				createRow('valuations', valuationToRow(t.asset ?? '', line.value, r.owner || myId(), now, {
					reason: line.reason,
					task: r.id,
					doneBy: r.done_by || '',
					creditOrg: org
				}))
			);
			if (made === null) break;
			latest.set(t.asset, line.value);
			wrote = true;
		}
	}
	return wrote;
}

/**
 * The default endeavor of an organization: the one already made for it, or
 * a new "General · <Organization>" made now. It is made only when a task
 * needs a home, so no endeavor is ever made for a sphere.
 * @param {string} org
 * @returns {Promise<string|null>}
 */
function defaultEndeavorFor(org) {
	const name = `General · ${currentBook().orgs?.[org]?.name ?? 'Organization'}`;
	const found = findDefaultEndeavor(work.endeavors, org, name);
	if (found) return Promise.resolve(found);
	// Two quick saves share one making, so they cannot make two Generals.
	let making = makingDefault.get(org);
	if (!making) {
		making = makeDefault(org, name).finally(() => makingDefault.delete(org));
		makingDefault.set(org, making);
	}
	return making;
}

/** Defaults being made, by organization. @type {Map<string, Promise<string|null>>} */
const makingDefault = new Map();

/**
 * Makes the General endeavor, unless another tab or device already did:
 * the server is asked first, and the unique index (wave 18) refuses a
 * second one, in which case the one that won is used.
 * @param {string} org
 * @param {string} name
 */
async function makeDefault(org, name) {
	if (isLive()) {
		const there = await defaultOnServer(org);
		if (there) {
			await refresh();
			return there;
		}
	}
	const id = await addEndeavor({ name, org, isDefault: true, state: 'now' });
	if (id || !isLive()) return id;
	const won = await defaultOnServer(org);
	if (won) {
		status.error = '';
		await refresh();
	}
	return won;
}

/** @param {string} org */
async function defaultOnServer(org) {
	try {
		const page = await pb
			.collection('endeavors')
			.getList(1, 1, { filter: pb.filter('organization = {:org} && is_default = true', { org }), sort: 'created' });
		return page.items[0]?.id ?? null;
	} catch {
		return null;
	}
}

/** @type {Promise<boolean>|null} */
let seeding = null;

/**
 * Starts a brand-new account, once: three spheres, its own organization
 * and a few examples (starter.js). The full sample is no longer written
 * here; it is opt-in under Settings → Your data → Load sample data. True
 * when it wrote anything. A failure part-way leaves what was written: the
 * account is then not empty, so it is never tried twice.
 * @param {Record<string, Record<string, any>[]>} rows
 */
function firstVisit(rows) {
	if (OWN.some((c) => rows[c]?.length)) return Promise.resolve(false);
	return (seeding ??= (async () => {
		try {
			if (!(await canSeed(pb))) return false;
			await startAccount(pb);
			return true;
		} catch (/** @type {any} */ e) {
			status.error =
				'Your starting records could not all be made. Add what is missing, or load the sample from Settings → Your data.';
			return true;
		}
	})());
}
const OWN = ['organizations', 'people', 'assets', 'tasks', 'endeavors'];

/**
 * @template T
 * @param {() => Promise<T>} run
 * @returns {Promise<T|null>} null when it failed; the reason is in status.error
 */
async function attempt(run) {
	status.error = '';
	try {
		return await run();
	} catch (/** @type {any} */ e) {
		const fields = e?.response?.data;
		const first = fields && typeof fields === 'object' ? Object.entries(fields)[0] : null;
		const said = /** @type {any} */ (first?.[1]);
		// Chief's own server rules (codes chief_…) say a whole sentence; a
		// duplicate gets a plain one; anything else names its field.
		// A collection or field the server does not have yet means its
		// migration has not run: say that, not PocketBase's own words.
		const missing =
			e?.status === 404 && /collection/i.test(String(e?.message ?? e?.response?.message ?? ''));
		status.error = missing
			? 'The database needs an update for this. Restart PocketBase so it applies the latest migrations, then try again.'
			: said?.code?.startsWith?.('chief_')
			? said.message
			: said?.code === 'validation_not_unique'
				? 'That is already recorded.'
				: first
					? `${first[0]}: ${said?.message ?? 'not accepted'}`
					: e?.message || 'Could not save.';
		return null;
	}
}

/* ── Tasks ──────────────────────────────────────────────────────────── */

/**
 * Changes a task on screen at once and stores it when live.
 * @param {string} id
 * @param {import('./tasks.js').Task} next
 */
export async function saveTask(id, next) {
	const before = work.tasks[id];
	// A task with an endeavor is in that endeavor's organization (decision 16).
	next = withEndeavor(next, work.endeavors);
	// Finishing a repeating task makes the next one (wave 16). The finished
	// one is marked first, so it is never made twice.
	const again = before && before.state !== 'done' ? nextOccurrence(next) : null;
	if (again) next = { ...next, repeatSpawned: true };
	work.tasks[id] = next;
	if (!isLive()) {
		if (again) await addTask(again);
		return true;
	}
	const ok = await attempt(() => updateRow('tasks', id, taskToRow(next)));
	if (ok === null && before) work.tasks[id] = before;
	if (ok !== null && again) {
		const made = await addTask(again);
		if (made === null) {
			// Not made: let it try again the next time it is finished.
			work.tasks[id] = { ...next, repeatSpawned: false };
			await attempt(() => updateRow('tasks', id, { repeat_spawned: false }));
		}
	}
	return ok !== null;
}

/**
 * @param {import('./tasks.js').Task} t
 * @returns {Promise<string|null>} the new task's id
 */
export async function addTask(t) {
	// With no endeavor given, its organization's default one is its home.
	if (t.org && !t.endeavor) {
		const home = await defaultEndeavorFor(t.org);
		if (home) t = { ...t, endeavor: home };
	}
	t = withEndeavor(t, work.endeavors);
	if (!isLive()) {
		const id = `t-${Date.now().toString(36)}`;
		work.tasks[id] = t;
		return id;
	}
	if (!t.org) {
		status.error = 'Pick the organization this task belongs in.';
		return null;
	}
	const row = await attempt(() => createRow('tasks', { ...taskToRow(t), owner: myId() }));
	if (!row) return null;
	work.tasks[row.id] = t;
	return row.id;
}

/* ── Spheres and overlaps ───────────────────────────────────────────── */

/**
 * Sets how close two spheres are, on screen at once and stored when live.
 * @param {string} a sphere key
 * @param {string} b sphere key
 * @param {number} level 50, 25 or 0
 */
export async function savePair(a, b, level) {
	const before = shell.overlaps;
	const old = before.find((o) => (o.a === a && o.b === b) || (o.a === b && o.b === a));
	shell.overlaps = setOverlap(before, a, b, level);
	if (!isLive()) return true;
	const aId = spheres.idOf(a);
	const bId = spheres.idOf(b);
	if (!aId || !bId) return false;
	const row = await attempt(async () => (await saveOverlap(aId, bId, level, old?.id ?? null)) ?? {});
	if (row === null) {
		shell.overlaps = before;
		return false;
	}
	if (/** @type {any} */ (row).id) {
		shell.overlaps = shell.overlaps.map((o) =>
			(o.a === a && o.b === b) || (o.a === b && o.b === a) ? { ...o, id: /** @type {any} */ (row).id } : o
		);
	}
	return true;
}

/**
 * Adds a sphere by name. With a parent, it is a sub-sphere (Yard under
 * Household).
 * @param {string} name
 * @param {string} [parentKey]
 */
export async function addSphere(name, parentKey = '') {
	if (!isLive() || !name.trim()) return false;
	if (shell.spheres.includes(sphereKey(name))) {
		status.error = `There is already a sphere called ${name.trim()}.`;
		return false;
	}
	const ok = await attempt(async () => {
		await createSphere(name, parentKey ? (spheres.idOf(parentKey) ?? '') : '');
	});
	// The reload runs ensureFoundations on what it has just read.
	if (ok !== null) await refresh();
	return ok !== null;
}

/**
 * Renames one of the account's spheres. Links are by record id, so
 * people, organizations, assets, jots and plans stay where they are. The
 * screens key spheres by name, so a focus on the old name follows it.
 * @param {string} key the sphere's current key
 * @param {string} name the new name, saved in capitals
 */
export async function renameSphere(key, name) {
	const label = sphereLabel(name);
	const id = isLive() ? spheres.idOf(key) : null;
	if (!id || !label) return false;
	const next = sphereKey(label);
	if (next !== key && shell.spheres.includes(next)) {
		status.error = `There is already a sphere called ${label}.`;
		return false;
	}
	const ok = await attempt(() => renameSphereRow(id, label));
	if (ok === null) return false;
	if (shell.sphere === key) setSphere(next);
	await refresh();
	return true;
}

/**
 * What uses a sphere, before deleting it (decision 24). Null when it is
 * not one of the account's own spheres or the backend is not reachable.
 * @param {string} key
 */
export async function usageOfSphere(key) {
	const id = isLive() ? spheres.idOf(key) : null;
	if (!id) return null;
	return attempt(() => sphereUsage(pb, id));
}

/**
 * Deletes a sphere: off every person and organization, its overlaps gone,
 * then the sphere (decision 24). A focus on it goes back to All life.
 * @param {string} key
 */
export async function removeSphere(key) {
	const id = isLive() ? spheres.idOf(key) : null;
	if (!id) return null;
	const done = await attempt(() => deleteSphere(pb, id));
	if (done) {
		if (shell.sphere === key) setSphere('all');
		await refresh();
	}
	return done;
}

/** A fresh account's first spheres: FAMILY, CHURCH and BUSINESS, as its own records. */
export async function addStarterSpheres() {
	if (!isLive()) return false;
	const ok = await attempt(async () => {
		await ensureSpheres(STARTER_SPHERES);
	});
	if (ok !== null) await refresh();
	return ok !== null;
}

/**
 * A Main account if the account has no Money asset yet (decision 38).
 * No-ops when there is no organization to attach it to. Safe to call more
 * than once. (The "Build <Sphere>" endeavor of decision 37 is retired.)
 */
export async function ensureFoundations(rows = /** @type {Record<string, Record<string, any>[]>|null} */ (null)) {
	const owner = myId();
	if (!owner || !pb.authStore.isValid) return false;
	// load() passes what it has just read, so nothing is fetched twice.
	const orgRows = rows?.organizations ?? (await pb.collection('organizations').getFullList());
	const chief = orgRows.find((o) => o.is_chief) || orgRows[0];
	if (!chief) return false;
	const wrote = false;
	const assetRows = rows?.assets ?? (await pb.collection('assets').getFullList());
	const heldMoney = assetRows.filter(
		(a) => a.category === 'money' && !a.let_go && a.stage !== 'done'
	);
	if (heldMoney.length) return wrote;
	const asset = await createRow('assets', {
		name: MAIN_MONEY_NAME,
		category: 'money',
		stage: 'now',
		blurb: '',
		notes: '',
		storage: '',
		liquidity: 'Liquid',
		tangibility: 'Intangible',
		inventory: false,
		value_mode: 'whole',
		owner
	});
	if (asset?.id) {
		await createRow('asset_links', ownerLinkToRow(chief.id, asset.id, 10000, owner));
	}
	return true;
}

/* ── Ownership links (decision 27) ──────────────────────────────────── */

/**
 * Records an organization's link to an asset. The server refuses Owner
 * shares past 100% and says how much is left (decision 25).
 * @param {{ org: string, asset: string, role: string, units?: number|null, started?: string, ended?: string }} f
 */
export async function addAssetLink(f) {
	if (!isLive()) return false;
	f = inHeldUnits(f, { cls: 'asset', id: f.asset });
	const ok = await attempt(() => createRow('asset_links', assetLinkToRow(f, myId())));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Changes a link's role, share or dates. Its two ends stay.
 * @param {string} rowId
 * @param {{ role: string, units?: number|null, started?: string, ended?: string }} f
 */
export async function saveAssetLink(rowId, f) {
	if (!isLive()) return false;
	const held = currentBook().assetLinks.find((l) => l.rowId === rowId)?.owned;
	if (held) f = inHeldUnits(f, { cls: 'asset', id: held });
	const ok = await attempt(() => updateRow('asset_links', rowId, assetLinkTerms(f)));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Ends a link on a day (today when not given): it stays as history and
 * holds nothing from then on, so its share is free for someone else.
 * @param {string} rowId
 * @param {string} [day] a date input's value
 */
export async function endAssetLink(rowId, day) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('asset_links', rowId, { ended: toPbDay(pbDay(day) ?? new Date()) }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Records an organization's link to another organization (decision 31).
 * The server refuses Owner shares of one organization past 100%.
 * @param {{ from: string, to: string, role: string, units?: number|null, started?: string, ended?: string }} f
 */
export async function addOrgLink(f) {
	if (!isLive()) return false;
	if (f.from === f.to) {
		status.error = 'An organization cannot hold itself.';
		return false;
	}
	f = inHeldUnits(f, { cls: 'organization', id: f.to });
	const ok = await attempt(() => createRow('org_links', orgLinkToRow(f, myId())));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Changes an organization link's role, share or dates. Its ends stay.
 * @param {string} rowId
 * @param {{ role: string, units?: number|null, started?: string, ended?: string }} f
 */
export async function saveOrgLink(rowId, f) {
	if (!isLive()) return false;
	const held = currentBook().orgShares.find((l) => l.rowId === rowId)?.owned;
	if (held) f = inHeldUnits(f, { cls: 'organization', id: held });
	const ok = await attempt(() => updateRow('org_links', rowId, orgLinkTerms(f)));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Ends an organization link on a day (today when not given).
 * @param {string} rowId
 * @param {string} [day]
 */
export async function endOrgLink(rowId, day) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('org_links', rowId, { ended: toPbDay(pbDay(day) ?? new Date()) }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * The percentage forms give a share out of 10,000. When the held side is
 * divided into its own units (wave 13) the server counts in those, so
 * the share is turned into them here.
 * @template {{ role: string, units?: number|null, parts?: number|null }} F
 * @param {F} f
 * @param {import('./assets.js').Node} held
 * @returns {F}
 */
function inHeldUnits(f, held) {
	if (f.parts !== undefined && f.parts !== null) return f;
	const total = unitsTotal(held, currentBook());
	if (!total || f.role !== 'Owner' || f.units === null || f.units === undefined) return f;
	return { ...f, parts: Math.round((f.units * total) / 10000) };
}

/**
 * Records ownership: one organization owning a share of another
 * organization or an asset (wave 13). Refuses an ownership loop and a
 * share past the whole before saving; the server checks both again.
 *
 * `parts` of `of` is the share ("1 of 6"); no `parts` is "not recorded
 * yet". When the owned side is not yet divided and has no recorded
 * shares, an `of` other than 100 divides it into that many units first.
 * @param {{ from: string, held: import('./assets.js').Node, parts?: number|null, of?: number|null,
 *           started?: string, ended?: string }} f
 */
export async function addOwnership(f) {
	if (!isLive()) return false;
	status.error = '';
	const book = currentBook();
	const problem = ownershipProblem(f, book);
	if (problem) {
		status.error = problem;
		return false;
	}
	const room = ownershipRoom(f.held, book);
	/** @type {{ parts?: number, units?: number|null }} */
	let share = { units: null };
	if (f.parts !== null && f.parts !== undefined) {
		if (room.total) share = { parts: f.parts };
		else if (f.of && f.of !== 100 && !room.recorded) {
			const coll = f.held.cls === 'organization' ? 'organizations' : 'assets';
			const set = await attempt(() => updateRow(coll, f.held.id, { stake_units: Math.round(f.of ?? 0) }));
			if (set === null) return false;
			share = { parts: f.parts };
		} else share = { units: Math.round(f.parts * 100) };
	}
	return saveHolding(f.from, f.held, { role: 'Owner', ...share, started: f.started, ended: f.ended });
}

/**
 * Records control: one organization deciding for another organization or
 * an asset, a controlling partner (wave 13). No share. Refuses a loop of
 * control before saving; the server checks it again.
 * @param {{ from: string, held: import('./assets.js').Node, note?: string }} f
 */
export async function addControl(f) {
	if (!isLive()) return false;
	status.error = '';
	const problem = controlProblem(f, currentBook());
	if (problem) {
		status.error = problem;
		return false;
	}
	return saveHolding(f.from, f.held, { role: 'Control', units: 0, note: (f.note ?? '').trim() });
}

/**
 * @param {string} from
 * @param {import('./assets.js').Node} held
 * @param {{ role: string, units?: number|null, parts?: number, note?: string, started?: string, ended?: string }} terms
 */
async function saveHolding(from, held, terms) {
	const ok =
		held.cls === 'organization'
			? await attempt(() => createRow('org_links', orgLinkToRow({ from, to: held.id, ...terms }, myId())))
			: await attempt(() => createRow('asset_links', assetLinkToRow({ org: from, asset: held.id, ...terms }, myId())));
	if (ok) await refresh();
	return ok !== null;
}

/* ── Assets, valuations, liabilities ────────────────────────────────── */

/**
 * Creates an asset, its first valuation and its owner's share, when
 * given. Live only.
 * @param {{ name: string, category: string, org?: string, value?: number|null,
 *           parent?: string|null, valueMode?: 'whole'|'parts', notes?: string,
 *           liquidity?: string, tangibility?: string, moneyKind?: string,
 *           reviewCadence?: string, stage?: import('./assets.js').AssetStage, group?: string|null }} f
 * @returns {Promise<string|null>} the new asset's id
 */
export async function addAsset(f) {
	if (!isLive()) return null;
	const owner = myId();
	const id = await attempt(async () => {
		// No sphere of its own: it is in its owner's (decision 16).
		// A floating asset goes to the Chief or first organization.
		const org = f.org || holdingOrgId(currentBook());
		const row = await createRow('assets', assetToRow(f, owner));
		if (typeof f.value === 'number') await createRow('valuations', valuationToRow(row.id, f.value, owner));
		if (org) await createRow('asset_links', ownerLinkToRow(org, row.id, 10000, owner));
		return row.id;
	});
	if (id) await refresh();
	return id;
}

/**
 * Saves an asset's own fields. The owner, parent and category of a Money
 * asset stay as they are unless the form sends them (decision 32).
 * @param {string} id
 * @param {Parameters<typeof assetToRow>[0]} f
 */
export async function saveAsset(id, f) {
	if (!isLive()) return false;
	if (wouldLeaveNoMoney({ id, stage: f.stage, category: f.category }, currentBook())) {
		status.error = LAST_MONEY_MESSAGE;
		return false;
	}
	const ok = await attempt(() => updateRow('assets', id, assetToRow(f)));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Sets an asset's Now / Soon / Later / Done stage (decision 36).
 * @param {string} id
 * @param {import('./assets.js').AssetStage} stage
 */
export async function saveAssetStage(id, stage) {
	if (wouldLeaveNoMoney({ id, stage }, currentBook())) {
		status.error = LAST_MONEY_MESSAGE;
		return false;
	}
	if (!isLive()) return false;
	const ok = await attempt(() =>
		updateRow('assets', id, { stage, let_go: stage === 'done', stage_set: toPbDay(new Date()) })
	);
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Adds a category the Chief named. Money cannot be created this way.
 * @param {string} name
 * @returns {Promise<string|null>} the slug
 */
export async function addAssetCategory(name) {
	if (!isLive()) return null;
	const s = slug(name);
	if (!s || isMoneyCategory(s)) return null;
	const row = await attempt(() =>
		createRow('asset_categories', { slug: s, name: name.trim(), retired: false, owner: myId() })
	);
	if (row) await refresh();
	return row ? s : null;
}

/**
 * Moves any assets out of a category, then deletes it. A built-in
 * category is retired so it does not return; a custom one is removed.
 * Money cannot be deleted.
 * @param {string} slugId
 * @param {string} [moveTo]
 * @returns {Promise<{ ok: boolean, reason?: string, count?: number }>}
 */
export async function deleteAssetCategory(slugId, moveTo = '') {
	if (!isLive()) return { ok: false, reason: 'Sign in to delete a category.' };
	if (isMoneyCategory(slugId)) {
		return { ok: false, reason: 'Money is a fixed category and cannot be deleted or renamed.' };
	}
	const book = currentBook();
	const inIt = Object.entries(book.assets).filter(([, a]) => !a.letGo && a.category === slugId);
	if (inIt.length) {
		if (!moveTo || moveTo === slugId) {
			return {
				ok: false,
				reason: `Move the ${inIt.length} ${inIt.length === 1 ? 'asset' : 'assets'} to another category first.`,
				count: inIt.length
			};
		}
		for (const [id, a] of inIt) {
			const ok = await saveAsset(id, {
				name: a.name,
				category: moveTo,
				blurb: a.blurb,
				storage: a.storage,
				parent: a.parent ?? null,
				valueMode: a.valueMode,
				notes: a.notes,
				liquidity: a.liquidity,
				tangibility: a.tangibility,
				moneyKind: a.moneyKind,
				reviewCadence: a.reviewCadence
			});
			if (!ok) return { ok: false, reason: status.error || 'Could not move an asset.' };
		}
	}
	const result = await attempt(async () => {
		/** @type {Record<string, any>[]} */
		let rows = [];
		try {
			rows = await pb.collection('asset_categories').getFullList();
		} catch (/** @type {any} */ e) {
			if (e?.status !== 404) throw e;
		}
		const custom = rows.find((r) => r.slug === slugId && !r.retired);
		const retiredRow = rows.find((r) => r.slug === slugId && r.retired);
		if (custom) await deleteRow('asset_categories', custom.id);
		const builtIn = ASSET_CATEGORIES.some((c) => c.id === slugId);
		if (builtIn && !retiredRow) {
			await createRow('asset_categories', {
				slug: slugId,
				name: categoryName(slugId, book),
				retired: true,
				owner: myId()
			});
		}
		return true;
	});
	if (!result) return { ok: false, reason: status.error || 'Could not delete this category.' };
	await refresh();
	return { ok: true };
}

/**
 * Records a new valuation, dated today. The latest one is the value.
 * @param {string} asset
 * @param {number} dollars
 */
export async function addValuation(asset, dollars, reason = '') {
	if (!isLive()) return false;
	const ok = await attempt(() => createRow('valuations', valuationToRow(asset, dollars, myId(), new Date(), { reason })));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * @param {Parameters<typeof liabilityToRow>[0]} f
 * @returns {Promise<string|null>}
 */
export async function addLiability(f) {
	if (!isLive()) return null;
	const row = await attempt(() => createRow('liabilities', liabilityToRow(f, myId())));
	if (row) await refresh();
	return row?.id ?? null;
}

/* ── Endeavors, organizations, cash ─────────────────────────────────── */

/**
 * @param {{ name: string, org: string, outcome?: string, state?: string, isDefault?: boolean }} f
 * @returns {Promise<string|null>} the new endeavor's id
 */
export async function addEndeavor(f) {
	const org = f.org || holdingOrgId(currentBook());
	if (!f.name.trim()) {
		status.error = 'An endeavor needs a name.';
		return null;
	}
	if (!org) {
		status.error = 'You need an organization to hold this. The Chief organization usually does.';
		return null;
	}
	f = { ...f, org };
	if (!isLive()) {
		const id = `e-${Date.now().toString(36)}`;
		const { id: _, ...e } = endeavorFromRow({ id, ...endeavorToRow(f, ''), organization: org });
		work.endeavors[id] = e;
		return id;
	}
	const row = await attempt(() => createRow('endeavors', endeavorToRow(f, myId())));
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * Moves an endeavor to Now, Soon, Later or Done, the same stages as
 * tasks and assets.
 * @param {string} id
 * @param {import('./tasks.js').EndeavorState} state
 */
export async function saveEndeavorState(id, state) {
	const before = work.endeavors[id];
	if (!before) return false;
	const next = endeavorStateOf(state);
	if (before.state === next) return true;
	work.endeavors[id] = { ...before, state: next, progress: next === 'done' ? 1 : before.progress };
	if (!isLive()) return true;
	const ok = await attempt(() => updateRow('endeavors', id, { state: next }));
	if (ok === null) {
		work.endeavors[id] = before;
		return false;
	}
	return true;
}

/**
 * The spheres an organization works in (decision 16), as keys. Live only.
 * @param {string} org
 * @param {string[]} keys
 */
export async function saveOrgSpheres(org, keys) {
	if (!isLive()) return false;
	const ids = keys.map((k) => spheres.idOf(k)).filter(Boolean);
	const ok = await attempt(() => updateRow('organizations', org, { spheres: ids }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Marks the Chief's own organization. At most one per account, so the
 * one marked before is unmarked first.
 * @param {string} org
 */
export async function makeChief(org) {
	if (!isLive()) return false;
	const ok = await attempt(async () => {
		const marked = await pb.collection('organizations').getFullList({ filter: 'is_chief = true' });
		for (const r of marked) if (r.id !== org) await updateRow('organizations', r.id, { is_chief: false });
		return updateRow('organizations', org, { is_chief: true });
	});
	if (ok) await refresh();
	return ok !== null;
}

/**
 * @param {{ name: string, code: string, blurb?: string, spheres?: string[], outside?: boolean }} f
 * @returns {Promise<string|null>}
 */
export async function addOrganization(f) {
	if (!isLive()) return null;
	const row = await attempt(async () => {
		const idOf = await ensureSpheres(f.spheres ?? []);
		// The reload that follows makes the Main account if this was the first
		// organization (ensureFoundations runs on every load).
		return createRow('organizations', orgToRow(f, myId(), idOf));
	});
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * Gives a person their associate side: a Person Org with the same name,
 * an individual (C), in their spheres, pointing at them. Tasks and
 * assets are tied to it. Returns the existing one if there is one.
 * @param {string} personId
 * @returns {Promise<string|null>}
 */
export async function addPersonOrg(personId) {
	const have = personOrgOf(personId, currentBook());
	if (have) return have;
	const p = work.people[personId];
	if (!p) {
		status.error = 'That person is not here.';
		return null;
	}
	if (!isLive()) return null;
	const f = personOrgFields({ id: personId, name: p.name, spheres: p.spheres });
	// Organization names are unique per account: a person called the same
	// as an organization you have gets "(Person)" on their associate side.
	const taken = new Set(Object.values(currentBook().orgs).map((o) => String(o.name).trim().toLowerCase()));
	if (taken.has(f.name.toLowerCase())) f.name = `${f.name} (Person)`;
	const row = await attempt(async () => {
		const idOf = await ensureSpheres(f.spheres);
		return createRow('organizations', orgToRow(f, myId(), idOf));
	});
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * One cash line (decision 9). Live only.
 * @param {Parameters<typeof cashToRow>[0]} f
 */
export async function addCash(f) {
	if (!isLive()) return false;
	const ok = await attempt(() => createRow('cash_entries', cashToRow(f, myId())));
	if (ok) await refresh();
	return ok !== null;
}

/* ── Endeavors move, milestones ─────────────────────────────────────── */

/**
 * Moves an endeavor to another organization, and its tasks with it
 * (decision 17). The server's hook moves the tasks in the same save when
 * it runs; the app moves any it has not, so the two never disagree.
 * @param {string} id
 * @param {string} org
 */
export async function moveEndeavor(id, org) {
	const e = work.endeavors[id];
	if (!e || !org || e.org === org) return false;
	const { tasks, moved } = moveTasksWith(work.tasks, id, org);
	if (!isLive()) {
		work.endeavors[id] = { ...e, org };
		work.tasks = tasks;
		return true;
	}
	const ok = await attempt(async () => {
		await updateRow('endeavors', id, { organization: org });
		for (const t of moved) await updateRow('tasks', t, { organization: org, endeavor: id });
		return true;
	});
	await refresh();
	return ok !== null;
}

/**
 * @param {string} endeavor
 * @param {string} title
 */
export async function addMilestone(endeavor, title, due = '') {
	if (!title.trim()) return false;
	const sort = Object.values(work.milestones).filter((m) => m.endeavor === endeavor).length + 1;
	if (!isLive()) {
		work.milestones[`m-${Date.now().toString(36)}`] = { endeavor, title: title.trim(), done: false, sort, due: due || null };
		return true;
	}
	const ok = await attempt(() => createRow('milestones', milestoneToRow({ endeavor, title, sort, due: due || '' }, myId())));
	if (ok) await refresh();
	return ok !== null;
}

/** Ticks a milestone off, or back on; shown at once, stored behind. */
/** @param {string} id */
export async function toggleMilestone(id) {
	const m = work.milestones[id];
	if (!m) return false;
	work.milestones[id] = { ...m, done: !m.done };
	if (!isLive()) return true;
	const ok = await attempt(() => updateRow('milestones', id, { done: !m.done }));
	if (ok === null) work.milestones[id] = m;
	return ok !== null;
}

/* ── Jots: Throw it, Sphere it, Task it ─────────────────────────────── */

/**
 * Throw it: the words, kept exactly, in All life. Nothing to choose.
 *
 * Each throw has its id before it is sent. If the server cannot be
 * reached, the throw waits on this device (outbox.js), shows at once
 * marked as waiting, and is sent once when the connection is back; the
 * same id means a second send can never make a second jot.
 * @param {string} text
 * @returns {Promise<string|null>} the jot's id (it may be waiting to sync: `pending`)
 */
export async function throwJot(text) {
	const words = text.trim();
	if (!words) return null;
	/** @type {import('./rows.js').Jot} */
	const jot = { text: words, stage: 'thrown', org: null, people: [], assets: [], task: null, result: null, thrown: 'just now', at: new Date().toISOString() };
	if (!isLive()) {
		const id = `j-${Date.now().toString(36)}`;
		work.jots = { [id]: jot, ...work.jots };
		return id;
	}
	const id = newRecordId();
	const sent = await sendJot(id, words);
	if (sent === 'refused') return null;
	if (sent === 'offline') {
		hold(myId(), { id, text: words, at: jot.at });
		work.jots = { [id]: { ...jot, pending: true }, ...work.jots };
		return id;
	}
	work.jots = { [id]: jot, ...work.jots };
	return id;
}

/** @param {import('./outbox.js').Waiting} w @returns {import('./rows.js').Jot} */
const waitingJot = (w) => ({ text: w.text, stage: 'thrown', org: null, people: [], assets: [], task: null, result: null, thrown: 'waiting', at: w.at, pending: true });

/**
 * Sends one throw. `offline` when nothing answered; `refused` when the
 * server said no (status.error says why).
 * @param {string} id @param {string} words
 * @returns {Promise<'saved'|'offline'|'refused'>}
 */
async function sendJot(id, words) {
	status.error = '';
	try {
		await createRow('jots', { id, ...jotToRow({ text: words, stage: 'thrown' }), owner: myId() });
		return 'saved';
	} catch (/** @type {any} */ e) {
		if (alreadySaved(e)) return 'saved';
		if (isNetwork(e)) return 'offline';
		await attempt(() => Promise.reject(e));
		return 'refused';
	}
}

let syncing = false;
/**
 * Sends the throws waiting on this device, oldest first, each once. Stops
 * at the first that cannot get through and tries again later (back
 * online, or the next load). Returns how many went up.
 */
export async function syncOutbox() {
	if (!isLive() || syncing) return 0;
	const account = myId();
	const list = waiting(account);
	if (!list.length) return 0;
	syncing = true;
	let sent = 0;
	try {
		for (const w of list) {
			const r = await sendJot(w.id, w.text);
			if (r === 'offline') break;
			release(account, w.id);
			if (r === 'refused') {
				// Kept on screen as a thought the server would not take; its
				// words are not lost, but it is no longer waiting.
				if (work.jots[w.id]) work.jots[w.id] = { ...work.jots[w.id], pending: false, refused: true };
				continue;
			}
			sent += 1;
			const had = work.jots[w.id];
			work.jots = had ? { ...work.jots, [w.id]: { ...had, pending: false, thrown: had.thrown === 'waiting' ? '' : had.thrown } } : { [w.id]: { ...waitingJot(w), pending: false }, ...work.jots };
		}
	} finally {
		syncing = false;
	}
	return sent;
}

/**
 * Sphere it: the organization the jot belongs in, the sphere it is in
 * (picked on the form, not inferred from the organization), and who and
 * what it is about. With neither an organization nor a sphere it stays
 * in All spheres, in the queue. The sphere is stored on the jot
 * (jots.sphere, wave 18), so it is there after a reload and on any device.
 * @param {string} id
 * @param {{ org: string|null, people: string[], assets: string[], sphere?: string|null }} f
 */
export async function sphereJot(id, f) {
	const before = work.jots[id];
	if (!before) return false;
	const sphere = f.sphere || null;
	const placed = Boolean(f.org || sphere);
	/** @type {import('./rows.js').Jot} */
	const next = {
		...before,
		org: f.org || null,
		people: f.people,
		assets: f.assets,
		sphere,
		stage: before.task ? 'tasked' : placed ? 'sphered' : 'thrown'
	};
	work.jots[id] = next;
	if (!isLive()) return true;
	const ok = await attempt(async () => {
		// A sphere on the switcher always has a record once loaded; make one
		// if not, so the pick is never dropped on the way to the server.
		const sphereId = sphere ? (spheres.idOf(sphere) ?? (await ensureSpheres([sphere]))(sphere)) : null;
		return updateRow(
			'jots',
			id,
			jotToRow({ org: next.org, people: next.people, assets: next.assets, stage: next.stage, sphereId })
		);
	});
	if (ok === null) work.jots[id] = before;
	return ok !== null;
}

/**
 * Task it: the jot became this task. The jot stays, marked, so its
 * words are never lost.
 * @param {string} id
 * @param {string} task
 */
export async function taskJot(id, task) {
	const before = work.jots[id];
	if (!before) return false;
	work.jots[id] = { ...before, stage: 'tasked', task };
	if (!isLive()) return true;
	const ok = await attempt(() => updateRow('jots', id, jotToRow({ stage: 'tasked', task })));
	if (ok === null) work.jots[id] = before;
	return ok !== null;
}

/**
 * Update it finished a jot (Homepage, 8 Dec 2026): it became a record, or
 * the Chief kept it as a thought. Either way it leaves Update it and stays
 * in the jot history with its words. `result` is what it became, if it
 * became something.
 * @param {string} id
 * @param {{ type: 'task'|'asset'|'person'|'organization'|'link', id: string }|null} [result]
 */
export async function finishJot(id, result = null) {
	const before = work.jots[id];
	if (!before) return false;
	const task = result?.type === 'task' ? result.id : null;
	work.jots[id] = { ...before, stage: 'tasked', task, result };
	if (!isLive()) return true;
	const ok = await attempt(() => updateRow('jots', id, jotToRow({ stage: 'tasked', result })));
	if (ok === null) work.jots[id] = before;
	return ok !== null;
}

/**
 * Reopen: a finished, kept or discarded throw goes back into Update it.
 * What it made is not touched; the throw just no longer says it made it,
 * and it can be finished again (its run is cleared).
 * @param {string} id
 */
export async function reopenJot(id) {
	const before = work.jots[id];
	if (!before) return false;
	work.jots[id] = { ...before, stage: 'thrown', task: null, result: null, discardedAt: undefined };
	if (!isLive()) return true;
	const ok = await attempt(() => updateRow('jots', id, jotToRow({ stage: 'thrown', result: null })));
	if (ok === null) {
		work.jots[id] = before;
		return false;
	}
	await releaseJot(id);
	return true;
}

/**
 * Claims a throw before it is finished into records (wave 27): the run's
 * id is the throw's own, so if another device has already claimed it the
 * database refuses and nothing is made twice. Without wave 27 yet, the
 * throw still finishes, unguarded.
 * @param {string} id
 * @returns {Promise<boolean>} false: do not finish it (status.error says why)
 */
export async function claimJot(id) {
	if (!isLive()) return true;
	status.error = '';
	try {
		await createRow('jot_runs', { id, owner: myId(), jot: id });
		return true;
	} catch (/** @type {any} */ e) {
		if (e?.status === 404) return true;
		if (alreadySaved(e)) {
			status.error = 'This throw has already been finished, maybe on another device.';
			return false;
		}
		if (isNetwork(e)) {
			status.error = 'No connection. Finish it when you are back online.';
			return false;
		}
		await attempt(() => Promise.reject(e));
		return false;
	}
}

/** Lets a throw be finished again: after a failed finish, or a reopen. @param {string} id */
export async function releaseJot(id) {
	if (!isLive()) return;
	await deleteRow('jot_runs', id).catch(() => {});
}

/**
 * Discard: the throw leaves Update it and waits 30 days in Throw history,
 * where it can be restored, before it is deleted for good (wave 27).
 * Without wave 27 yet it is deleted at once.
 * @param {string} id
 * @returns {Promise<'discarded'|'deleted'|null>}
 */
export async function discardJot(id) {
	const before = work.jots[id];
	if (!before) return null;
	if (!isLive()) {
		work.jots[id] = { ...before, stage: 'discarded', discardedAt: new Date().toISOString() };
		return 'discarded';
	}
	try {
		status.error = '';
		await updateRow('jots', id, { status: 'discarded' });
		work.jots[id] = { ...before, stage: 'discarded', discardedAt: new Date().toISOString() };
		return 'discarded';
	} catch (/** @type {any} */ e) {
		// The server does not know `discarded` yet (wave 27 not applied).
		if (e?.status === 400 && e?.response?.data?.status) return (await removeJot(id)) ? 'deleted' : null;
		await attempt(() => Promise.reject(e));
		return null;
	}
}

/* ── Jot suggestions and rules (decision 28) ───────────────────────── */

/**
 * What Chief suggests for a jot now, from the account's rules and the
 * names on file. Nothing is stored until it is accepted or declined.
 * @param {string} id
 * @returns {import('./jotrules.js').Suggestion[]}
 */
export function suggestionsFor(id) {
	const jot = work.jots[id];
	if (!jot) return [];
	return suggestFor(id, jot, {
		rules: work.rules,
		orgs: /** @type {Record<string, { name: string }>} */ (currentBook().orgs),
		people: work.people,
		assets: activeAssets(),
		decided: Object.values(work.decisions)
	});
}

/**
 * Accepts or declines one suggestion. Accepting attaches it to the jot
 * (Sphere it's own write) and counts a use of its rule; either way the
 * decision is kept, so it is not offered again for that jot.
 * @param {string} id the jot
 * @param {import('./jotrules.js').Suggestion} s
 * @param {'accepted'|'declined'} state
 */
export async function decide(id, s, state) {
	const jot = work.jots[id];
	if (!jot) return false;
	if (state === 'accepted' && !(await sphereJot(id, accept(jot, s)))) return false;
	return noteDecision(id, s, state);
}

/**
 * Keeps what the user decided about a suggestion, without attaching it
 * again — Sphere it attaches what was accepted there in its own write.
 * @param {string} id the jot
 * @param {import('./jotrules.js').Suggestion} s
 * @param {'accepted'|'declined'} state
 */
export async function noteDecision(id, s, state) {
	const at = new Date().toISOString();
	const local = { jot: id, kind: s.kind, target: s.target, rule: s.rule, reason: s.reason, state, at };
	if (!isLive()) {
		work.decisions[`d-${Date.now().toString(36)}-${Object.keys(work.decisions).length}`] = local;
		return true;
	}
	const row = await attempt(() => createRow('jot_suggestions', decisionToRow(id, s, state, myId())));
	if (!row) return false;
	work.decisions[row.id] = local;
	const rule = s.rule ? work.rules[s.rule] : null;
	if (state === 'accepted' && s.rule && rule) {
		const uses = rule.uses + 1;
		const done = await attempt(() => updateRow('jot_rules', /** @type {string} */ (s.rule), { uses, last_used: at.replace('T', ' ') }));
		if (done) work.rules[s.rule] = { ...rule, uses, lastUsed: at.slice(0, 10) };
	}
	return true;
}

/**
 * Makes a rule. Live only: the sample's rules are placeholders.
 * @param {{ keyword: string, org?: string|null, people?: string[], assets?: string[], notes?: string }} f
 * @returns {Promise<string|null>}
 */
export async function addRule(f) {
	if (!isLive()) return null;
	if (!f.keyword.trim()) {
		status.error = 'Give the rule a word to look for.';
		return null;
	}
	if (!f.org && !f.people?.length && !f.assets?.length) {
		status.error = 'Pick where a jot with that word goes.';
		return null;
	}
	const row = await attempt(() => createRow('jot_rules', { ...ruleToRow({ people: [], assets: [], ...f }), owner: myId() }));
	if (!row) return null;
	work.rules[row.id] = ruleFromRow(row);
	return row.id;
}

/**
 * Changes a rule: its word, where it sends a jot, or whether it is on.
 * @param {string} id
 * @param {{ keyword?: string, org?: string|null, people?: string[], assets?: string[], off?: boolean, notes?: string }} f
 */
export async function saveRule(id, f) {
	const before = work.rules[id];
	if (!before || !isLive()) return false;
	const row = await attempt(() => updateRow('jot_rules', id, ruleToRow(f)));
	if (!row) return false;
	work.rules[id] = ruleFromRow(row);
	return true;
}

/**
 * Deletes rules — one, or all of them. What was accepted from them stays
 * on the jots, and their kept decisions lose only the link to the rule.
 * @param {string[]} ids
 */
export async function deleteRules(ids) {
	if (!isLive()) return false;
	for (const id of ids) {
		const ok = await attempt(() => deleteRow('jot_rules', id));
		if (ok === null) return false;
		delete work.rules[id];
		for (const d of Object.values(work.decisions)) if (d.rule === id) d.rule = null;
	}

	return true;
}

/* ── Standing Rules (must / must-not) ────────────────────────────────── */

/**
 * Level 1: write a must or a must-not. Ties are not required.
 * @param {{ title: string, kind?: 'do'|'dont', orgs?: string[] }} f
 * @returns {Promise<string|null>}
 */
export async function addLifeRule(f) {
	if (!String(f.title ?? '').trim()) {
		status.error = 'Give the rule a short must, or must-not.';
		return null;
	}
	/** @type {import('./liferules.js').LifeRule} */
	const rec = {
		title: String(f.title).trim(),
		kind: f.kind === 'dont' ? 'dont' : 'do',
		orgs: f.orgs ?? [],
		endeavor: null,
		watch: '',
		guards: '',
		notes: '',
		at: new Date().toISOString()
	};
	if (!isLive()) {
		const id = `r-${Date.now().toString(36)}`;
		work.lifeRules[id] = rec;
		return id;
	}
	const row = await attempt(() => createRow('rules', lifeRuleToRow(rec, myId())));
	if (!row) return null;
	const { id, ...rest } = lifeRuleFromRow(row);
	work.lifeRules[id] = rest;
	return id;
}

/**
 * @param {string} id
 * @param {Partial<import('./liferules.js').LifeRule>} f
 */
export async function saveLifeRule(id, f) {
	const before = work.lifeRules[id];
	if (!before) return false;
	const next = { ...before, ...f };
	if (f.orgs) next.orgs = f.orgs;
	work.lifeRules[id] = next;
	if (!isLive()) return true;
	const row = await attempt(() => updateRow('rules', id, lifeRuleToRow(f)));
	if (!row) {
		work.lifeRules[id] = before;
		return false;
	}
	const { id: _, ...rest } = lifeRuleFromRow(row);
	work.lifeRules[id] = { ...next, ...rest };
	return true;
}

/** @param {string} id */
export async function removeLifeRule(id) {
	if (!work.lifeRules[id]) return false;
	if (!isLive()) {
		delete work.lifeRules[id];
		return true;
	}
	const ok = await attempt(() => deleteRow('rules', id));
	if (ok === null) return false;
	delete work.lifeRules[id];
	return true;
}

/**
 * Level 3: create an endeavor to follow through on a Rule, on one of
 * its organizations, or on the Chief organization if it would float.
 * @param {string} id
 * @returns {Promise<string|null>} the endeavor id
 */
export async function followThroughRule(id) {
	const rule = work.lifeRules[id];
	if (!rule) return null;
	if (rule.endeavor && work.endeavors[rule.endeavor]) return rule.endeavor;
	const org = rule.orgs[0] || holdingOrgId(currentBook());
	const eid = await addEndeavor({
		name: followThroughName(rule.title),
		org,
		outcome: rule.title,
		state: 'now'
	});
	if (!eid) return null;
	await saveLifeRule(id, { endeavor: eid });
	return eid;
}

/* ── Business plans ─────────────────────────────────────────────────── */

/**
 * Level 2: a business plan in two points, a title and a short purpose,
 * in a sphere (or sub-sphere).
 * @param {{ title: string, purpose?: string, sphere: string|null }} f
 * @returns {Promise<string|null>}
 */
export async function addPlan(f) {
	if (!String(f.title ?? '').trim()) {
		status.error = 'Give the plan a title.';
		return null;
	}
	/** @type {import('./plans.js').Plan} */
	const rec = {
		title: String(f.title).trim(),
		purpose: String(f.purpose ?? '').trim(),
		sphere: f.sphere && f.sphere !== 'all' ? f.sphere : null,
		org: null,
		paragraphs: [],
		at: new Date().toISOString()
	};
	if (!isLive()) {
		const id = `plan-${Date.now().toString(36)}`;
		work.plans[id] = rec;
		return id;
	}
	const row = await attempt(() => createRow('plans', planToRow(rec, spheres.idOf, myId())));
	if (!row) return null;
	const { id, ...rest } = planFromRow(row, spheres.keyOf);
	work.plans[id] = rest;
	return id;
}

/**
 * @param {string} id
 * @param {Partial<import('./plans.js').Plan>} f
 */
export async function savePlan(id, f) {
	const before = work.plans[id];
	if (!before) return false;
	if (f.title !== undefined && !String(f.title).trim()) {
		status.error = 'Give the plan a title.';
		return false;
	}
	const next = { ...before, ...f };
	work.plans[id] = next;
	if (!isLive()) return true;
	const row = await attempt(() => updateRow('plans', id, planToRow(f, spheres.idOf)));
	if (!row) {
		work.plans[id] = before;
		return false;
	}
	const { id: _, ...rest } = planFromRow(row, spheres.keyOf);
	work.plans[id] = rest;
	return true;
}

/** @param {string} id */
export async function removePlan(id) {
	if (!work.plans[id]) return false;
	if (!isLive()) {
		delete work.plans[id];
		return true;
	}
	const ok = await attempt(() => deleteRow('plans', id));
	if (ok === null) return false;
	delete work.plans[id];
	return true;
}

/**
 * Level 3: add a paragraph to a plan, under a usual section if wanted.
 * @param {string} id
 * @param {string} text
 * @param {string} [section]
 */
export async function addParagraph(id, text, section = '') {
	const plan = work.plans[id];
	if (!plan || !String(text ?? '').trim()) return false;
	const paragraphs = [
		...plan.paragraphs,
		{ id: nextParagraphId(plan.paragraphs), section, text: String(text).trim(), pushed: null }
	];
	return savePlan(id, { paragraphs });
}

/**
 * @param {string} id
 * @param {string} pid
 */
export async function removeParagraph(id, pid) {
	const plan = work.plans[id];
	if (!plan) return false;
	return savePlan(id, { paragraphs: plan.paragraphs.filter((p) => p.id !== pid) });
}

/**
 * Level 4: push a paragraph to an endeavor or an asset. It goes to the
 * plan's organization, an organization in its sphere, or the Chief —
 * never straight to the sphere — and the paragraph notes what it became.
 * @param {string} id
 * @param {string} pid
 * @param {'endeavor'|'asset'} kind
 * @returns {Promise<string|null>} the new record's id
 */
export async function pushParagraph(id, pid, kind) {
	const plan = work.plans[id];
	const para = plan?.paragraphs.find((p) => p.id === pid);
	if (!plan || !para) return null;
	if (para.pushed) return para.pushed.id;
	const org = planOrg(plan, currentBook());
	const name = pushName(para.text);
	const made =
		kind === 'asset'
			? await addAsset({ name, category: 'other', org, notes: para.text, stage: 'now' })
			: await addEndeavor({ name, org, outcome: para.text, state: 'now' });
	if (!made) return null;
	const latest = work.plans[id] ?? plan;
	await savePlan(id, {
		paragraphs: latest.paragraphs.map((p) => (p.id === pid ? { ...p, pushed: { kind, id: made } } : p))
	});
	return made;
}

/* ── Reporting (Structure) ──────────────────────────────────────────── */

/** The person behind an organization, when it is a Person Org. @param {string|null|undefined} org */
const personBehind = (org) => (org ? (/** @type {any} */ (currentBook().orgs)[org]?.person ?? null) : null);

/** How an organization is named in a reporting line: a Person Org by its person. @param {string|null|undefined} org */
export function reportName(org) {
	if (!org) return '';
	const o = /** @type {any} */ (currentBook().orgs)[org];
	if (!o) return '';
	return (o.person ? work.people[o.person]?.name : null) ?? o.name ?? '';
}

/** @returns {import('./rows.js').ReportCtx} */
function reportCtx() {
	const orgs = /** @type {Record<string, any>} */ (currentBook().orgs);
	return {
		orgName: (o) => orgs[o]?.name ?? null,
		personOf: (o) => orgs[o]?.person ?? null,
		personOrg: (p) => Object.keys(orgs).find((o) => orgs[o]?.person === p) ?? null
	};
}

/**
 * A reporting line between two organizations (wave 23); a person's is
 * their Person Org. `to` is the organization reported to, or `toText`
 * words when it is not on file.
 * @param {{ from: string, to?: string|null, toText?: string, as?: string, org?: string|null, since?: Date|null }} f
 * @returns {Promise<string|null>}
 */
export async function addReport(f) {
	if (!f.from) {
		status.error = 'Pick who this is about.';
		return null;
	}
	if (f.to && f.to === f.from) {
		status.error = 'Nobody reports to themselves.';
		return null;
	}
	const fields = reportToRow({
		who: personBehind(f.from) ?? '',
		fromOrg: f.from,
		toOrg: f.to || null,
		to: personBehind(f.to),
		toOrgName: reportName(f.to),
		toText: f.toText ?? '',
		as: f.as ?? '',
		org: f.org ?? null,
		since: f.since ?? null
	});
	if (!isLive()) {
		const id = `r-${Date.now().toString(36)}`;
		const nameOf = (/** @type {string} */ p) => work.people[p]?.name ?? null;
		const { id: _, ...x } = reportFromRow({ id, ...fields, since: f.since ? f.since.toISOString() : '' }, nameOf, reportCtx());
		work.reporting[id] = x;
		return id;
	}
	const row = await attempt(() => createRow('reporting', { ...fields, owner: myId() }));
	// Before wave 23 a link has to start at a person.
	if (!row && !fields.who && /^who:/.test(status.error)) {
		status.error =
			'A reporting line that starts at an organization, not a person, needs the database update (wave 23). Pick a person for now.';
	}
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * @param {string} id
 * @param {{ to?: string|null, toText?: string, as?: string, since?: Date|null }} f
 *   `to` is an organization.
 */
export async function saveReport(id, f) {
	const cur = work.reporting[id];
	if (!cur) return false;
	if (f.to && f.to === cur.who) {
		status.error = 'Nobody reports to themselves.';
		return false;
	}
	/** @type {Parameters<typeof reportToRow>[0]} */
	const change = { as: f.as, since: f.since };
	if (f.to !== undefined || f.toText !== undefined) {
		change.toOrg = f.to || null;
		change.to = personBehind(f.to);
		change.toOrgName = reportName(f.to);
		change.toText = f.toText ?? '';
	}
	if (!isLive()) {
		const toName = f.to ? reportName(f.to) || 'Someone' : String(f.toText ?? cur.toName).trim() || 'No one yet';
		const as = f.as ?? cur.as;
		work.reporting[id] = {
			...cur,
			as,
			to: f.to === undefined ? cur.to : f.to || null,
			toName,
			meta: [as, `reports to ${f.to ? toName.split(' ')[0] : toName.toLowerCase()}`].filter(Boolean).join(' · ')
		};
		return true;
	}
	const ok = await attempt(() => updateRow('reporting', id, reportToRow(change)));
	if (ok) await refresh();
	return ok !== null;
}

/* ── Liabilities ────────────────────────────────────────────────────── */

/**
 * Changes a liability's terms. Live only; the balance is never typed,
 * it follows from the terms.
 * @param {string} id
 * @param {{ type?: string, lender?: string|null, asset?: string|null, rate?: number,
 *           payment?: number, frequency?: string, months?: number,
 *           started?: Date|string|null, startAmount?: number }} f
 */
export async function saveLiability(id, f) {
	if (!isLive()) return false;
	/** @type {Record<string, any>} */
	const patch = {};
	if (f.type !== undefined) patch.type = f.type || 'Other';
	if (f.lender !== undefined) patch.lender = f.lender || '';
	if (f.asset !== undefined) patch.asset = f.asset || '';
	if (f.rate !== undefined) patch.rate = f.rate;
	if (f.payment !== undefined) patch.payment_cents = Math.round(f.payment * 100);
	if (f.frequency !== undefined) patch.frequency = ['Quarterly', 'Yearly'].includes(f.frequency) ? f.frequency : 'Monthly';
	if (f.months !== undefined) patch.months = f.months;
	if (f.started !== undefined) {
		patch.started = f.started instanceof Date ? toPbDay(f.started) : f.started || '';
		if (f.started instanceof Date) patch.due_day = f.started.getDate();
	}
	if (f.startAmount !== undefined) patch.start_cents = Math.round(Number(f.startAmount) * 100);
	const ok = await attempt(() => updateRow('liabilities', id, patch));
	if (ok) await refresh();
	return ok !== null;
}

/* ── Load sample data ───────────────────────────────────────────────── */

/**
 * What this account's sample is: 'anon' (not signed in), 'error' (could
 * not check, e.g. the session could not be refreshed), or one of
 * seed.js sampleStateOf: 'none' | 'partial' | 'loaded'. Both sample
 * screens read this one answer.
 * @returns {Promise<'anon'|'error'|'none'|'partial'|'loaded'>}
 */
export async function sampleState() {
	if (!isLive()) return 'anon';
	try {
		await pb.collection('users').authRefresh();
	} catch {
		return 'error';
	}
	const s = sampleStateOf(pb.authStore.record);
	return s === 'unknown' ? 'error' : s;
}

/**
 * Adds the sample records beside the account's own, once. Nothing is
 * deleted or overwritten (see seed.js for what is reused).
 * @returns {Promise<Record<string, number>|null>} rows written, by collection
 */
export async function loadSample() {
	if (!isLive()) return null;
	const count = await attempt(async () => {
		const s = await sampleState();
		if (s === 'error') throw new Error('Could not check this account just now. Try again.');
		if (s === 'loaded') throw new Error('The sample has already been loaded into this account.');
		return seedAccount(pb);
	});
	await refresh();
	return count;
}

/**
 * Takes the loaded sample back out (decision 21): only rows it wrote, and
 * not those the Chief has changed since or still uses.
 * @returns {Promise<Awaited<ReturnType<typeof removeSample>>|null>}
 */
export async function removeSampleData() {
	if (!isLive()) return null;
	const done = await attempt(() => removeSample(pb));
	await refresh();
	return done;
}

/* ── Add, save and delete ───────────────────────────────────────── */

/**
 * What still points at a record, ignoring children PocketBase will
 * cascade with the parent.
 * @param {string} collection
 * @param {string} id
 */
export async function usageOfRecord(collection, id) {
	const rows = await loadAll();
	return blockingUsage(collection, usageFromRows(rows, id));
}

/**
 * Deletes a record when nothing else still needs it. If something does,
 * the reason is in status.error, naming what still links to it.
 * @param {string} collection
 * @param {string} id
 */
/**
 * @param {string} collection
 * @param {string} id
 * @param {{ unlink?: boolean }} [opts] `unlink` clears optional links first, then deletes.
 */
export async function removeOwned(collection, id, opts = {}) {
	status.blocked = [];
	if (!isLive()) {
		status.error = 'Sign in to delete a record.';
		return false;
	}
	const done = await attempt(async () => {
		let blocked = await usageOfRecord(collection, id);
		if (blocked.length && opts.unlink) {
			const { patches, leftover } = unlinkPatches(id, blocked, await loadAll());
			for (const p of patches) await updateRow(p.collection, p.id, p.patch);
			blocked = leftover.length ? leftover : await usageOfRecord(collection, id);
		}
		if (blocked.length) {
			status.blocked = usageItems(blocked);
			throw new Error(describeUsage(blocked));
		}
		await deleteRow(collection, id);
		return true;
	});
	if (done) await refresh();
	return done !== null && done !== false;
}

/**
 * @param {Parameters<typeof personToRow>[0]} f
 * @returns {Promise<string|null>}
 */
export async function addPerson(f) {
	if (!isLive()) return null;
	const row = await attempt(async () => {
		const idOf = await ensureSpheres(f.spheres ?? []);
		return createRow('people', personToRow(f, myId(), idOf));
	});
	if (row) await refresh();
	// Every person has both sides (plan 5b): the Person Org comes with
	// them. If it cannot be made the person still stands; the person page
	// offers to make it.
	if (row?.id) await addPersonOrg(row.id);
	return row?.id ?? null;
}

/**
 * @param {string} id
 * @param {Parameters<typeof personToRow>[0]} f
 */
export async function savePerson(id, f) {
	if (!isLive()) return false;
	const ok = await attempt(async () => {
		const idOf = await ensureSpheres(f.spheres ?? []);
		const row = personToRow(f, myId(), idOf);
		return updateRow('people', id, {
			first_name: row.first_name,
			last_name: row.last_name,
			role: row.role,
			relationship: row.relationship,
			email: row.email,
			phone: row.phone,
			notes: row.notes,
			spheres: row.spheres,
			cadence: row.cadence
		});
	});
	if (ok) await refresh();
	return ok !== null;
}

/** @param {string} id */
/** @param {string} id @param {{ unlink?: boolean }} [opts] */
export const removePerson = (id, opts) => removeOwned('people', id, opts);

/**
 * "This is me" (wave 20): marks an organization as yours, so it shows as
 * Us. A person's switch sets it on their Person Org.
 * @param {string} orgId
 * @param {boolean} on
 */
export async function saveIsMe(orgId, on) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('organizations', orgId, { is_me: on }));
	if (ok) await refresh();
	return ok !== null;
}

/* ── Asset groups (wave 22) ─────────────────────────────────────────── */

/**
 * A group: a whole that assets belong to for browsing ("The Heart of
 * Joseph"). It adds no value and passes on no ownership.
 * @param {{ name: string, kind?: string }} f
 * @returns {Promise<string|null>}
 */
export async function addGroup(f) {
	const name = String(f.name ?? '').trim();
	if (!isLive() || !name) return null;
	const row = await attempt(() => createRow('asset_groups', { name, kind: String(f.kind ?? '').trim(), notes: '', owner: myId() }));
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * @param {string} id
 * @param {{ name?: string, kind?: string }} f
 */
export async function saveGroup(id, f) {
	if (!isLive()) return false;
	/** @type {Record<string, string>} */
	const row = {};
	if (f.name !== undefined) row.name = String(f.name).trim();
	if (f.kind !== undefined) row.kind = String(f.kind).trim();
	const ok = await attempt(() => updateRow('asset_groups', id, row));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Deletes a group. Its assets stay, outside any group.
 * @param {string} id
 */
export async function removeGroup(id) {
	if (!isLive()) return false;
	const ok = await attempt(async () => {
		for (const [aid, a] of Object.entries(currentBook().assets)) {
			if (a.group === id) await updateRow('assets', aid, { group: '' });
		}
		await deleteRow('asset_groups', id);
		return true;
	});
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Puts an asset in a group, or takes it out with ''.
 * @param {string} assetId
 * @param {string} groupId
 */
export async function setAssetGroup(assetId, groupId) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('assets', assetId, { group: groupId || '' }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Makes an asset a license: a right granted out of another asset (wave
 * 24), or clears that. Whoever holds the license owns this asset through
 * its ownership links; the asset it comes out of keeps its own owners.
 * @param {string} assetId
 * @param {{ from: string|null, terms?: string, ends?: Date|null }} f
 */
export async function saveLicense(assetId, f) {
	if (!isLive()) return false;
	if (f.from && f.from === assetId) {
		status.error = 'An asset cannot be licensed out of itself.';
		return false;
	}
	const ok = await attempt(async () => {
		const row = await updateRow('assets', assetId, {
			licensed_from: f.from || '',
			license_terms: f.from ? String(f.terms ?? '').trim() : '',
			license_ends: f.from && f.ends ? toPbDay(f.ends) : ''
		});
		// A server without wave 24 drops fields it does not know and still
		// answers: say so, rather than claim it was saved.
		if (row && !Object.hasOwn(row, 'licensed_from')) {
			throw new Error('The database needs an update for licenses. Restart PocketBase so it applies the latest migrations, then try again.');
		}
		return row;
	});
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Renames a category (plan 7f): one you made, or one of Chief's own
 * through an override row of yours. Money keeps its name.
 * @param {string} slug
 * @param {string} name
 */
export async function renameCategory(slug, name) {
	const n = String(name ?? '').trim();
	if (!isLive() || !n || isMoneyCategory(slug)) return false;
	const ok = await attempt(async () => {
		const rows = await pb.collection('asset_categories').getFullList({ filter: pb.filter('slug = {:s}', { s: slug }) });
		const own = rows.find((r) => !r.retired);
		if (own) return updateRow('asset_categories', own.id, { name: n });
		// One of Chief's own categories: the new name is kept in a row of
		// the account's own under the same slug (plan 7f). No migration.
		if (!ASSET_CATEGORIES.some((c) => c.id === slug)) throw new Error('There is no category with that name to rename.');
		return createRow('asset_categories', { slug, name: n, retired: false, owner: myId() });
	});
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Marks an organization as from outside your world, or not (wave 20).
 * @param {string} orgId
 * @param {boolean} on
 */
export async function saveOutside(orgId, on) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('organizations', orgId, { outside: on }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Adds an organization from outside your world (wave 20): a lender, a
 * payee. A name is enough; it is kept out of the front views and never
 * gets a person. Returns its id, or an existing one with the same name.
 * @param {string} name
 * @returns {Promise<string|null>}
 */
export async function addOutsideOrg(name) {
	const n = String(name ?? '').trim();
	if (!isLive() || !n) return null;
	const same = Object.entries(currentBook().orgs).find(([, o]) => String(o.name).trim().toLowerCase() === n.toLowerCase());
	if (same) return same[0];
	const row = await attempt(() =>
		createRow('organizations', orgToRow({ name: n, code: 'B', blurb: '', outside: true }, myId()))
	);
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * Friend | Associate details (wave 21). A level is 1–10, or null to clear.
 * @param {string} personId
 * @param {number|null} level
 */
export async function saveFriendship(personId, level) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('people', personId, { friendship_level: level ?? 0 }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * The associate side's work email and level (wave 21).
 * @param {string} orgId
 * @param {{ workEmail?: string, level?: number|null }} f
 */
export async function saveAssociate(orgId, f) {
	if (!isLive()) return false;
	/** @type {Record<string, any>} */
	const row = {};
	if (f.workEmail !== undefined) row.work_email = String(f.workEmail).trim();
	if (f.level !== undefined) row.associate_level = f.level ?? 0;
	const ok = await attempt(() => updateRow('organizations', orgId, row));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * Moves a person or an organization to Now, Soon, Later or Done (wave 19).
 * @param {'people'|'organizations'} collection
 * @param {string} id
 * @param {import('./stages.js').Stage} stage
 */
export async function saveStage(collection, id, stage) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow(collection, id, { stage }));
	if (ok) await refresh();
	return ok !== null;
}

/**
 * @param {string} id
 * @param {{ name: string, blurb?: string }} f
 */
export async function saveOrganization(id, f) {
	if (!isLive()) return false;
	const ok = await attempt(() => updateRow('organizations', id, { name: f.name, blurb: f.blurb ?? '' }));
	if (ok) await refresh();
	return ok !== null;
}

/** @param {string} id */
/** @param {string} id @param {{ unlink?: boolean }} [opts] */
export const removeOrganization = (id, opts) => removeOwned('organizations', id, opts);

/** @param {string} id */
/** @param {string} id @param {{ unlink?: boolean }} [opts] */
export async function removeTask(id, opts = {}) {
	if (!isLive()) {
		delete work.tasks[id];
		return true;
	}
	return removeOwned('tasks', id, opts);
}

/** @param {string} id */
/** @param {string} id @param {{ unlink?: boolean }} [opts] */
export async function removeEndeavor(id, opts = {}) {
	return removeOwned('endeavors', id, opts);
}

/** @param {string} id */
export async function removeMilestone(id) {
	if (!isLive()) {
		delete work.milestones[id];
		return true;
	}
	return removeOwned('milestones', id);
}

/** @param {string} id */
/** @param {string} id @param {{ unlink?: boolean }} [opts] */
export async function removeAsset(id, opts = {}) {
	if (wouldLeaveNoMoney({ id, deleting: true }, currentBook())) {
		status.error = LAST_MONEY_MESSAGE;
		return false;
	}
	return removeOwned('assets', id, opts);
}

/**
 * Deletes a line of the value log. When a task caused it, that task's
 * effect is open again, so it can be recorded once more.
 * @param {string} id
 * @param {string|null} [task]
 */
export async function removeValuation(id, task = null) {
	const ok = await removeOwned('valuations', id);
	if (ok && task && work.tasks[task]) {
		await attempt(() => updateRow('tasks', task, { effect_done: false }));
		work.tasks[task] = { ...work.tasks[task], effectDone: false };
	}
	return ok;
}

/**
 * Writes a done task's expected effect to its asset's value log: the new
 * value, today, the task as the reason, credited to the endeavor's
 * organization, with the contribution marked as the done-by organization
 * ("the task, done by the organization that did it, +1 token"). Then the task's effect
 * is marked recorded, so it is written once.
 * @param {string} taskId
 */
export async function recordEffect(taskId) {
	if (!isLive()) return false;
	const t = work.tasks[taskId];
	const p = t ? pendingEffect(t, currentBook(), true) : null;
	if (!t || !p) return false;
	const ok = await attempt(async () => {
		await createRow(
			'valuations',
			valuationToRow(p.asset, p.to, myId(), new Date(), {
				reason: t.name,
				task: taskId,
				doneBy: t.doneBy || '',
				creditOrg: taskOrg(t, work.endeavors) || ''
			})
		);
		await updateRow('tasks', taskId, { effect_done: true, effect_skipped: false });
		return true;
	});
	if (ok) {
		work.tasks[taskId] = { ...t, effectDone: true, effectSkipped: false };
		await refresh();
	}
	return ok !== null;
}

/**
 * Leaves a done task's effect out of the log: only this offer goes away.
 * The task keeps its expected effect, nothing is written to the asset,
 * and it can still be recorded later from the task.
 * @param {string} taskId
 */
export async function dropEffect(taskId) {
	const t = work.tasks[taskId];
	if (!t) return false;
	if (!isLive()) {
		work.tasks[taskId] = { ...t, effectSkipped: true };
		return true;
	}
	const ok = await attempt(async () => {
		await updateRow('tasks', taskId, { effect_skipped: true });
		return true;
	});
	if (ok) work.tasks[taskId] = { ...t, effectSkipped: true };
	return ok !== null;
}

/** @param {string} id */
export const removeClaim = (id) => removeOwned('claims', id);

/** @param {string} id */
export const removeLiability = (id) => removeOwned('liabilities', id);

/** @param {string} id */
export const removeCash = (id) => removeOwned('cash_entries', id);

/** @param {string} id */
export async function removeJot(id) {
	if (!isLive()) {
		const next = { ...work.jots };
		delete next[id];
		work.jots = next;
		return true;
	}
	return removeOwned('jots', id);
}

/** @param {string} id */
export const removeAssetLinkRow = (id) => removeOwned('asset_links', id);

/** @param {string} id */
export const removeOrgLinkRow = (id) => removeOwned('org_links', id);

/**
 * A proof claim on an asset: its kind, a short detail and, optionally, a
 * link to where the proof is kept (plan 7d: links only, no uploads).
 * @param {string} asset
 * @param {{ kind: string, detail?: string, verified?: boolean, link?: string }} f
 * @returns {Promise<string|null>}
 */
export async function addClaim(asset, f) {
	if (!isLive()) return null;
	const link = String(f.link ?? '').trim();
	const row = await attempt(() =>
		createRow('claims', {
			asset,
			kind: f.kind,
			detail: f.detail ?? '',
			verified: Boolean(f.verified),
			...(link ? { storage_type: 'url', locator: link } : {}),
			owner: myId()
		})
	);
	if (row) await refresh();
	return row?.id ?? null;
}

/**
 * Rows of one collection that point at `id` through `field`.
 * @param {string} collection
 * @param {string} field
 * @param {string} id
 */
export async function listFor(collection, field, id) {
	if (!isLive()) return [];
	// The field is a name written in the code, never typed by a person; the
	// value goes through pb.filter(), which quotes and escapes it.
	const fieldName = String(field);
	if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(fieldName)) throw new Error('Not a field name: ' + fieldName);
	try {
		return await pb.collection(collection).getFullList({
			filter: pb.filter(fieldName + ' = {:id}', { id: String(id) }),
			sort: '-created',
			// Two screens asking at once must not cancel each other.
			requestKey: null
		});
	} catch (/** @type {any} */ e) {
		if (e?.status === 404) return [];
		throw e;
	}
}

/** The signed-in account's cash entries, most recent first. */
export async function listCashEntries() {
	if (!isLive()) return [];
	try {
		return await pb.collection('cash_entries').getFullList({ sort: '-date,-created' });
	} catch (/** @type {any} */ e) {
		if (e?.status === 404) return [];
		throw e;
	}
}
