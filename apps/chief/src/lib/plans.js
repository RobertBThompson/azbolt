/**
 * Business plans: "my mind mapping out the sphere and its future".
 *
 * By UX level:
 *   1. No plan is needed. Throwing up the sphere is enough.
 *   2. "A business plan in two points": a title and a short purpose.
 *   3. Build it out further: paragraphs, each under a usual section
 *      (summary, what it does, who runs it, ownership, operations,
 *      near-term goals) if wanted.
 *   4. "When I look at a paragraph in the business plan, at some point I
 *      will want to push that to an endeavor or create an asset which
 *      will begin to get acted upon." The push goes to an organization in
 *      the sphere (or the Chief), never straight to the sphere, and the
 *      paragraph remembers what it became.
 *
 * Plans belong to a sphere or a sub-sphere (Yard under Household).
 */

import { holderOf } from './asset-board.js';
import { isHeld, orgSpheres, stageOf } from './assets.js';
import { holdingOrgId } from './foundations.js';
import { endeavorStateOf, viewEndeavorSpheres } from './tasks.js';
import { assetView, isOwnOrg, orgView, reachOf } from './reach.js';

/** The usual sections, offered when building a plan out. All optional. */
export const PLAN_SECTIONS = [
	{ key: 'summary', label: 'Summary' },
	{ key: 'does', label: 'What it does' },
	{ key: 'runs', label: 'Who runs it' },
	{ key: 'ownership', label: 'Ownership' },
	{ key: 'operations', label: 'Operations' },
	{ key: 'goals', label: 'Near-term goals' }
];

/** @param {string} key */
export const sectionLabel = (key) => PLAN_SECTIONS.find((s) => s.key === key)?.label ?? '';

/**
 * @typedef {{ kind: 'endeavor'|'asset', id: string }} Pushed
 * @typedef {{ id: string, section: string, text: string, pushed: Pushed|null, from?: string }} Paragraph
 *   `from` is where a paragraph came from, when it did not come from you:
 *   'kt:<scenario>' for one made by Kingdom Trail's Make it real.
 * @typedef {{
 *   title: string,
 *   purpose: string,
 *   sphere: string|null,
 *   org: string|null,
 *   paragraphs: Paragraph[],
 *   at: string
 * }} Plan
 */

/**
 * Paragraphs as stored (JSON), read defensively.
 * @param {unknown} v
 * @returns {Paragraph[]}
 */
export function readParagraphs(v) {
	let list = v;
	if (typeof v === 'string') {
		try {
			list = JSON.parse(v);
		} catch {
			list = [];
		}
	}
	if (!Array.isArray(list)) return [];
	/** @type {Paragraph[]} */
	const out = [];
	for (const raw of list) {
		if (!raw || typeof raw !== 'object') continue;
		const p = /** @type {Record<string, any>} */ (raw);
		const text = String(p.text ?? '').trim();
		if (!text) continue;
		const pushed =
			p.pushed && (p.pushed.kind === 'endeavor' || p.pushed.kind === 'asset') && p.pushed.id
				? { kind: /** @type {'endeavor'|'asset'} */ (p.pushed.kind), id: String(p.pushed.id) }
				: null;
		const from = typeof p.from === 'string' && /^[a-z]{1,8}:[\w-]{1,60}$/.test(p.from) ? p.from : '';
		out.push({
			id: String(p.id || `p${out.length + 1}`),
			section: PLAN_SECTIONS.some((s) => s.key === p.section) ? String(p.section) : '',
			text,
			pushed,
			...(from ? { from } : {})
		});
	}
	return out;
}

/**
 * @param {Record<string, any>} r a `plans` row
 * @param {(id: string) => string|null} [keyOf] sphere id → key
 * @returns {Plan & { id: string }}
 */
export function planFromRow(r, keyOf = () => null) {
	return {
		id: r.id,
		title: String(r.title ?? '').trim(),
		purpose: String(r.purpose ?? ''),
		sphere: r.sphere ? keyOf(r.sphere) : null,
		org: r.organization || null,
		paragraphs: readParagraphs(r.paragraphs),
		at: String(r.created ?? '')
	};
}

/**
 * The fields of a plan that are given, as a row.
 * @param {Partial<Plan>} f
 * @param {(key: string) => string|null} [idOf] sphere key → id
 * @param {string} [owner]
 */
export function planToRow(f, idOf = () => null, owner) {
	/** @type {Record<string, any>} */
	const row = {};
	if (f.title !== undefined) row.title = String(f.title).trim();
	if (f.purpose !== undefined) row.purpose = String(f.purpose ?? '').trim();
	if (f.sphere !== undefined) row.sphere = f.sphere ? idOf(f.sphere) || '' : '';
	if (f.org !== undefined) row.organization = f.org || '';
	if (f.paragraphs !== undefined) row.paragraphs = f.paragraphs.map((p) => ({ ...p }));
	if (owner) row.owner = owner;
	return row;
}

/**
 * A new paragraph id, unique within a plan.
 * @param {Paragraph[]} list
 */
export function nextParagraphId(list) {
	let n = list.length + 1;
	const used = new Set(list.map((p) => p.id));
	while (used.has(`p${n}`)) n += 1;
	return `p${n}`;
}

/**
 * A short name for what a paragraph becomes: its first sentence, cut at
 * a word near 60 characters.
 * @param {string} text
 */
export function pushName(text) {
	const t = String(text ?? '').replace(/\s+/g, ' ').trim();
	if (!t) return 'From the Perfection Plan';
	const first = (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim().replace(/[.!?]$/, '');
	if (first.length <= 60) return first;
	const cut = first.slice(0, 60);
	const at = cut.lastIndexOf(' ');
	return `${(at > 30 ? cut.slice(0, at) : cut).trim()}…`;
}

/**
 * Organizations in a sphere: its 100% children, through orgSpheres.
 * @param {string} key
 * @param {import('./assets.js').Book} book
 * @returns {string[]}
 */
export function orgsInSphere(key, book) {
	return Object.keys(book.orgs ?? {})
		.filter((id) => orgSpheres(id, book).includes(key))
		.sort((a, b) => String(book.orgs[a]?.name).localeCompare(String(book.orgs[b]?.name)));
}

/**
 * Where a pushed paragraph goes: the plan's own organization, else the
 * Chief (or a holding organization) when it is in the sphere, else the
 * first organization in the sphere, else the Chief. Never the sphere.
 * @param {Plan} plan
 * @param {import('./assets.js').Book} book
 */
export function planOrg(plan, book) {
	if (plan.org && book.orgs?.[plan.org]) return plan.org;
	const inSphere = plan.sphere ? orgsInSphere(plan.sphere, book) : [];
	const hold = holdingOrgId(book);
	if (hold && inSphere.includes(hold)) return hold;
	return inSphere[0] || hold;
}

/**
 * Plans in a sphere, newest first. 'all' gives every plan.
 * @param {Record<string, Plan>} plans
 * @param {string} key
 */
export function plansIn(plans, key) {
	return Object.entries(plans ?? {})
		.map(([id, p]) => ({ id, ...p }))
		.filter((p) => key === 'all' || p.sphere === key)
		.sort((a, b) => String(b.at).localeCompare(String(a.at)) || a.title.localeCompare(b.title));
}

/**
 * Sub-spheres of a sphere, by key.
 * @param {string} key
 * @param {Record<string, string>} parents child key → parent key
 */
export function subSpheres(key, parents) {
	return Object.entries(parents ?? {})
		.filter(([, p]) => p === key)
		.map(([k]) => k)
		.sort();
}


/** @typedef {{ key: string, children: SphereBranch[] }} SphereBranch */

/**
 * A forest of spheres: each top-level sphere, with its sub-spheres
 * nested under it (and theirs, if any).
 * @param {string[]} keys
 * @param {Record<string, string>} parents child key → parent key
 * @returns {SphereBranch[]}
 */
export function sphereBranches(keys, parents) {
	const have = new Set(keys ?? []);
	/** @param {string} k */
	const kids = (k) => (keys ?? []).filter((c) => parents?.[c] === k);
	/** @param {string} k
	 *  @returns {SphereBranch} */
	const of = (k) => ({ key: k, children: kids(k).map(of) });
	return (keys ?? []).filter((k) => !parents?.[k] || !have.has(parents[k])).map(of);
}

/**
 * Open endeavors and held assets on a sphere home, for one organization
 * or for all of them.
 * @param {{ endeavors: any[], assets: string[], key?: string, book?: import('./assets.js').Book }} home
 * @param {string} org 'all' or an organization id
 * @param {import('./assets.js').Book} book
 */
export function movementOf(home, org, book) {
	if (!org || org === 'all') return { endeavors: home.endeavors, assets: home.assets };
	const key = home.key;
	const b = home.book ?? book;
	// One of the sphere's own organizations also brings what it reaches
	// through ownership (step 5): Child2 brings the group she owns 1/6 of.
	/** @param {import('./assets.js').Node} n */
	const via = (n) => (key ? reachOf(n, key, b).paths.some((p) => p.org === org) : false);
	return {
		endeavors: home.endeavors.filter((e) => e.org === org || (e.org && via({ cls: 'organization', id: e.org }))),
		assets: home.assets.filter((id) => holderOf(id, book)?.id === org || via({ cls: 'asset', id }))
	};
}

/**
 * What a Sphere home shows, level by level: its organizations, its
 * plans and sub-spheres, and (once there is any) the open endeavors and
 * held assets reached through those organizations.
 * @param {string} key
 * @param {{
 *   book: import('./assets.js').Book,
 *   endeavors: Record<string, import('./tasks.js').Endeavor>,
 *   plans: Record<string, Plan>,
 *   parents: Record<string, string>
 * }} src
 */
export function sphereHome(key, src) {
	// Sub-spheres roll up (step 5), read from the book or, failing that,
	// from the parents given.
	const book = src.book.sphereParents ? src.book : { ...src.book, sphereParents: src.parents ?? {} };
	const byName = (/** @type {string} */ a, /** @type {string} */ b) =>
		String(book.orgs[a]?.name).localeCompare(String(book.orgs[b]?.name));
	// Its own organizations, those of its sub-spheres included.
	const orgs = [
		...new Set([...orgsInSphere(key, book), ...Object.keys(book.orgs ?? {}).filter((id) => isOwnOrg(id, key, book))])
	].sort(byName);
	// Organizations it reaches only through ownership: "through Child2's 1/6".
	const reached = Object.keys(book.orgs ?? {})
		.filter((id) => !orgs.includes(id) && orgView(id, book).includes(key))
		.sort(byName);
	const endeavors = Object.entries(src.endeavors ?? {})
		.map(([id, e]) => ({ id, ...e }))
		.filter((e) => endeavorStateOf(e.state) !== 'done' && viewEndeavorSpheres(e, book).includes(key))
		.sort((a, b) => a.name.localeCompare(b.name));
	const assets = Object.keys(book.assets ?? {})
		.filter((id) => isHeld(book.assets[id]) && assetView(id, book).includes(key))
		.sort((a, b) => {
			const sa = stageOf(book.assets[a]) === 'now' ? 0 : 1;
			const sb = stageOf(book.assets[b]) === 'now' ? 0 : 1;
			return sa - sb || String(book.assets[a].name).localeCompare(String(book.assets[b].name));
		});
	return {
		key,
		book,
		orgs,
		reached,
		plans: plansIn(src.plans, key),
		subs: subSpheres(key, src.parents),
		parent: src.parents?.[key] ?? null,
		endeavors,
		assets
	};
}
