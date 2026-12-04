import { CHIEF_ORG, SAMPLE_BOOK } from './assets.js';
import { isMoneyCategory } from './money.js';
import { ENDEAVORS, ORGS, PEOPLE, REPORTING, SAMPLE_MILESTONES, TASKS, UNSPHERED } from './data.js';
import { SAMPLE_OVERLAPS } from './focus.js';
import {
	cashToRow,
	endeavorToRow,
	fullName,
	jotToRow,
	liabilityToRow,
	milestoneToRow,
	orgToRow,
	ownerLinkToRow,
	personToRow,
	reportToRow,
	sphereKey,
	sphereName,
	spheresFromRows,
	taskToRow,
	valuationToRow
} from './rows.js';
import { SPHERES } from './spheres.js';

/**
 * The sample records, written into a new account as its own.
 *
 * The full sample — people, organizations and their spheres, endeavors
 * and tasks, assets with values, proof and owners, liabilities and cash.
 * Since 4 Dec 2026 a brand-new account is no longer given it on first
 * load; it gets the small starter set in starter.js instead, and the
 * sample is opt-in. canSeed still decides whether an account is new
 * enough to be started. Spheres already made are reused, not doubled.
 *
 * It takes the PocketBase client as an argument and imports nothing from
 * SvelteKit, so it runs the same in the app and in a test against a
 * scratch PocketBase.
 *
 * "Load sample data" (decision 18) runs the same thing into an account
 * that already has records. It adds and never deletes or overwrites:
 *   · an organization, person or sphere with the sample's name is reused,
 *     not doubled (organization names are unique per account anyway);
 *   · the account's own organization stays its own: the sample's
 *     "Robert" becomes that organization rather than a second Chief;
 *   · a reused organization with no spheres is given the sample's, the
 *     one thing it fills in, and only where it was empty;
 *   · a link between two organizations that are already linked is not
 *     added again.
 * Everything it writes is listed in users.chief_sample, and
 * users.chief_seeded is set either way, so it happens once per account.
 */

/** Collections whose rows mean "this account already has records". */
export const OWN_RECORDS = ['organizations', 'people', 'assets', 'tasks', 'endeavors'];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * "June 2021" on a due day, as a date. Null when unreadable.
 * @param {string} text
 * @param {number} day
 */
export function monthYear(text, day = 1) {
	const m = /^([A-Za-z]+) (\d{4})$/.exec(String(text ?? '').trim());
	if (!m) return null;
	const month = MONTHS.indexOf(m[1]);
	if (month < 0) return null;
	const last = new Date(Number(m[2]), month + 1, 0).getDate();
	return new Date(Number(m[2]), month, Math.min(Math.max(day, 1), last));
}

/** @param {Date} now @param {number} days */
const daysBefore = (now, days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);

/**
 * True when the account may be given the sample: nothing of its own yet,
 * and never given it before.
 * @param {any} pb a PocketBase client, signed in
 */
export async function canSeed(pb) {
	// An account that ever had the sample, even one removed since, is not
	// given it again on its own: only Load sample data brings it back.
	if (pb.authStore.record?.chief_seeded || pb.authStore.record?.chief_sample) return false;
	for (const c of OWN_RECORDS) {
		const page = await pb.collection(c).getList(1, 1, { fields: 'id' });
		if (page.totalItems > 0) return false;
	}
	return true;
}

/**
 * True when a previous seed started and did not finish. Settings can
 * offer to finish or retry; a second pass reuses what already landed.
 * @param {any} pb
 */
export const sampleIncomplete = (pb) =>
	Boolean(pb.authStore.record?.id) && pb.authStore.record?.chief_sample?.complete === false;

/**
 * True when the sample may be loaded, or finished after a failed first
 * pass. An account whose sample completed is not offered it again until
 * the sample is removed.
 * @param {any} pb a PocketBase client, signed in (refresh the record first)
 */
export const canLoadSample = (pb) =>
	Boolean(pb.authStore.record?.id) &&
	(!pb.authStore.record?.chief_seeded || sampleIncomplete(pb));

/** @param {unknown} s */
const same = (s) => String(s ?? '').trim().toLowerCase();

/**
 * Writes the sample into the signed-in account, beside anything already
 * there. The caller checks canSeed or canLoadSample.
 * @param {any} pb a PocketBase client, signed in
 * @param {Date} [now]
 * @returns {Promise<Record<string, number>>} rows written, by collection
 */
export async function seedAccount(pb, now = new Date()) {
	const owner = pb.authStore.record?.id;
	if (!owner) throw new Error('Not signed in.');
	/** @type {Record<string, number>} */
	const count = {};
	/** @type {Record<string, string[]>} */
	const created = {};
	/** @type {{ id: string, spheres: string[] }[]} organizations given spheres they did not have */
	const filled = [];
	/** @type {Record<string, string[]>} rows kept from an earlier sample, used again instead of doubled */
	const reused = {};
	/** @type {Record<string, string[]>} every row kept by earlier removals, carried to the next one */
	let carried = {};
	/** @param {string} c @param {Record<string, any>} row */
	const put = async (c, row) => {
		const r = await pb.collection(c).create(row);
		count[c] = (count[c] ?? 0) + 1;
		(created[c] ??= []).push(r.id);
		return r;
	};
	const book = SAMPLE_BOOK;
	let complete = false;
	try {
		await write();
		complete = true;
	} finally {
		// Once per account, whether or not every row went in, so a second
		// try never doubles what the first one wrote. `done` is the server's
		// time once everything is written: a sample row updated after it has
		// been changed by the Chief (removeSample keeps those).
		const sample = { at: now.toISOString(), complete, created, filled, reused, kept: carried };
		const u = await pb.collection('users').update(owner, { chief_seeded: true, chief_sample: sample });
		await pb.collection('users').update(owner, { chief_sample: { ...sample, done: u.updated } });
		await raiseSampleHundredUnits(pb, owner);
	}
	return count;

	async function write() {
		/* Rows kept when an earlier sample was removed (decision 21). Each
		   is the Chief's now; loading again uses it rather than writing a
		   second one with the same name beside it. */
		const before = (await pb.collection('users').getOne(owner)).chief_sample;
		/** @type {Record<string, string[]>} */
		const keptIds = before?.kept && typeof before.kept === 'object' ? before.kept : {};
		carried = keptIds;
		/** @type {Record<string, Record<string, any>[]>} */
		const kept = {};
		for (const [c, list] of Object.entries(keptIds)) {
			if (!Array.isArray(list) || !list.length) continue;
			const want = new Set(list);
			kept[c] = (await pb.collection(c).getFullList().catch(() => [])).filter((/** @type {any} */ r) => want.has(r.id));
		}
		/**
		 * The kept row this sample row would double, taken so it is used once.
		 * @param {string} c @param {(r: Record<string, any>) => boolean} test
		 * @returns {Record<string, any>|null}
		 */
		const keptMatch = (c, test) => {
			const list = kept[c] ?? [];
			const i = list.findIndex(test);
			if (i < 0) return null;
			const [r] = list.splice(i, 1);
			(reused[c] ??= []).push(r.id);
			return r;
		};

		/* Spheres: the usual seven, and every one a sample person or organization is in. */
		/** @type {Record<string, any>[]} */
		const existing = await pb.collection('spheres').getFullList();
		const have = new Set(existing.map((r) => sphereKey(r.name)));
		const wanted = [
			...Object.keys(SPHERES).filter((k) => k !== 'all'),
			...Object.values(PEOPLE).flatMap((p) => p.spheres),
			...Object.values(ORGS).flatMap((o) => o.spheres)
		];
		let sort = existing.length;
		for (const key of [...new Set(wanted.map(sphereKey))]) {
			if (!key || key === 'all' || have.has(key)) continue;
			existing.push(await put('spheres', { name: sphereName(key), sort: (sort += 1), owner }));
			have.add(key);
		}
		const { idOf } = spheresFromRows(existing);

		for (const o of SAMPLE_OVERLAPS) {
			const a = idOf(o.a);
			const b = idOf(o.b);
			if (!a || !b) continue;
			try {
				await put('sphere_overlaps', { sphere_a: a, sphere_b: b, overlap: String(o.overlap), owner });
			} catch {
				// The pair is already set.
			}
		}

		/* People: one with the same name is reused. */
		/** @type {Record<string, any>[]} */
		const havePeople = await pb.collection('people').getFullList();
		/** @type {Record<string, string>} */
		const person = {};
		for (const [key, p] of Object.entries(PEOPLE)) {
			const hit = havePeople.find((r) => same(fullName(r)) === same(p.name));
			if (hit) {
				person[key] = hit.id;
				continue;
			}
			const [first, ...rest] = String(p.name).split(' ');
			const r = await put(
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
						spheres: p.spheres,
						cadence: p.cadence
					},
					owner,
					idOf
				)
			);
			person[key] = r.id;
		}

		/* Organizations, the Chief's own marked (decision 3), exactly one. */
		/** @type {Record<string, any>[]} */
		const haveOrgs = await pb.collection('organizations').getFullList();
		const ownChief = haveOrgs.find((r) => r.is_chief);
		/** @type {Record<string, string>} */
		const org = {};
		for (const [key, o] of Object.entries(ORGS)) {
			// The account's own organization stands in for the sample's.
			const hit = key === CHIEF_ORG && ownChief ? ownChief : haveOrgs.find((r) => same(r.name) === same(o.name));
			if (hit) {
				org[key] = hit.id;
				const wanted = /** @type {string[]} */ (o.spheres.map((k) => idOf(k)).filter(Boolean));
				if (!(hit.spheres ?? []).length && wanted.length) {
					await pb.collection('organizations').update(hit.id, { spheres: wanted });
					filled.push({ id: hit.id, spheres: wanted });
				}
				if (key === CHIEF_ORG && !ownChief) await pb.collection('organizations').update(hit.id, { is_chief: true });
				continue;
			}
			const self = o.members.find((m) => m.role === 'self')?.who;
			const r = await put(
				'organizations',
				orgToRow(
					{
						name: o.name,
						code: o.code,
						blurb: o.blurb,
						spheres: o.spheres,
						is_chief: key === CHIEF_ORG && !ownChief,
						person: self && person[self] ? person[self] : undefined
					},
					owner,
					idOf
				)
			);
			org[key] = r.id;
		}

		/* Links between organizations: control and shares, none twice. */
		/** @type {Record<string, any>[]} */
		const haveLinks = await pb.collection('org_links').getFullList();
		const linked = new Set(haveLinks.map((r) => `${r.from_org}>${r.to_org}`));
		/** @param {string} a @param {string} b */
		const fresh = (a, b) => {
			if (a === b || linked.has(`${a}>${b}`)) return false;
			linked.add(`${a}>${b}`);
			return true;
		};
		for (const [key, o] of Object.entries(ORGS)) {
			if (!o.controlledBy || !org[o.controlledBy] || !org[key]) continue;
			if (!fresh(org[o.controlledBy], org[key])) continue;
			const d = book.orgLinks[`${o.controlledBy}>${key}`] ?? {};
			const role = d.role ?? 'Control';
			await put('org_links', {
				from_org: org[o.controlledBy],
				to_org: org[key],
				role,
				units: role === 'Owner' ? (d.units ?? 0) : 0,
				owner
			});
		}
		for (const l of book.orgShares) {
			if (!org[l.owner] || !org[l.owned]) continue;
			if (!fresh(org[l.owner], org[l.owned])) continue;
			await put('org_links', {
				from_org: org[l.owner],
				to_org: org[l.owned],
				role: l.role,
				units: l.role === 'Owner' ? (l.units ?? 0) : 0,
				owner
			});
		}

		/* Assets: made first, then put inside their parents. */
		/** @type {Record<string, any>[]} */
		const haveAssets = await pb.collection('assets').getFullList();
		/** @type {Record<string, string>} */
		const asset = {};
		/** @type {Set<string>} kept assets used again: they keep their own values, claims and parent */
		const again = new Set();
		/** @param {{ name: string, category?: string }} a */
		const assetNames = (a) => {
			const n = same(a.name);
			const also = n === same('Ethereum Wallet') ? [same('Etherium Wallet')] : [];
			return new Set([n, ...also]);
		};
		/** @param {string|null|undefined} c */
		const assetCat = (c) => (isMoneyCategory(c) ? 'money' : String(c ?? ''));
		for (const [key, a] of Object.entries(book.assets)) {
			const hit =
				haveAssets.find(
					(r) => assetNames(a).has(same(r.name)) && assetCat(r.category) === assetCat(a.category)
				) ||
				keptMatch(
					'assets',
					(r) => assetNames(a).has(same(r.name)) && assetCat(r.category) === assetCat(a.category)
				);
			if (hit) {
				asset[key] = hit.id;
				again.add(hit.id);
				/** @type {Record<string, any>} */
				const patch = {};
				if (isMoneyCategory(a.category) && hit.category !== 'money') patch.category = 'money';
				if (a.moneyKind && hit.money_kind !== a.moneyKind) patch.money_kind = a.moneyKind;
				if (a.reviewCadence && hit.review_cadence !== a.reviewCadence) patch.review_cadence = a.reviewCadence;
				if ((a.storage ?? '') !== (hit.storage ?? '') && (a.storage || (hit.blurb ?? '').includes('Nobody has been written down as its owner')))
					patch.storage = a.storage ?? '';
				if ((hit.blurb ?? '').includes('Nobody has been written down as its owner')) patch.blurb = a.blurb ?? '';
				if (Object.keys(patch).length) await pb.collection('assets').update(hit.id, patch);
				continue;
			}
			const r = await put('assets', {
				name: a.name,
				category: a.category,
				blurb: a.blurb,
				value_mode: a.valueMode === 'parts' ? 'parts' : 'whole',
				quantity: a.quantity,
				rights: a.rights,
				period: a.period,
				tangibility: a.tangibility,
				liquidity: a.liquidity,
				inventory: a.inventory === 'Inventory',
				storage: a.storage,
				movement: a.movement ?? '',
				notes: a.notes,
				let_go: Boolean(a.letGo) || a.stage === 'done',
				stage: a.stage || (a.letGo ? 'done' : 'now'),
				stage_set: typeof a.stageSetDaysAgo === 'number' ? daysBefore(now, a.stageSetDaysAgo) : '',
				money_kind: a.moneyKind || '',
				review_cadence: a.reviewCadence || '',
				owner
			});
			asset[key] = r.id;
			if (a.value !== null) {
				await put('valuations', valuationToRow(r.id, a.value, owner, daysBefore(now, a.valuedDaysAgo ?? 0)));
			}
			for (const c of a.claims) {
				await put('claims', { asset: r.id, kind: c.kind, detail: c.detail.slice(0, 240), verified: c.verified, owner });
			}
		}
		for (const [key, a] of Object.entries(book.assets)) {
			if (a.parent && asset[a.parent] && !again.has(asset[key]))
				await pb.collection('assets').update(asset[key], { parent: asset[a.parent] });
		}
		// A kept asset kept its holder links; none is added twice.
		const held = new Set(
			again.size
				? (await pb.collection('asset_links').getFullList()).map((/** @type {any} */ r) => `${r.from_org}>${r.to_asset}>${r.role}`)
				: []
		);
		for (const l of book.assetLinks) {
			if (l.owner.cls !== 'organization' || !org[l.owner.id] || !asset[l.owned]) continue;
			if (held.has(`${org[l.owner.id]}>${asset[l.owned]}>${l.role}`)) continue;
			if (l.role === 'Owner') {
				await put('asset_links', ownerLinkToRow(org[l.owner.id], asset[l.owned], l.units ?? 0, owner));
			} else {
				await put('asset_links', { from_org: org[l.owner.id], to_asset: asset[l.owned], role: l.role, units: 0, owner });
			}
		}

		/* Liabilities and cash. */
		/** @type {Record<string, string>} */
		const liability = {};
		for (const [key, l] of Object.entries(book.liabilities)) {
			if (!org[l.borrower]) continue;
			const hit = keptMatch('liabilities', (r) => same(r.name) === same(l.name) && r.borrower === org[l.borrower]);
			if (hit) {
				liability[key] = hit.id;
				continue;
			}
			const r = await put(
				'liabilities',
				liabilityToRow(
					{
						...l,
						borrower: org[l.borrower],
						lender: l.lender ? org[l.lender] : null,
						asset: l.asset ? asset[l.asset] : null,
						started: monthYear(l.started, l.dueDay)
					},
					owner
				)
			);
			liability[key] = r.id;
		}
		/** @param {string} o @param {string} label */
		const keptCash = (o, label) => keptMatch('cash_entries', (r) => r.org === o && same(r.label) === same(label));
		for (const c of book.recurring) {
			if (!org[c.org] || keptCash(org[c.org], c.label)) continue;
			const from = c.from ?? new Date(now.getFullYear(), now.getMonth() - 2, c.day);
			await put(
				'cash_entries',
				cashToRow(
					{
						org: org[c.org],
						label: c.label,
						type: c.inward ? 'Cash In' : 'Actual Expense',
						category: c.category,
						amount: c.amount,
						date: from,
						frequency: c.frequency ?? 'Monthly',
						asset: c.asset ? asset[c.asset] : '',
						liability: c.liability ? liability[c.liability] : '',
						fromAccount: c.fromAccount ? asset[c.fromAccount] : '',
						toAccount: c.toAccount ? asset[c.toAccount] : '',
						paymentKind: c.paymentKind || '',
						payeeOrg: c.payeeOrg ? org[c.payeeOrg] : '',
						coveredAsset: c.coveredAsset ? asset[c.coveredAsset] : ''
					},
					owner
				)
			);
		}
		for (const c of book.oneOff) {
			if (!org[c.org] || keptCash(org[c.org], c.label)) continue;
			await put(
				'cash_entries',
				cashToRow(
					{
						org: org[c.org],
						label: c.label,
						type: c.type,
						category: c.category,
						amount: c.amount,
						date: daysBefore(now, c.age),
						asset: c.asset ? asset[c.asset] : '',
						liability: c.liability ? liability[c.liability] : '',
						fromAccount: c.fromAccount ? asset[c.fromAccount] : '',
						toAccount: c.toAccount ? asset[c.toAccount] : '',
						paymentKind: c.paymentKind || '',
						payeeOrg: c.payeeOrg ? org[c.payeeOrg] : '',
						coveredAsset: c.coveredAsset ? asset[c.coveredAsset] : ''
					},
					owner
				)
			);
		}

		/* Endeavors, then tasks in their organizations (decision 16). */
		/** @type {Record<string, any>[]} */
		const haveEndeavors = await pb.collection('endeavors').getFullList();
		/** @type {Record<string, any>[]} */
		const haveMilestones = await pb.collection('milestones').getFullList();
		/** @type {Record<string, any>[]} */
		const haveTasks = await pb.collection('tasks').getFullList();
		/** @type {Record<string, string>} */
		const endeavor = {};
		for (const [key, e] of Object.entries(ENDEAVORS)) {
			if (!org[e.org]) continue;
			// An endeavor belongs to its organization, which carries the
			// spheres; none is bound to a sphere any more (wave 16).
			const again =
				haveEndeavors.find((r) => same(r.name) === same(e.name) && r.organization === org[e.org]) ||
				keptMatch('endeavors', (r) => same(r.name) === same(e.name) && r.organization === org[e.org]);
			if (again) {
				endeavor[key] = again.id;
				continue;
			}
			const r = await put(
				'endeavors',
				endeavorToRow(
					{
						name: e.name,
						org: org[e.org],
						outcome: e.outcome.replace(/^Outcome: /, ''),
						state: e.state
					},
					owner
				)
			);
			haveEndeavors.push(r);
			endeavor[key] = r.id;
		}
		let sortAt = 0;
		for (const m of SAMPLE_MILESTONES) {
			if (!endeavor[m.endeavor]) continue;
			sortAt += 1;
			if (
				haveMilestones.find(
					(r) => r.endeavor === endeavor[m.endeavor] && same(r.title) === same(m.title)
				) ||
				keptMatch('milestones', (r) => r.endeavor === endeavor[m.endeavor] && same(r.title) === same(m.title))
			)
				continue;
			await put(
				'milestones',
				milestoneToRow(
					{ endeavor: endeavor[m.endeavor], title: m.title, done: m.done, sort: sortAt },
					owner
				)
			);
		}
		for (const t of Object.values(TASKS)) {
			const e = t.endeavor && endeavor[t.endeavor] ? t.endeavor : '';
			const eId = e ? endeavor[e] : '';
			const eRow = eId ? haveEndeavors.find((r) => r.id === eId) : null;
			// A reused endeavor may already live on another org.
			// The create rule requires the task's organization to match it.
			const orgId = (eRow && eRow.organization) || (t.org && org[t.org]) || '';
			if (!orgId) continue;
			if (
				haveTasks.find((r) => same(r.name) === same(t.name) && r.organization === orgId) ||
				keptMatch('tasks', (r) => same(r.name) === same(t.name) && r.organization === orgId)
			)
				continue;
			const tied = t.asset && asset[t.asset] ? asset[t.asset] : '';
			await put('tasks', {
				...taskToRow({
					...t,
					person: t.person && person[t.person] ? person[t.person] : null,
					org: orgId,
					endeavor: eId,
					asset: tied || null
				}),
				owner
			});
		}

		/* Jots waiting for Sphere it, and who reports to whom. */
		for (const j of Object.values(UNSPHERED).reverse()) {
			if (keptMatch('jots', (r) => same(r.text) === same(j.text))) continue;
			await put('jots', { ...jotToRow({ text: j.text, stage: 'thrown' }), owner });
		}
		for (const r of Object.values(REPORTING)) {
			if (!r.who || !person[r.who]) continue;
			const to = r.to && person[r.to] ? person[r.to] : null;
			const who = person[r.who];
			if (keptMatch('reporting', (x) => x.who === who && String(x.reports_to ?? '') === String(to ?? ''))) continue;
			await put('reporting', {
				...reportToRow({ who: person[r.who], to, toText: to ? '' : r.toName, as: r.as, org: org.azbolt ?? null }),
				owner
			});
		}
	}
}

/* ── Remove sample data (decision 21) ───────────────────────────────── */

/**
 * The relations each collection holds, so a sample row that something
 * else still points at can be told apart and kept.
 * @type {Record<string, string[]>}
 */
export const RELATIONS = {
	spheres: [],
	sphere_overlaps: ['sphere_a', 'sphere_b'],
	people: ['spheres'],
	organizations: ['person', 'spheres'],
	org_links: ['from_org', 'to_org'],
	endeavors: ['organization'],
	milestones: ['endeavor'],
	tasks: ['who', 'organization', 'endeavor'],
	jots: ['organization', 'people', 'assets'],
	reporting: ['who', 'reports_to', 'organization', 'from_org', 'to_org'],
	assets: ['parent'],
	valuations: ['asset'],
	claims: ['asset'],
	asset_links: ['from_org', 'to_asset'],
	liabilities: ['borrower', 'lender', 'asset'],
	cash_entries: ['org', 'liability', 'asset', 'from_account', 'to_account', 'payee_org', 'covered_asset'],
	// The user's own rules keep what they send jots to (decision 28). Kept
	// suggestion decisions are left out on purpose: one declined about a
	// sample jot must not keep a sample record, and they go with their jot.
	jot_rules: ['organization', 'people', 'assets']
};

/**
 * Rows that are part of another: a kept asset keeps its values, claims and
 * holder links, and a kept endeavor its milestones, so what stays is whole.
 * @type {Record<string, string>}
 */
export const BELONGS = { valuations: 'asset', claims: 'asset', asset_links: 'to_asset', milestones: 'endeavor' };

/** Children first, so nothing is removed while a sample row still needs it. */
export const REMOVE_ORDER = [
	'reporting',
	'milestones',
	'jots',
	'cash_entries',
	'liabilities',
	'asset_links',
	'claims',
	'valuations',
	'tasks',
	'endeavors',
	'assets',
	'org_links',
	'sphere_overlaps',
	'organizations',
	'people',
	'spheres'
];

/** @param {unknown} v @returns {string[]} */
const ids = (v) =>
	Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x) : typeof v === 'string' && v ? [v] : [];

/** @param {unknown} s a PocketBase date-time */
const ms = (s) => Date.parse(String(s ?? '').replace(' ', 'T'));

/**
 * Which sample rows go and which stay. Pure, so it can be tested.
 *
 * A row the loader wrote goes, unless the Chief has changed it since
 * (updated after the load finished) or something that stays — the
 * Chief's own records, or a kept sample row — still points at it. Those
 * are kept and counted, never deleted out from under the Chief.
 *
 * @param {Record<string, Record<string, any>[]>} rows every row of the account, by collection
 * @param {{ created?: Record<string, string[]>, done?: string }} sample users.chief_sample
 * @returns {{ remove: Record<string, string[]>, edited: string[], inUse: string[] }}
 */
export function planRemoval(rows, sample) {
	/** @type {Map<string, string>} id → collection */
	const mine = new Map();
	for (const [c, list] of Object.entries(sample.created ?? {})) for (const id of list) mine.set(id, c);
	// Changed since the load finished. An older marker without `done`
	// falls back to "updated more than two minutes after it was made".
	/** @type {Set<string>} */
	const edited = new Set();
	for (const [c, list] of Object.entries(rows)) {
		for (const r of list) {
			if (mine.get(r.id) !== c) continue;
			const changed = sample.done
				? String(r.updated ?? '') > sample.done
				: ms(r.updated) - ms(r.created) > 120000;
			if (changed) edited.add(r.id);
		}
	}
	/** @type {Set<string>} */
	const used = new Set();
	/** @param {string} id */
	const stays = (id) => !mine.has(id) || edited.has(id) || used.has(id);
	// What stays keeps what it points at, and that in turn keeps what it
	// points at, until nothing more is kept.
	for (let more = true; more; ) {
		more = false;
		for (const [c, list] of Object.entries(rows)) {
			for (const r of list) {
				const whole = BELONGS[c];
				if (!stays(r.id) && whole && mine.has(String(r[whole] ?? '')) && stays(String(r[whole]))) {
					used.add(r.id);
					more = true;
				}
				if (!stays(r.id)) continue;
				for (const f of RELATIONS[c] ?? []) {
					for (const t of ids(r[f])) {
						if (mine.has(t) && !edited.has(t) && !used.has(t)) {
							used.add(t);
							more = true;
						}
					}
				}
			}
		}
	}
	/** @type {Record<string, string[]>} */
	const remove = {};
	for (const [c, list] of Object.entries(rows)) {
		for (const r of list) if (mine.get(r.id) === c && !stays(r.id)) (remove[c] ??= []).push(r.id);
	}
	// A sample asset inside another goes before its parent.
	if (remove.assets) {
		const parent = new Map((rows.assets ?? []).map((r) => [r.id, String(r.parent ?? '')]));
		/** @param {string} id @returns {number} */
		const depth = (id, n = 0) => {
			const p = parent.get(id);
			return p && n < 50 ? depth(p, n + 1) : n;
		};
		remove.assets.sort((a, b) => depth(b) - depth(a));
	}
	return { remove, edited: [...edited], inUse: [...used].filter((id) => !edited.has(id)) };
}

/**
 * Takes the sample back out of the signed-in account (decision 21): first
 * the spheres it filled in on the Chief's own organizations (only where
 * they are still exactly what it set), then every row it wrote that
 * planRemoval lets go. Afterwards Load sample data can run again.
 * @param {any} pb a PocketBase client, signed in
 * @returns {Promise<{ removed: number, edited: number, inUse: number, unfilled: number, failed: number }>}
 */
export async function removeSample(pb) {
	const owner = pb.authStore.record?.id;
	if (!owner) throw new Error('Not signed in.');
	const user = await pb.collection('users').getOne(owner);
	const sample = user.chief_sample;
	if (!sample?.created) throw new Error('There is no sample to remove in this account.');

	let unfilled = 0;
	for (const f of sample.filled ?? []) {
		// An older marker listed only ids: what was set is unknown, so it stays.
		if (typeof f === 'string') continue;
		try {
			const org = await pb.collection('organizations').getOne(f.id);
			if ([...(org.spheres ?? [])].sort().join(',') === [...f.spheres].sort().join(',')) {
				await pb.collection('organizations').update(f.id, { spheres: [] });
				unfilled += 1;
			}
		} catch {
			// Gone already: nothing to put back.
		}
	}

	/** @type {Record<string, Record<string, any>[]>} */
	const rows = {};
	for (const c of Object.keys(RELATIONS)) {
		rows[c] = await pb
			.collection(c)
			.getFullList()
			.catch((/** @type {any} */ e) => {
				if (e?.status === 404) return [];
				throw e;
			});
	}
	const plan = planRemoval(rows, sample);
	let removed = 0;
	/** @type {string[]} */
	const failed = [];
	for (const c of REMOVE_ORDER) {
		for (const id of plan.remove[c] ?? []) {
			try {
				await pb.collection(c).delete(id);
				removed += 1;
			} catch (/** @type {any} */ e) {
				// Already gone with its parent (a cascade) is fine; anything
				// else is kept and counted.
				if (e?.status !== 404) failed.push(id);
			}
		}
	}
	// What stays is remembered by collection, with what earlier removals
	// kept, so loading the sample again uses those rows instead of
	// writing a second one with the same name (decision 21).
	/** @type {Record<string, Set<string>>} */
	const keep = {};
	/** @param {string} c @param {string} id */
	const note = (c, id) => (keep[c] ??= new Set()).add(id);
	for (const src of [sample.kept, sample.reused])
		if (src && typeof src === 'object') for (const [c, list] of Object.entries(src)) for (const id of list ?? []) note(c, id);
	/** @type {Map<string, string>} */
	const where = new Map();
	for (const [c, list] of Object.entries(sample.created ?? {})) for (const id of /** @type {string[]} */ (list)) where.set(id, c);
	for (const id of [...plan.edited, ...plan.inUse, ...failed]) {
		const c = where.get(id);
		if (c) note(c, id);
	}
	await pb.collection('users').update(owner, {
		chief_seeded: false,
		chief_sample: {
			removed: new Date().toISOString(),
			kept: Object.fromEntries(Object.entries(keep).map(([c, ids]) => [c, [...ids]]))
		}
	});
	return { removed, edited: plan.edited.length, inUse: plan.inUse.length, unfilled, failed: failed.length };
}

/**
 * True when this account holds a loaded sample that can be removed.
 * @param {any} pb a PocketBase client, signed in (refresh the record first)
 */
export const canRemoveSample = (pb) => Boolean(pb.authStore.record?.chief_sample?.created);

/**
 * The one answer both sample screens read, so they cannot disagree:
 * 'unknown' (no signed-in record), 'none' (never loaded, or removed),
 * 'partial' (a load started and did not finish) or 'loaded'. Load is
 * offered for none and partial; remove for partial and loaded.
 * @param {{ id?: string, chief_seeded?: boolean, chief_sample?: { complete?: boolean, created?: unknown, [k: string]: unknown } }|null|undefined} record users record, freshly refreshed
 * @returns {'unknown'|'none'|'partial'|'loaded'}
 */
export const sampleStateOf = (record) => {
	if (!record?.id) return 'unknown';
	if (record.chief_sample?.complete === false) return 'partial';
	if (record.chief_seeded || record.chief_sample?.created) return 'loaded';
	return 'none';
};

/**
 * Sample links that still store 100 units were written when a share was
 * mistaken for 100 of 100, not 100% of 10,000. Raise only rows listed
 * in users.chief_sample. Other live links with 100 units are left as 1%.
 * @param {any} pb a PocketBase client, signed in
 * @param {string} owner
 */
export async function raiseSampleHundredUnits(pb, owner) {
	const user = await pb.collection('users').getOne(owner);
	const sample = user.chief_sample ?? {};
	/** @type {Set<string>} */
	const ids = new Set();
	for (const bag of [sample.created, sample.reused, sample.kept]) {
		if (!bag || typeof bag !== 'object') continue;
		for (const col of ['asset_links', 'org_links']) {
			for (const id of bag[col] ?? []) if (id) ids.add(id);
		}
	}
	if (!ids.size) return 0;
	let raised = 0;
	for (const col of ['asset_links', 'org_links']) {
		/** @type {Record<string, any>[]} */
		let rows = [];
		try {
			rows = await pb.collection(col).getFullList();
		} catch {
			continue;
		}
		for (const r of rows) {
			if (r.units === 100 && ids.has(r.id)) {
				await pb.collection(col).update(r.id, { units: 10000 });
				raised += 1;
			}
		}
	}
	return raised;
}
