/**
 * Opens the asset book the Asset tab reads from.
 *
 * Signed in, it is the account's own records, turned into the shape
 * the arithmetic in assets.js already works on. Otherwise it is the
 * samples. A signed-in read that fails opens an empty book and says
 * so; it never falls back to the samples, which would look like
 * somebody's real figures.
 */
import { controllingOrgs, openOwnBook, openSampleBook, SHARE_UNITS } from './assets.js';
import { pb, readBook } from './pb.js';
import { countLine } from './counts.js';

const DAY = 86_400_000;

/**
 * `reads` counts the times the book was read, so a screen that stays
 * open while something in it changes can follow: the records are
 * replaced in place, which nothing watching them would notice.
 * @type {{ source: import('./pb.js').Source, error: string, reads: number }}
 */
export const book = $state({ source: 'fixture', error: '', reads: 0 });

/** Which account the open book belongs to, so a sign-in reopens it. */
let openFor = '';
let opened = false;

const account = () => (pb.authStore.isValid ? (pb.authStore.record?.id ?? '') : '');

/** Open the right book if it is not open already. */
export async function openBook() {
	if (opened && openFor === account()) return;
	await reopenBook();
}

/** Read the book again, after something in it was changed. */
export async function reopenBook() {
	const who = account();
	const { data, source, error } = await readBook();
	if (data && (source === 'live' || source === 'error')) openOwnBook(shape(data));
	else openSampleBook();
	book.source = source;
	book.error = error ?? '';
	book.reads += 1;
	openFor = who;
	opened = true;
}

/** @param {string} stamp */
const daysSince = (stamp) =>
	Math.max(0, Math.floor((Date.now() - new Date(stamp.replace(' ', 'T')).getTime()) / DAY));

/** @param {number} cents */
const dollarsOf = (cents) =>
	(cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

/** @param {string} stamp */
const monthOf = (stamp) =>
	stamp
		? new Date(stamp.replace(' ', 'T')).toLocaleDateString('en-US', {
				month: 'long',
				year: 'numeric'
			})
		: '';

/** @param {string} [stamp] the day of the month in a stored date */
const dayOf = (stamp) => Number(String(stamp ?? '').slice(8, 10)) || 0;

/** @param {import('./pb.js').BookRows} rows */
function shape(rows) {
	/** @type {Record<string, import('./pb.js').ValuationRow[]>} */
	const byAsset = {};
	for (const v of rows.valuations) (byAsset[v.asset] ??= []).push(v);

	/** @type {Record<string, import('./assets.js').Asset>} */
	const assets = {};
	/** @type {{ asset: string, type: string, detail: string, age: number, ref?: { collection: string, id: string, task?: string } }[]} */
	const events = [];
	for (const r of rows.assets) {
		const history = byAsset[r.id] ?? [];
		const latest = history[history.length - 1] ?? null;
		assets[r.id] = {
			name: r.name,
			category: r.category || '',
			blurb: r.blurb ?? '',
			value: latest ? latest.amount : null,
			valuedDaysAgo: latest ? daysSince(latest.valued_on) : null,
			quantity: r.quantity || 1,
			rights: r.rights ?? '',
			period: r.period ?? '',
			tangibility: r.tangibility || 'Tangible',
			liquidity: r.liquidity || 'Not liquid',
			inventory: r.inventory || 'Not inventory',
			notes: r.notes ?? '',
			// Filled in below, from whoever owns it.
			spheres: [],
			claims: [],
			endeavors: [],
			storage: r.storage ?? '',
			units: r.units || 10_000,
			parent: r.parent || null,
			valuation: r.valuation === 'parts' ? 'parts' : 'whole',
			letGo: !!r.let_go,
			state: r.let_go ? 'Done' : r.state || 'Now',
			fixed: !!r.fixed,
			/* Counted in its own unit: the count is the last value written
			   as one, or else its quantity (step 4). */
			riseWhenDone: !!r.rise_when_done,
			countUnit: r.count_unit ?? '',
			rate: r.rate || null,
			count: r.count_unit ? (latest?.count_unit ? latest.count : (r.quantity ?? 0)) : null
		};
		for (const v of [...history].reverse()) {
			/* A task's rise says the task and who did it (step 5). */
			const by = v.task ? rows.organizations.find((o) => o.id === v.done_by) : null;
			const said = [
				v.count_unit && v.count !== null ? countLine(v.count, v.count_unit) : '',
				dollarsOf(v.amount),
				v.note,
				v.task ? (by ? (by.self ? 'done by you' : `done by ${by.name}`) : '') : ''
			].filter(Boolean);
			events.push({
				asset: r.id,
				ref: { collection: 'valuations', id: v.id, ...(v.task ? { task: v.task } : {}) },
				type: 'Re-valued',
				detail: said.join(' · '),
				age: daysSince(v.valued_on)
			});
		}
	}

	for (const c of rows.claims) {
		const a = assets[c.asset];
		if (!a) continue;
		a.claims.push({
			id: c.id,
			kind: c.kind,
			title: c.title,
			detail: [c.title, c.source].filter(Boolean).join(' · '),
			source: c.source ?? '',
			storage: c.storage,
			location: c.location ?? '',
			fileName: c.file_name ?? '',
			stored: c.file ?? '',
			size: c.size ?? 0,
			hash: c.hash ?? '',
			checked: String(c.checked_on ?? '').slice(0, 10),
			// Checked is the only thing that makes a claim count: a file
			// compared with its fingerprint, or paper the Chief has seen.
			verified: !!c.checked_on
		});
	}

	/** @type {typeof events} */
	const happened = [];
	// Latest first, so that of two things on one day the one recorded
	// last is read first.
	for (const e of [...rows.events].reverse()) {
		if (!assets[e.asset]) continue;
		happened.push({
			asset: e.asset,
			ref: { collection: 'asset_events', id: e.id },
			type: e.type,
			detail: e.detail || '',
			age: daysSince(e.happened_on)
		});
	}
	events.unshift(...happened);

	/** @type {Record<string, any>} */
	const orgs = {};
	for (const o of rows.organizations) {
		orgs[o.id] = { ...o, members: [], rights: [], stewardship: [], controlledBy: null };
	}

	/** @type {import('./assets.js').Link[]} */
	const links = [];
	for (const o of rows.ownerships) {
		// A link to something since removed says nothing, so it is left out.
		const there = (/** @type {typeof o.holder} */ n) =>
			n.cls === 'asset' ? !!assets[n.id] : !!orgs[n.id];
		if (!there(o.holder) || !there(o.held)) continue;
		const a = o.held.cls === 'asset' ? assets[o.held.id] : null;
		const share = o.units === null || !a ? null : o.units / (a.units ?? SHARE_UNITS);
		const worth = a?.value == null || share === null ? null : Math.round(a.value * share);
		links.push({
			id: o.id,
			owner: o.holder,
			owned: o.held,
			role: o.role,
			units: o.units,
			startValue: null,
			currentValue: o.role === 'Owner' ? worth : null,
			disposable: a?.liquidity === 'Liquid' && o.role === 'Owner' ? worth : null,
			since: monthOf(o.since),
			day: o.since.slice(0, 10),
			claims: 0,
			endeavor: o.endeavor ?? ''
		});
	}

	/* An asset is in the spheres of the organizations it ends up with.
	   It names none itself, so there is one place to change them. */
	for (const [id, a] of Object.entries(assets)) {
		a.spheres = [...new Set(controllingOrgs(id, links).flatMap((org) => orgs[org]?.spheres ?? []))];
	}

	/** @type {Record<string, import('./assets.js').Liability>} */
	const liabilities = {};
	for (const r of rows.liabilities) {
		// A debt whose borrower has been removed has nobody to count against.
		if (!orgs[r.borrower]) continue;
		liabilities[r.id] = {
			name: r.name,
			type: r.type || 'Other',
			lender: r.lender && orgs[r.lender] ? r.lender : null,
			asset: r.asset && assets[r.asset] ? r.asset : null,
			borrower: r.borrower,
			startAmount: r.start_amount ?? 0,
			balance: r.balance ?? 0,
			rate: r.rate ?? 0,
			payment: r.payment ?? 0,
			frequency: r.frequency || 'Monthly',
			months: r.months ?? 0,
			started: monthOf(r.started ?? ''),
			day: String(r.started ?? '').slice(0, 10),
			dueDay: r.due_day || dayOf(r.started) || 1,
			notes: r.notes ?? ''
		};
	}

	/** @type {import('./assets.js').Tx[]} */
	const cash = [];
	for (const r of rows.cash) {
		const [y, m, d] = String(r.date).slice(0, 10).split('-').map(Number);
		cash.push({
			id: r.id,
			label: r.label,
			org: r.organization,
			type: r.type,
			category: r.category ?? '',
			amount: r.amount ?? 0,
			frequency: r.frequency || 'Once',
			// The day as it was entered, on the wall clock here.
			date: new Date(y, m - 1, d),
			settles: r.settles || '',
			period: r.period || '',
			liability: r.liability || '',
			asset: r.asset && assets[r.asset] ? r.asset : '',
			account: r.account && assets[r.account] ? r.account : ''
		});
	}

	/** @type {Record<string, { amount: number, date: Date }[]>} */
	const values = {};
	for (const [id, history] of Object.entries(byAsset)) {
		if (!assets[id]) continue;
		values[id] = history.map((v) => {
			const [y, m, d] = String(v.valued_on).slice(0, 10).split('-').map(Number);
			return { amount: v.amount, date: new Date(y, m - 1, d) };
		});
	}

	/* Rises from tasks, for Share and work (step 6): what each added,
	   and who did it. */
	const rises = rows.valuations
		.filter((v) => v.task && assets[v.asset])
		.map((v) => ({
			asset: v.asset,
			task: v.task,
			doneBy: v.done_by,
			added: v.added,
			day: String(v.valued_on).slice(0, 10)
		}));

	return {
		assets,
		links,
		liabilities,
		cash,
		values,
		orgs,
		categories: rows.categories,
		events,
		rises
	};
}
