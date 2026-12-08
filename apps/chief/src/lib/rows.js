import { codeOf, kindOf } from './orgtypes.js';
import { ASSET_CATEGORIES, money, valueWithUnit } from './assets.js';
import { endeavorStateOf } from './tasks.js';

/**
 * Chief's records ↔ PocketBase rows (wave 1 schema,
 * infra/pocketbase/pb_migrations). Pure, so the shapes can be tested
 * without a backend; pb.js does the calls.
 *
 * What is not sent, on purpose:
 *   · an organization's swatch or hue. How it looks follows from its
 *     spheres and its type; storing a colour would let the two disagree.
 *   · a person's organization. People never own anything (decision 3):
 *     the person's own individual organization points at the person
 *     (`organizations.person`), not the other way round.
 *   · units on anything but an Owner link (decision 5).
 */

/** @param {Record<string, any>} p */
export const fullName = (p) => [p.first_name, p.last_name].filter(Boolean).join(' ');

/** Spheres are a JSON list of sphere keys; anything else reads as none. */
/** @param {unknown} v */
const keys = (v) => (Array.isArray(v) ? v.filter((k) => typeof k === 'string' && k) : []);

/**
 * @param {Record<string, any>} r a `people` row
 * @param {(id: string) => string|null} [keyOf] sphere id → key (spheresFromRows)
 * @returns {{ id: string, first: string, first_name: string, last_name: string, name: string, meta: string, spheres: string[], cadence: string, role: string, relationship: string, email: string, phone: string, notes: string, stage: string, friendship: number|null, strength?: string, last?: string, next?: string, endeavors?: string }}
 */
export function personFromRow(r, keyOf = () => null) {
	const first = r.first_name ?? r.first ?? '';
	const last = r.last_name ?? '';
	return {
		id: r.id,
		first: first || String(r.name ?? '').split(' ')[0] || '',
		first_name: first,
		last_name: last,
		name: fullName(r) || r.name || '',
		meta: [r.role, r.relationship].filter(Boolean).join(' · '),
		spheres: /** @type {string[]} */ (keys(r.spheres).map(keyOf).filter(Boolean)),
		cadence: r.cadence ?? '',
		role: r.role ?? '',
		relationship: r.relationship ?? '',
		email: r.email ?? '',
		phone: r.phone ?? '',
		notes: r.notes ?? '',
		// Wave 19. Empty reads as now (stages.js).
		stage: r.stage || 'now',
		// Wave 21: 1–10, null until set.
		friendship: levelOf(r.friendship_level)
	};
}

/**
 * A 1–10 level as stored (wave 21), or null when not set. PocketBase
 * stores an empty number as 0.
 * @param {unknown} v
 * @returns {number|null}
 */
export function levelOf(v) {
	const n = Math.round(Number(v));
	return n >= 1 && n <= 10 ? n : null;
}

/**
 * @param {{ first_name: string, last_name?: string, role?: string,
 *           relationship?: string, email?: string, phone?: string,
 *           notes?: string, spheres?: string[], cadence?: string }} f
 *   `spheres` are sphere keys; `idOf` turns them into record ids
 * @param {string} owner
 * @param {(key: string) => string|null} [idOf]
 */
export function personToRow(f, owner, idOf = () => null) {
	return {
		first_name: f.first_name,
		last_name: f.last_name ?? '',
		role: f.role ?? '',
		relationship: f.relationship ?? '',
		// '—' is how the fixtures draw "no email"; it is not an address.
		email: f.email && f.email !== '—' ? f.email : '',
		phone: f.phone ?? '',
		notes: f.notes ?? '',
		spheres: /** @type {string[]} */ (keys(f.spheres).map(idOf).filter(Boolean)),
		cadence: f.cadence ?? '',
		owner
	};
}

/**
 * @param {Record<string, any>} r an `organizations` row
 * @returns {{ id: string, name: string, meta: string, kind: string, isChief: boolean }}
 *   `kind` is the Build code ('B', 'C', …), which is what the screens use.
 */
export function orgFromRow(r) {
	return {
		id: r.id,
		name: r.name,
		meta: r.blurb ?? '',
		kind: codeOf(r),
		isChief: Boolean(r.is_chief)
	};
}

/**
 * @param {{ name: string, code: string, blurb?: string, is_chief?: boolean, person?: string,
 *           spheres?: string[], outside?: boolean }} f `spheres` are keys; `idOf` makes them record ids
 * @param {string} owner
 * @param {(key: string) => string|null} [idOf]
 */
export function orgToRow(f, owner, idOf = () => null) {
	/** @type {Record<string, any>} */
	const row = {
		name: f.name,
		kind: kindOf(f.code),
		code: f.code,
		blurb: f.blurb ?? '',
		owner
	};
	if (f.is_chief) row.is_chief = true;
	if (f.person) row.person = f.person;
	// Wave 20: a people-less organization from outside (a lender, a payee).
	if (f.outside) row.outside = true;
	if (f.spheres?.length) row.spheres = keys(f.spheres).map(idOf).filter(Boolean);
	return row;
}

/**
 * A stored role as the app reads it: Manager is Control (wave 14), so a
 * row not yet migrated reads the same.
 * @param {string} role
 * @returns {import('./assets.js').OwnerType}
 */
const roleOf = (role) => /** @type {any} */ (role === 'Manager' ? 'Control' : role);

/**
 * @param {Record<string, any>} r an `org_links` row
 * @returns {{ id: string, from: string, to: string, role: string, units: number|null }}
 *   `units` only for an Owner, and null when an Owner has none recorded.
 *   PocketBase stores an empty number as 0, so 0 reads as "not recorded"
 *   (shown as unknown, never as a 0% share). A Manager's stored number,
 *   if a stray one got in, is not a share.
 */
export function linkFromRow(r) {
	const owner = r.role === 'Owner';
	const n = Number(r.units);
	return {
		id: r.id,
		from: r.from_org,
		to: r.to_org,
		role: r.role,
		units: owner && Number.isInteger(n) && n > 0 ? n : null
	};
}

/* ── Spheres (wave 2: records everywhere) ───────────────────────────── */

/**
 * One way to say "in a sphere" everywhere: a relation to a `spheres`
 * record. The screens speak in keys, and a key is the record's name in
 * lower case ("Australian Rugby" → "australian rugby"), so the seven
 * known spheres keep their colours and an invented one gets a stable one.
 * @param {string} name
 */
export const sphereKey = (name) => String(name ?? '').trim().toLowerCase();

/** "australian rugby" → "Australian Rugby" */
/** @param {string} key */
export const sphereName = (key) => sphereKey(key).replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * A sphere's name as stored and shown: capitals, spaces tidied
 * ("sba" → "SBA", " australian  rugby " → "AUSTRALIAN RUGBY"). Every
 * sphere is saved this way (4 Dec 2026 decision), and older rows saved
 * title-cased are shown this way too, so "Sba" reads "SBA".
 * @param {string} name
 */
export const sphereLabel = (name) => String(name ?? '').trim().replace(/\s+/g, ' ').toUpperCase();

/**
 * @param {Record<string, any>[]} rows `spheres` rows
 */
export function spheresFromRows(rows) {
	const list = rows
		.filter((r) => !r.archived)
		.sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0) || String(a.name).localeCompare(String(b.name)))
		.map((r) => ({ id: r.id, key: sphereKey(r.name), name: r.name, parent: r.parent || '' }));
	/** @type {Map<string, string>} */
	const byId = new Map(list.map((s) => [s.id, s.key]));
	/** @type {Map<string, string>} */
	const byKey = new Map(list.map((s) => [s.key, s.id]));
	/** Sub-spheres (wave 11): child key → parent key. */
	/** @type {Record<string, string>} */
	const parents = {};
	for (const s of list) {
		const p = s.parent ? byId.get(s.parent) : undefined;
		if (p && p !== s.key) parents[s.key] = p;
	}
	return {
		list,
		parents,
		/** @param {string} id */
		keyOf: (id) => byId.get(id) ?? null,
		/** @param {string} key */
		idOf: (key) => byKey.get(sphereKey(key)) ?? null
	};
}

/**
 * @param {Record<string, any>[]} rows `sphere_overlaps` rows
 * @param {(id: string) => string|null} keyOf
 * @returns {(import('./focus.js').Overlap & { id: string })[]}
 */
export function overlapsFromRows(rows, keyOf) {
	const out = [];
	for (const r of rows) {
		const a = keyOf(r.sphere_a);
		const b = keyOf(r.sphere_b);
		const level = Number(r.overlap);
		if (!a || !b || (level !== 50 && level !== 25)) continue;
		out.push({ id: r.id, a, b, overlap: /** @type {50|25} */ (level) });
	}
	return out;
}

/* ── Dates and cents ────────────────────────────────────────────────── */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * A PocketBase date ("2026-01-31 00:00:00.000Z") as that calendar day,
 * local. The time part is ignored on purpose: these are days, and reading
 * them as UTC instants would move a 1st to the 31st west of Greenwich.
 * @param {string|null|undefined} s
 * @returns {Date|null}
 */
export function pbDay(s) {
	const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? ''));
	return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}

/**
 * A calendar day as PocketBase stores it.
 * @param {Date} d
 */
export const toPbDay = (d) =>
	`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} 00:00:00.000Z`;

/** @param {number|null|undefined} c */
export const fromCents = (c) => (typeof c === 'number' && Number.isFinite(c) ? c / 100 : 0);

/** Dollars to whole cents, never a fraction of one (decision 13). */
/** @param {number} n */
export const toCents = (n) => Math.round(n * 100);

/** @param {Date} a @param {Date} b whole days from a to b */
const daysBetween = (a, b) =>
	Math.round(
		(Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
			Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
			86_400_000
	);

/* ── The book from live rows ────────────────────────────────────────── */

/**
 * @typedef {{
 *   organizations?: Record<string, any>[], org_links?: Record<string, any>[],
 *   assets?: Record<string, any>[], valuations?: Record<string, any>[],
 *   asset_links?: Record<string, any>[], claims?: Record<string, any>[], asset_groups?: Record<string, any>[],
 *   liabilities?: Record<string, any>[], cash_entries?: Record<string, any>[],
 *   asset_categories?: Record<string, any>[], spheres?: Record<string, any>[]
 * }} LiveRows
 */

/** Expected types that become moved money once they carry a paid date. */
const SETTLES = {
	'Accrued Expense': 'Actual Expense',
	Payable: 'Actual Expense',
	'Projected Expense': 'Actual Expense',
	'Cash Receivable': 'Cash In',
	'Cash Projected': 'Cash In'
};
const INWARD = ['Cash In', 'Cash Receivable', 'Cash Projected'];

/** Months between landings, for each repeating cash frequency. */
const EVERY = { Monthly: 1, Quarterly: 3, Yearly: 12 };

/**
 * An account's own records as a Book, in the same shape as SAMPLE_BOOK,
 * so every rule in assets.js reads them unchanged. Amounts come in as
 * cents and go into the book as dollars. Value is the latest valuation;
 * an asset with none has no value, never 0.
 * @param {LiveRows} rows
 * @param {(id: string) => string|null} keyOf sphere id → key
 * @param {Date} [now]
 * @returns {import('./assets.js').Book}
 */
export function bookFromRows(rows, keyOf, now = new Date()) {
	const orgRows = rows.organizations ?? [];
	/** @type {import('./assets.js').Book['orgs']} */
	const orgs = {};
	for (const r of orgRows) {
		orgs[r.id] = /** @type {any} */ ({
			name: r.name,
			code: codeOf(r),
			charter: r.blurb ?? '',
			blurb: r.blurb ?? '',
			// Decision 16: organizations (and people) are what carry spheres.
			spheres: /** @type {string[]} */ (keys(r.spheres).map(keyOf).filter(Boolean)),
			members: [],
			rights: [],
			stewardship: [],
			controls: [],
			// Live links are all in orgShares; controlledBy would add them twice.
			controlledBy: null,
			resolution: 'known',
			isChief: Boolean(r.is_chief),
			// The person a Person Org stands for (its associate side).
			person: r.person || null,
			// How many units it is divided into for stakes; null is 10,000.
			stakeUnits: Number(r.stake_units) > 0 ? Number(r.stake_units) : null,
			// Wave 19: Now / Soon / Later. Empty reads as now (stages.js).
			stage: r.stage || 'now',
			// Wave 20: from outside your world (lender, payee), kept out of
			// front views; and "This is me", shown as Us.
			outside: Boolean(r.outside),
			isMe: Boolean(r.is_me),
			// Wave 21: the associate side's own email and 1–10 level.
			workEmail: r.work_email ?? '',
			associateLevel: levelOf(r.associate_level)
		});
	}
	const since = (/** @type {string} */ s) => {
		const d = pbDay(s);
		return d ? `${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
	};

	/** @type {Record<string, { value: number, day: Date }[]>} */
	const vals = {};
	for (const v of rows.valuations ?? []) {
		const day = pbDay(v.as_of);
		if (!day) continue;
		(vals[v.asset] ??= []).push({ value: fromCents(v.amount_cents), day });
	}
	for (const list of Object.values(vals)) list.sort((a, b) => a.day.getTime() - b.day.getTime());

	/** @type {Record<string, import('./assets.js').Claim[]>} */
	const claims = {};
	for (const c of rows.claims ?? []) {
		(claims[c.asset] ??= []).push({
			kind: c.kind,
			detail: c.detail ?? '',
			verified: Boolean(c.verified),
			// A link to where the proof is kept (a Drive file, a web page).
			link: c.storage_type === 'url' && c.locator ? String(c.locator) : ''
		});
	}

	/** @type {Record<string, import('./assets.js').Asset>} */
	const assets = {};
	for (const r of rows.assets ?? []) {
		const latest = vals[r.id]?.at(-1) ?? null;
		assets[r.id] = {
			name: r.name,
			category: r.category || 'other',
			blurb: r.blurb ?? '',
			value: latest ? latest.value : null,
			unit: unitOf(r.unit),
			stakeUnits: Number(r.stake_units) > 0 ? Number(r.stake_units) : null,
			valuedDaysAgo: latest ? Math.max(0, daysBetween(latest.day, now)) : null,
			quantity: typeof r.quantity === 'number' && r.quantity > 0 ? r.quantity : 1,
			rights: r.rights ?? '',
			period: r.period ?? '',
			tangibility: r.tangibility === 'Intangible' ? 'Intangible' : 'Tangible',
			liquidity: r.liquidity === 'Liquid' ? 'Liquid' : 'Not liquid',
			inventory: r.inventory ? 'Inventory' : 'Not inventory',
			notes: r.notes ?? '',
			claims: claims[r.id] ?? [],
			endeavors: [],
			storage: r.storage ?? '',
			...(r.movement ? { movement: r.movement } : {}),
			stage: ['now', 'soon', 'later', 'done'].includes(String(r.stage))
				? r.stage
				: r.let_go
					? 'done'
					: 'now',
			stageSetDaysAgo: r.stage_set ? Math.max(0, daysBetween(pbDay(r.stage_set) ?? now, now)) : null,
			...(r.let_go || r.stage === 'done' ? { letGo: true } : {}),
			parent: r.parent || null,
			// Wave 22: the one group it is in, for browsing. Adds no value.
			group: r.group || null,
			// Wave 24: a license is a right granted out of another asset.
			licensedFrom: r.licensed_from || null,
			licenseTerms: String(r.license_terms ?? '').trim(),
			licenseEnds: pbDay(r.license_ends),
			valueMode: r.value_mode === 'parts' ? 'parts' : 'whole',
			moneyKind: r.money_kind || '',
			reviewCadence: r.review_cadence || ''
		};
	}

	const retired = new Set(
		(rows.asset_categories ?? []).filter((r) => r.retired).map((r) => String(r.slug ?? ''))
	);
	const custom = (rows.asset_categories ?? []).filter((r) => !r.retired && r.slug && r.slug !== 'money');
	const known = new Set(ASSET_CATEGORIES.map((c) => c.id));
	// A row with a built-in category's slug and not retired is the
	// account's own name for it (plan 7f). The slug, and every asset
	// filed under it, stay as they are. Money keeps its name.
	const renamed = new Map(
		custom.filter((r) => known.has(String(r.slug)) && String(r.name ?? '').trim()).map((r) => [String(r.slug), String(r.name).trim()])
	);
	const categories = [
		...ASSET_CATEGORIES.filter((c) => c.id === 'money' || !retired.has(c.id)).map((c) =>
			renamed.has(c.id) ? { ...c, name: /** @type {string} */ (renamed.get(c.id)) } : c
		),
		...custom
			.filter((c) => !known.has(c.slug) && !retired.has(c.slug))
			.map((c) => ({ id: String(c.slug), name: String(c.name || c.slug) })),
		...[...new Set(Object.values(assets).map((a) => a.category))]
			.filter((c) => c && !known.has(c) && !retired.has(c) && !custom.some((x) => x.slug === c))
			.map((id) => ({ id, name: sphereName(id.replace(/-/g, ' ')) }))
	];

	// A stake's units are stored out of what the held side is divided
	// into (wave 13). The book keeps them as share units out of 10,000,
	// so every rule in assets.js reads them unchanged, and keeps the
	// stored count and total beside them for "1 of 6".
	/** @type {Record<string, number|null>} */
	const totals = {};
	for (const r of orgRows) totals[r.id] = Number(r.stake_units) > 0 ? Number(r.stake_units) : null;
	for (const r of rows.assets ?? []) totals[r.id] = Number(r.stake_units) > 0 ? Number(r.stake_units) : null;
	/** @param {Record<string, any>} r @param {string} held */
	const stake = (r, held) => {
		const parts = linkFromRow({ ...r, from_org: '', to_org: '' }).units;
		const of = totals[held] ?? null;
		return {
			units: parts === null ? null : of ? (parts * 10000) / of : parts,
			parts,
			of,
			note: String(r.notes ?? '')
		};
	};

	/** @type {Record<string, import('./assets.js').Liability>} */
	const liabilities = {};
	for (const r of rows.liabilities ?? []) {
		const start = pbDay(r.started);
		liabilities[r.id] = {
			name: r.name,
			type: r.type,
			lender: r.lender || null,
			asset: r.asset || null,
			borrower: r.borrower,
			startAmount: fromCents(r.start_cents),
			rate: Number(r.rate) || 0,
			payment: fromCents(r.payment_cents),
			frequency: r.frequency === 'Quarterly' || r.frequency === 'Yearly' ? r.frequency : 'Monthly',
			months: Number(r.months) || 0,
			started: start ? `${MONTHS[start.getMonth()]} ${start.getFullYear()}` : '',
			// The schedule follows its start date unless a due day is set.
			dueDay: Number(r.due_day) || (start ? start.getDate() : 1),
			notes: r.notes ?? ''
		};
	}

	/** @type {import('./assets.js').Recurring[]} */
	const recurring = [];
	/** @type {import('./assets.js').OneOff[]} */
	const oneOff = [];
	for (const r of rows.cash_entries ?? []) {
		const date = pbDay(r.date);
		if (!date) continue;
		const amount = fromCents(r.amount_cents);
		if (Object.hasOwn(EVERY, r.frequency)) {
			recurring.push({
				id: r.id,
				label: r.label,
				org: r.org,
				inward: INWARD.includes(r.type),
				category: r.category ?? '',
				amount,
				day: date.getDate(),
				from: date,
				frequency: r.frequency,
				every: EVERY[/** @type {keyof typeof EVERY} */ (r.frequency)],
				asset: r.asset || '',
				liability: r.liability || '',
				fromAccount: r.from_account || '',
				toAccount: r.to_account || '',
				paymentKind: r.payment_kind || '',
				payeeOrg: r.payee_org || '',
				coveredAsset: r.covered_asset || ''
			});
			continue;
		}
		// Decision 9: an accrued or payable line is not cash out until it
		// is paid. Once it has a paid date it is moved money, on that date.
		const paid = pbDay(r.paid_on);
		const type = paid && Object.hasOwn(SETTLES, r.type) ? SETTLES[/** @type {keyof typeof SETTLES} */ (r.type)] : r.type;
		oneOff.push({
			id: r.id,
			label: r.label,
			org: r.org,
			type,
			category: r.category ?? '',
			amount,
			age: daysBetween(paid ?? date, now),
			asset: r.asset || '',
			liability: r.liability || '',
			fromAccount: r.from_account || '',
			toAccount: r.to_account || '',
			paymentKind: r.payment_kind || '',
			payeeOrg: r.payee_org || '',
			coveredAsset: r.covered_asset || ''
		});
	}

	/** @type {import('./assets.js').EventRecord[]} */
	const events = [];
	const unitOfAsset = new Map((rows.assets ?? []).map((r) => [r.id, unitOf(r.unit)]));
	for (const [asset, list] of Object.entries(vals)) {
		for (const v of list) {
			events.push({
				asset,
				type: 'Re-valued',
				detail: `Valued at ${valueWithUnit({ unit: unitOfAsset.get(asset), value: v.value }, money)}`,
				age: Math.max(0, daysBetween(v.day, now))
			});
		}
	}
	for (const r of rows.asset_links ?? []) {
		if (!r.to_asset) continue;
		const ended = pbDay(r.ended);
		const started = pbDay(r.started);
		const day = ended || started;
		if (!day) continue;
		events.push({
			asset: r.to_asset,
			type: ended ? 'Owner ended' : 'Owner recorded',
			detail: r.role ? `${r.role} link` : 'Ownership link',
			age: Math.max(0, daysBetween(day, now))
		});
	}

	/** @type {Record<string, { name: string, kind: string, notes: string }>} */
	const groups = {};
	for (const g of rows.asset_groups ?? []) {
		groups[g.id] = { name: String(g.name ?? ''), kind: String(g.kind ?? ''), notes: String(g.notes ?? '') };
	}

	return {
		orgs,
		categories,
		assets,
		groups,
		orgLinks: {},
		// An ended link is kept as history but holds nothing from its end
		// date on (decisions 27 and 31).
		assetLinks: (rows.asset_links ?? []).filter((r) => linkOpen(r.ended)).map((r) => ({
			rowId: r.id,
			started: dayInput(r.started),
			ended: dayInput(r.ended),
			owner: { cls: /** @type {'organization'} */ ('organization'), id: r.from_org },
			owned: r.to_asset,
			role: roleOf(r.role),
			...stake(r, r.to_asset),
			startValue: null,
			since: since(r.started),
			claims: 0
		})),
		orgShares: (rows.org_links ?? []).filter((r) => linkOpen(r.ended)).map((r) => ({
			rowId: r.id,
			started: dayInput(r.started),
			ended: dayInput(r.ended),
			owner: r.from_org,
			owned: r.to_org,
			role: roleOf(r.role),
			...stake(r, r.to_org),
			startValue: null,
			since: since(r.started),
			claims: 0
		})),
		chief: chiefOf(orgRows),
		liabilities,
		recurring,
		oneOff,
		events,
		sphereParents: sphereParentsOf(rows.spheres ?? [], keyOf)
	};
}

/**
 * Sub-spheres (wave 11) as child key → parent key, for what a sphere
 * reaches (reach.js): a parent sphere includes its sub-spheres.
 * @param {Record<string, any>[]} rows `spheres` rows
 * @param {(id: string) => string|null} keyOf
 * @returns {Record<string, string>}
 */
export function sphereParentsOf(rows, keyOf) {
	/** @type {Record<string, string>} */
	const out = {};
	for (const r of rows) {
		if (r.archived || !r.parent) continue;
		const k = keyOf(r.id);
		const p = keyOf(r.parent);
		if (k && p && k !== p) out[k] = p;
	}
	return out;
}

/**
 * The Chief's own organization: the one marked is_chief, or failing that
 * the only individual (C) organization, or failing that the only one.
 * Empty when none can be told apart, never a guess between several.
 * @param {Record<string, any>[]} orgRows
 */
export function chiefOf(orgRows) {
	const marked = orgRows.find((r) => r.is_chief);
	if (marked) return marked.id;
	const individuals = orgRows.filter((r) => codeOf(r) === 'C');
	if (individuals.length === 1) return individuals[0].id;
	return orgRows.length === 1 ? orgRows[0].id : '';
}

/* ── Writes ─────────────────────────────────────────────────────────── */

/**
 * An asset carries no spheres (decision 16): it is in its owners'.
 * @param {{ name: string, category: string, blurb?: string, storage?: string, parent?: string|null,
 *           valueMode?: 'whole'|'parts', notes?: string, liquidity?: string,
 *           tangibility?: string, moneyKind?: string, reviewCadence?: string,
 *           stage?: import('./assets.js').AssetStage, stageSet?: Date|string, letGo?: boolean,
 *           unit?: string, stakeUnits?: number|null, group?: string|null }} f
 * @param {string} [owner]
 */
export function assetToRow(f, owner) {
	/** @type {Record<string, any>} */
	const row = {
		name: f.name.trim(),
		category: f.category || 'other',
		blurb: f.blurb ?? '',
		storage: f.storage ?? '',
		parent: f.parent || '',
		value_mode: f.valueMode === 'parts' ? 'parts' : 'whole',
		notes: f.notes ?? ''
	};
	if (f.liquidity) row.liquidity = f.liquidity;
	if (f.tangibility) row.tangibility = f.tangibility;
	if (f.moneyKind != null) row.money_kind = f.moneyKind || '';
	if (f.reviewCadence != null) row.review_cadence = f.reviewCadence || '';
	// What the value is counted in (wave 13): empty is US dollars.
	if (f.unit != null) row.unit = f.unit === 'usd' ? '' : String(f.unit);
	if (f.stakeUnits !== undefined) row.stake_units = f.stakeUnits && f.stakeUnits > 0 ? Math.round(f.stakeUnits) : 0;
	// Wave 22: the group it is in, only when given (an edit leaves it as is).
	if (f.group !== undefined) row.group = f.group || '';
	if (f.stage) {
		row.stage = ['now', 'soon', 'later', 'done'].includes(String(f.stage)) ? f.stage : 'now';
		row.let_go = row.stage === 'done' || Boolean(f.letGo);
		if (f.stageSet) row.stage_set = typeof f.stageSet === 'string' ? f.stageSet : toPbDay(f.stageSet);
	} else if (f.letGo != null) {
		row.let_go = Boolean(f.letGo);
		if (f.letGo) row.stage = 'done';
	}
	if (owner) row.owner = owner;
	return row;
}

/**
 * A valuation in whole cents, USD for now (decision 13), dated today
 * unless a day is given.
 * @param {string} asset
 * @param {number} dollars
 * @param {string} owner
 * @param {Date} [asOf]
 * @param {{ reason?: string, task?: string, doneBy?: string, creditOrg?: string }} [why]
 *   The value log (wave 14): why it changed, the task behind it, the
 *   organization that did the work, and the one credited (the endeavor's).
 */
export function valuationToRow(asset, dollars, owner, asOf = new Date(), why = {}) {
	const row = { asset, amount_cents: toCents(dollars), currency: 'USD', as_of: toPbDay(asOf), owner };
	return {
		...row,
		reason: (why.reason ?? '').slice(0, 200),
		task: why.task ?? '',
		done_by: why.doneBy ?? '',
		credit_org: why.creditOrg ?? ''
	};
}

/**
 * True while a link still holds: it has no end date, or its end date is
 * still to come (decision 31). From its end date on, it is history.
 * @param {string|null|undefined} ended
 * @param {Date} [today]
 */
export function linkOpen(ended, today = new Date()) {
	const d = pbDay(ended);
	if (!d) return true;
	const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
	return d.getTime() > t.getTime();
}

/**
 * The terms of an organization's link to another organization (decision
 * 31): role, share for an Owner, start and end. The same rules as an
 * asset link, plus Member, which org_links also allows.
 * @param {{ role: string, units?: number|null, parts?: number|null, note?: string, started?: string, ended?: string }} f
 */
export function orgLinkTerms(f) {
	const t = assetLinkTerms(f);
	return f.role === 'Member' ? { ...t, role: 'Member', units: 0 } : t;
}

/**
 * @param {{ from: string, to: string, role: string, units?: number|null, parts?: number|null, note?: string, started?: string, ended?: string }} f
 * @param {string} owner
 */
export function orgLinkToRow(f, owner) {
	return { from_org: f.from, to_org: f.to, ...orgLinkTerms(f), owner };
}

/**
 * A stored day as a date input's value ("2026-03-01"), or ''.
 * @param {string|null|undefined} s
 */
export const dayInput = (s) => {
	const d = pbDay(s);
	return d ? toPbDay(d).slice(0, 10) : '';
};

/**
 * An organization's link to an asset, from the ownership form (decisions
 * 5 and 27): its role, its share when it is an Owner (no units otherwise),
 * and when it began and ended. Dates are date-input values or ''.
 * @param {{ org: string, asset: string, role: string, units?: number|null, parts?: number|null,
 *           note?: string, started?: string, ended?: string }} f
 * @param {string} owner
 */
export function assetLinkToRow(f, owner) {
	return { from_org: f.org, to_asset: f.asset, ...assetLinkTerms(f), owner };
}

/**
 * The terms of a link that can change: role, units, start and end, and
 * an optional note. A Control link (wave 13) is who decides: no units.
 * @param {{ role: string, units?: number|null, parts?: number|null, note?: string, started?: string, ended?: string }} f
 */
export function assetLinkTerms(f) {
	// Manager is the old name for Control (wave 14).
	const given = f.role === 'Manager' ? 'Control' : f.role;
	const role = ['Owner', 'Guarantor', 'Control'].includes(given) ? given : 'other';
	const day = (/** @type {string|undefined} */ v) => {
		const d = pbDay(v);
		return d ? toPbDay(d) : '';
	};
	// `parts` is a count out of the held side's own total (wave 13);
	// `units` is out of 10,000, as the percentage forms give it.
	const units =
		role !== 'Owner'
			? 0
			: f.parts !== undefined && f.parts !== null
				? Math.max(0, Math.min(MAX_UNITS, Math.round(f.parts)))
				: Math.max(0, Math.min(10000, Math.round(f.units ?? 0)));
	/** @type {Record<string, any>} */
	const row = { role, units, started: day(f.started), ended: day(f.ended) };
	if (f.note !== undefined) row.notes = String(f.note).slice(0, 2000);
	return row;
}

/** The most units a stake can be counted in (wave 13). */
export const MAX_UNITS = 1000000000;

/**
 * What an asset's value is counted in. Empty is US dollars.
 * @param {unknown} v
 * @returns {string}
 */
export function unitOf(v) {
	const s = String(v ?? '').trim().toLowerCase();
	return s && /^[a-z0-9_-]{1,20}$/.test(s) ? s : 'usd';
}

/**
 * An organization's Owner share of an asset (decision 5).
 * @param {string} org
 * @param {string} asset
 * @param {number} units 0 to 10,000
 * @param {string} owner
 */
export const ownerLinkToRow = (org, asset, units, owner) => ({
	from_org: org,
	to_asset: asset,
	role: 'Owner',
	units: Math.max(0, Math.min(10000, Math.round(units))),
	owner
});

/**
 * @param {{ name: string, type: string, borrower: string, lender?: string|null,
 *           asset?: string|null, startAmount?: number|null, rate?: number|null,
 *           payment?: number|null, frequency?: string, months?: number|null,
 *           started?: Date|null, dueDay?: number|null }} f
 * @param {string} owner
 */
export function liabilityToRow(f, owner) {
	return {
		name: f.name.trim(),
		type: f.type || 'Other',
		borrower: f.borrower,
		lender: f.lender || '',
		asset: f.asset || '',
		start_cents: f.startAmount ? toCents(f.startAmount) : 0,
		currency: 'USD',
		rate: f.rate ?? 0,
		payment_cents: f.payment ? toCents(f.payment) : 0,
		frequency: f.frequency === 'Quarterly' ? 'Quarterly' : f.frequency === 'Yearly' ? 'Yearly' : 'Monthly',
		months: f.months ?? 0,
		started: f.started ? toPbDay(f.started) : '',
		due_day: f.dueDay ?? (f.started ? f.started.getDate() : 0),
		owner
	};
}

/* ── Tasks and endeavors ────────────────────────────────────────────── */

/**
 * @param {Record<string, any>} r a `tasks` row
 * @param {{ nameOf?: (personId: string) => string|null }} [ctx]
 * @returns {import('./tasks.js').TaskRow}
 */
export function taskFromRow(r, ctx = {}) {
	const person = r.who || null;
	const waiting = String(r.waiting_on ?? '').trim();
	return {
		id: r.id,
		name: r.name,
		when: r.when || (pbDay(r.due) ? `Due ${pbDay(r.due)?.toDateString()}` : 'No date yet'),
		who: person ? (ctx.nameOf?.(person) ?? 'Someone') : 'You',
		person,
		endeavor: r.endeavor || '',
		org: r.organization || null,
		doneBy: r.done_by || null,
		// What it is expected to do to its asset, in the asset's own unit (wave 14).
		effect: Number.isFinite(Number(r.effect_cents)) && Number(r.effect_cents) !== 0 ? Number(r.effect_cents) / 100 : null,
		effectDone: Boolean(r.effect_done),
		// Left out of the log for now, with the effect kept (wave 15).
		effectSkipped: Boolean(r.effect_skipped),
		// A task that comes round again, and what a missed one costs (wave 16).
		repeat: ['daily', 'weekly', 'monthly'].includes(String(r.repeat)) ? r.repeat : '',
		miss: Number.isFinite(Number(r.miss_cents)) && Number(r.miss_cents) !== 0 ? Number(r.miss_cents) / 100 : null,
		repeatSpawned: Boolean(r.repeat_spawned),
		tags: r.priority === 'high' ? ['High priority'] : [],
		state: ['now', 'soon', 'later', 'done'].includes(r.state) ? r.state : 'now',
		waitingOn: waiting ? { what: waiting } : null,
		due: pbDay(r.due),
		effort: ['low', 'medium', 'high'].includes(String(r.effort)) ? r.effort : '',
		impact: ['low', 'medium', 'high'].includes(String(r.impact)) ? r.impact : '',
		asset: r.asset || null
	};
}

/**
 * Only what is given. Organization and endeavor always go together, and
 * only once there is an organization: the API checks them as a pair, and
 * an older task with none can still change everything else.
 * @param {Partial<import('./tasks.js').Task>} t
 */
export function taskToRow(t) {
	/** @type {Record<string, any>} */
	const row = {};
	if (t.name !== undefined) row.name = t.name.trim();
	if (t.state !== undefined) row.state = t.state;
	if (t.waitingOn !== undefined) row.waiting_on = t.waitingOn?.what?.trim() ?? '';
	if (t.person !== undefined) row.who = t.person || '';
	if (t.when !== undefined) row.when = t.when || '';
	if (t.due !== undefined) row.due = t.due instanceof Date ? toPbDay(t.due) : t.due || '';
	if (t.tags !== undefined) row.priority = t.tags.includes('High priority') ? 'high' : 'normal';
	if (t.org) {
		row.organization = t.org;
		row.endeavor = t.endeavor || '';
	}
	if (t.effort !== undefined) row.effort = t.effort || '';
	if (t.impact !== undefined) row.impact = t.impact || '';
	if (t.asset !== undefined) row.asset = t.asset || '';
	if (t.doneBy !== undefined) row.done_by = t.doneBy || '';
	if (t.effect !== undefined) row.effect_cents = t.effect ? Math.round(t.effect * 100) : 0;
	if (t.effectDone !== undefined) row.effect_done = Boolean(t.effectDone);
	if (t.effectSkipped !== undefined) row.effect_skipped = Boolean(t.effectSkipped);
	if (t.repeat !== undefined) row.repeat = t.repeat || '';
	if (t.miss !== undefined) row.miss_cents = t.miss ? Math.round(t.miss * 100) : 0;
	if (t.repeatSpawned !== undefined) row.repeat_spawned = Boolean(t.repeatSpawned);
	return row;
}

/**
 * @param {Record<string, any>} r an `endeavors` row
 * @param {(org: string) => string} [orgName]
 * @returns {import('./tasks.js').Endeavor & { id: string }}
 */
export function endeavorFromRow(r, orgName = () => '') {
	const state = endeavorStateOf(r.state);
	return {
		id: r.id,
		name: r.name,
		org: r.organization,
		state,
		outcome: r.outcome ?? '',
		// The screens' other fields have no records behind them yet.
		progress: state === 'done' ? 1 : 0,
		milestones: '',
		next: '',
		owner: orgName(r.organization),
		due: '',
		stats: [],
		sphere: r.sphere || null,
		// The one made for an organization when a task needs a home (wave 16).
		isDefault: Boolean(r.is_default)
	};
}

/**
 * @param {{ name: string, org: string, outcome?: string, state?: string, sphere?: string|null, isDefault?: boolean }} f
 * @param {string} owner
 */
export const endeavorToRow = (f, owner) => ({
	name: f.name.trim(),
	organization: f.org,
	outcome: (f.outcome ?? '').trim(),
	state: endeavorStateOf(f.state),
	sphere: f.sphere || '',
	// Only sent when true, so a server without the field is not bothered.
	...(f.isDefault ? { is_default: true } : {}),
	owner
});

/* ── Cash ───────────────────────────────────────────────────────────── */

/**
 * One cash line. Moved types are paid the day they happen; an expected
 * one has no paid date until it lands (decision 9).
 * @param {{ org: string, label: string, type: string, category?: string, amount: number,
 *           date: Date, frequency?: string, asset?: string, liability?: string, fromAccount?: string,
 *           toAccount?: string, paymentKind?: string, payeeOrg?: string, coveredAsset?: string }} f
 * @param {string} owner
 */
export function cashToRow(f, owner) {
	const moved = f.type === 'Cash In' || f.type === 'Actual Expense';
	// Once, Monthly, Quarterly or Yearly (wave 4); anything else is Once.
	const repeats = Object.hasOwn(EVERY, String(f.frequency));
	return {
		org: f.org,
		label: f.label.trim() || f.type,
		type: f.type,
		category: f.category ?? '',
		amount_cents: toCents(f.amount),
		currency: 'USD',
		date: toPbDay(f.date),
		frequency: repeats ? f.frequency : 'Once',
		paid_on: moved && !repeats ? toPbDay(f.date) : '',
		asset: f.asset || '',
		liability: f.liability || '',
		from_account: f.fromAccount || '',
		to_account: f.toAccount || '',
		payment_kind: f.paymentKind || '',
		payee_org: f.payeeOrg || '',
		covered_asset: f.coveredAsset || '',
		owner
	};
}

/* ── Jots (wave 4) ──────────────────────────────────────────────────── */

/**
 * @typedef {'thrown'|'sphered'|'tasked'|'discarded'} JotStage
 * @typedef {{ type: string, id: string }} JotResult
 * @typedef {{
 *   text: string, stage: JotStage, org: string|null, people: string[],
 *   assets: string[], task: string|null, thrown: string, at: string,
 *   sphere?: string|null, result?: JotResult|null, pending?: boolean,
 *   refused?: boolean, discardedAt?: string
 * }} Jot
 *   `stage` is where the jot is: thrown (waiting for Sphere it), sphered
 *   (it has an organization or a sphere) or tasked (it became `task`).
 *   `sphere` is the sphere picked in Sphere It, as a key; it is stored in
 *   `jots.sphere` (wave 18) as the sphere's record. `thrown` is the time shown; `at` the
 *   stored time, for ordering. `result` is what Update it made of it (a
 *   task, asset, person, organization or link) and its id. `pending` is a
 *   throw still waiting on this device to reach the server (outbox.js).
 */

/**
 * When a jot was thrown, the way a person says it: a time today, "yesterday",
 * or a date.
 * @param {Date} d
 * @param {Date} [now]
 */
export function thrownLabel(d, now = new Date()) {
	const day = (/** @type {Date} */ x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
	const gap = Math.round((day(now) - day(d)) / 86400000);
	if (gap <= 0) return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
	if (gap === 1) return 'yesterday';
	return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * @param {Record<string, any>} r a `jots` row
 * @param {Date} [now]
 * @param {(id: string) => string|null} [keyOf] sphere record id → key
 * @returns {Jot & { id: string }}
 */
export function jotFromRow(r, now = new Date(), keyOf = () => null) {
	const org = r.organization || null;
	const sphere = r.sphere ? keyOf(r.sphere) : null;
	// A jot marked sphered with neither an organization nor a sphere (an
	// older one) is back in the queue (decision 19).
	const stage =
		r.status === 'tasked'
			? 'tasked'
			: r.status === 'discarded'
				? 'discarded'
				: r.status === 'sphered' && (org || sphere)
					? 'sphered'
					: 'thrown';
	const at = String(r.created ?? '');
	const when = at ? new Date(at.replace(' ', 'T')) : null;
	return {
		...(sphere ? { sphere } : {}),
		id: r.id,
		text: r.text,
		stage,
		org,
		people: keys(r.people),
		assets: keys(r.assets),
		task: r.result_type === 'task' && r.result_id ? r.result_id : null,
		result: r.result_type ? { type: r.result_type, id: r.result_id ?? '' } : null,
		...(r.status === 'discarded' ? { discardedAt: String(r.updated ?? '') } : {}),
		thrown: when && !Number.isNaN(when.getTime()) ? thrownLabel(when, now) : '',
		at
	};
}

/**
 * Only what is given. A jot's words are never rewritten after it is thrown.
 * `sphereId` is the sphere's record id (not its key), or null for none.
 * @param {{ text?: string, stage?: JotStage, org?: string|null, people?: string[],
 *           assets?: string[], task?: string|null, sphereId?: string|null, result?: JotResult|null }} j
 */
export function jotToRow(j) {
	/** @type {Record<string, any>} */
	const row = {};
	if (j.text !== undefined) row.text = j.text.trim();
	if (j.stage !== undefined) row.status = j.stage;
	if (j.org !== undefined) row.organization = j.org || '';
	if (j.sphereId !== undefined) row.sphere = j.sphereId || '';
	if (j.people !== undefined) row.people = j.people;
	if (j.assets !== undefined) row.assets = j.assets;
	if (j.task !== undefined) {
		row.result_type = j.task ? 'task' : '';
		row.result_id = j.task ?? '';
	}
	if (j.result !== undefined) {
		row.result_type = j.result?.type ?? '';
		row.result_id = j.result?.id ?? '';
	}
	return row;
}

/**
 * Whether a throw is still waiting to be finished (in Update it): not
 * finished, kept or discarded.
 * @param {{ stage: JotStage }} j
 */
export const isOpenJot = (j) => j.stage === 'thrown' || j.stage === 'sphered';

/** How long a discarded throw is kept before it is deleted for good. */
export const DISCARD_DAYS = 30;

/**
 * The day a discarded throw goes for good, or null if unknown.
 * @param {{ discardedAt?: string }} j
 */
export function goneOn(j) {
	const at = j.discardedAt ? new Date(j.discardedAt.replace(' ', 'T')) : null;
	if (!at || Number.isNaN(at.getTime())) return null;
	return new Date(at.getTime() + DISCARD_DAYS * 86400000);
}

/* ── Milestones (wave 4) ────────────────────────────────────────────── */

/**
 * @param {Record<string, any>} r a `milestones` row
 * @returns {import('./tasks.js').Milestone & { id: string }}
 */
export const milestoneFromRow = (r) => ({
	id: r.id,
	endeavor: r.endeavor,
	title: r.title,
	done: Boolean(r.done),
	sort: Number(r.sort) || 0,
	due: pbDay(r.due)
});

/**
 * @param {{ endeavor: string, title: string, done?: boolean, sort?: number, due?: Date|string|null }} m
 * @param {string} owner
 */
export const milestoneToRow = (m, owner) => ({
	endeavor: m.endeavor,
	title: m.title.trim(),
	done: Boolean(m.done),
	sort: m.sort ?? 0,
	due: m.due instanceof Date ? toPbDay(m.due) : m.due ? dayInput(m.due) : '',
	owner
});

/* ── Reporting (wave 4) ─────────────────────────────────────────────── */

/**
 * @typedef {{
 *   name: string, meta: string, who: string|null, whoName: string,
 *   to: string|null, toName: string, as: string, effective: string,
 *   org?: string|null, whoPerson?: string|null, toPerson?: string|null
 * }} Report
 *   The sample's shape (data.js REPORTING), so both read the same screens.
 *   Since wave 23 a reporting line runs between organizations: `who` and
 *   `to` are organization ids (a person's are their Person Org), and
 *   `whoPerson` / `toPerson` the people behind them, when there are any.
 *   Rows from before the wave, or a sample, fall back to people.
 */

/**
 * @typedef {{
 *   orgName?: (orgId: string) => string|null,
 *   personOrg?: (personId: string) => string|null,
 *   personOf?: (orgId: string) => string|null
 * }} ReportCtx
 */

/** An organization's name without the " (Person)" a clash added. @param {string|null|undefined} n */
const bareName = (n) => String(n ?? '').replace(/\s*\(Person\)(\s+\w{4})?$/, '').trim();

/**
 * @param {Record<string, any>} r a `reporting` row
 * @param {(personId: string) => string|null} nameOf
 * @param {ReportCtx} [ctx]
 * @returns {Report & { id: string }}
 */
export function reportFromRow(r, nameOf, ctx = {}) {
	const whoPerson = r.who || (r.from_org ? (ctx.personOf?.(r.from_org) ?? null) : null) || null;
	const toPerson = r.reports_to || (r.to_org ? (ctx.personOf?.(r.to_org) ?? null) : null) || null;
	const fromOrg = r.from_org || (whoPerson ? (ctx.personOrg?.(whoPerson) ?? null) : null) || null;
	const toOrg = r.to_org || (toPerson ? (ctx.personOrg?.(toPerson) ?? null) : null) || null;
	const nameAt = (/** @type {string|null} */ org, /** @type {string|null} */ person) =>
		(person ? nameOf(person) : null) ?? (org ? bareName(ctx.orgName?.(org)) || null : null);
	const whoName = nameAt(fromOrg, whoPerson) ?? 'Someone';
	const to = toOrg ?? toPerson;
	const toName = (to ? nameAt(toOrg, toPerson) : null) ?? (String(r.reports_to_text ?? '').trim() || 'No one yet');
	const since = pbDay(r.since);
	const as = String(r.as ?? '').trim();
	return {
		id: r.id,
		name: whoName,
		meta: [as, `reports to ${to ? toName.split(' ')[0] : toName.toLowerCase()}`].filter(Boolean).join(' · '),
		who: fromOrg ?? whoPerson,
		whoName,
		to,
		toName,
		as,
		effective: since ? `Current · since ${since.getDate()} ${MONTHS[since.getMonth()]} ${since.getFullYear()}` : 'Current',
		org: r.organization || null,
		whoPerson,
		toPerson
	};
}

/**
 * @param {{ who?: string, to?: string|null, toText?: string, as?: string,
 *           org?: string|null, since?: Date|null,
 *           fromOrg?: string, toOrg?: string|null, toOrgName?: string }} f
 *   `who` / `to` are people; `fromOrg` / `toOrg` organizations (wave 23).
 *   Both are written while the person fields are still the server's
 *   required ones, so a link saves before and after the wave. When the
 *   one reported to is an organization with no person, its name is kept
 *   as the words too, which is what a server before the wave shows.
 *   `toText` is the words used when the one reported to is not on file.
 */
export function reportToRow(f) {
	/** @type {Record<string, any>} */
	const row = {};
	if (f.who !== undefined) row.who = f.who;
	if (f.fromOrg !== undefined) row.from_org = f.fromOrg || '';
	if (f.toOrg !== undefined) {
		row.to_org = f.toOrg || '';
		row.reports_to = f.to || '';
		row.reports_to_text = f.toOrg ? (f.to ? '' : String(f.toOrgName ?? '').trim()) : String(f.toText ?? '').trim();
	} else if (f.to !== undefined || f.toText !== undefined) {
		row.reports_to = f.to || '';
		row.reports_to_text = f.to ? '' : String(f.toText ?? '').trim();
	}
	if (f.as !== undefined) row.as = f.as.trim();
	if (f.org !== undefined) row.organization = f.org || '';
	if (f.since !== undefined) row.since = f.since ? toPbDay(f.since) : '';
	return row;
}
