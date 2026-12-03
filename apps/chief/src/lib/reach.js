/**
 * What a sphere reaches (step 5).
 *
 * A sphere is a lens: a saved set of organizations. Looking through it
 * shows
 *
 *   · everything its own organizations own or run;
 *   · what they own further along an ownership chain, with the shares
 *     multiplied on the way ("through Child2's 1/6");
 *   · and (tasks.js) every task one of them does, whoever's endeavor it
 *     is under.
 *
 * A sphere with sub-spheres includes them, the way a store's total
 * includes its departments. Each asset counts once per view: inside a
 * sphere by the share its organizations own of it, capped at the whole,
 * so a roll-up never counts the same thing twice. All spheres, and the
 * owning organization's own page, see the full value.
 *
 * Ownership chains cannot loop (holdings.js refuses it, and so does the
 * PocketBase hook), but a visited set keeps this safe if one ever did.
 * Control decides and manages; it is not a share, so it never adds value
 * here, though an organization with no spheres of its own still sits in
 * those of whoever controls it.
 */

import { SHARE_UNITS, links, nodeName, pct } from './assets.js';

/** @typedef {import('./assets.js').Book} Book */
/** @typedef {import('./assets.js').Node} Node */
/** @typedef {{ n: number, d: number }} Frac */
/** @typedef {{ org: string, frac: Frac }} Path */
/** @typedef {{ share: number, direct: boolean, paths: Path[] }} Reach */

/** @param {Book} book */
const parentsOf = (book) => /** @type {Record<string, string>} */ (/** @type {any} */ (book).sphereParents ?? {});

/**
 * A sphere and every sphere under it, at any depth.
 * @param {string} focus
 * @param {Book} book
 * @returns {Set<string>}
 */
export function sphereSet(focus, book) {
	const parents = parentsOf(book);
	const out = new Set([focus]);
	for (let grew = true; grew; ) {
		grew = false;
		for (const [child, parent] of Object.entries(parents)) {
			if (out.has(parent) && !out.has(child)) {
				out.add(child);
				grew = true;
			}
		}
	}
	return out;
}

/**
 * Spheres with every sphere above them added, so a record in Kid2 is
 * also seen under Family.
 * @param {string[]} keys
 * @param {Book} book
 * @returns {string[]}
 */
export function rollUp(keys, book) {
	const parents = parentsOf(book);
	const out = new Set(keys);
	for (const k of keys) {
		let p = parents[k];
		for (let i = 0; p && !out.has(p) && i < 50; i++) {
			out.add(p);
			p = parents[p];
		}
	}
	return [...out];
}

const today = () => new Date().toISOString().slice(0, 10);

/** @param {import('./assets.js').Link} l */
const current = (l) => !l.ended || String(l.ended).slice(0, 10) > today();

/**
 * The spheres an organization is in by itself: its own, or when it names
 * none, those of whoever controls it (one step). Owners are not counted
 * here; what they own is reached through ownership, by share.
 * @param {string} org
 * @param {Book} book
 * @returns {string[]}
 */
export function ownSpheres(org, book) {
	const own = book.orgs[org]?.spheres ?? [];
	if (own.length) return [...own];
	const above = [
		...links(book)
			.filter((l) => l.role === 'Control' && l.owned.cls === 'organization' && l.owned.id === org && current(l))
			.map((l) => (l.owner.cls === 'organization' ? l.owner.id : '')),
		book.orgs[org]?.controlledBy ?? ''
	].filter((o) => o && o !== org);
	return [...new Set(above.flatMap((o) => book.orgs[o]?.spheres ?? []))];
}

/** @param {number} a @param {number} b @returns {number} */
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a) || 1);
/** @param {Frac} f @returns {Frac} */
const tidy = (f) => {
	if (!Number.isInteger(f.n) || !Number.isInteger(f.d) || f.d > 1e9) {
		return { n: Math.round((f.n / f.d) * SHARE_UNITS), d: SHARE_UNITS };
	}
	const g = gcd(f.n, f.d);
	return { n: f.n / g, d: f.d / g };
};
/** @param {Frac} a @param {Frac} b */
const mul = (a, b) => tidy({ n: a.n * b.n, d: a.d * b.d });
/** @param {Frac} a @param {Frac} b */
const add = (a, b) => tidy({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
/** @param {Frac} f */
const val = (f) => f.n / f.d;

/**
 * Who owns a thing, each with their share as a fraction. Owners whose
 * share is not recorded split it evenly when nobody's is; otherwise they
 * add nothing. A part with no owner of its own is held with its parent.
 * @param {Node} node
 * @param {Book} book
 * @returns {{ owner: Node, frac: Frac }[]}
 */
export function ownerShares(node, book) {
	const owners = links(book).filter(
		(l) => l.role === 'Owner' && l.owned.cls === node.cls && l.owned.id === node.id && current(l)
	);
	if (!owners.length) {
		const parent = node.cls === 'asset' ? book.assets[node.id]?.parent : null;
		return parent ? [{ owner: { cls: 'asset', id: parent }, frac: { n: 1, d: 1 } }] : [];
	}
	const recorded = owners.filter((l) => (l.units ?? 0) > 0);
	if (!recorded.length) return owners.map((l) => ({ owner: l.owner, frac: { n: 1, d: owners.length } }));
	return recorded.map((l) => {
		const whole = Number.isInteger(l.parts) && Number.isInteger(l.of) && /** @type {number} */ (l.of) > 0;
		return {
			owner: l.owner,
			frac: tidy(whole ? { n: /** @type {number} */ (l.parts), d: /** @type {number} */ (l.of) } : { n: l.units ?? 0, d: SHARE_UNITS })
		};
	});
}

/** @type {WeakMap<Book, Map<string, any>>} */
const MEMO = new WeakMap();
/**
 * @template T
 * @param {Book} book
 * @param {string} key
 * @param {() => T} make
 * @returns {T}
 */
function memo(book, key, make) {
	let m = MEMO.get(book);
	if (!m) MEMO.set(book, (m = new Map()));
	if (!m.has(key)) m.set(key, make());
	return m.get(key);
}

/**
 * The one "sphere" an asset with no owner is seen in. It is not a real
 * sphere: it is in none of them, so it shows only under All spheres,
 * where it says it needs an owner (wave 16). It is for filtering only,
 * never shown as a tag.
 */
export const UNOWNED = 'unowned';

/**
 * True when nobody owns an asset: no owner of its own, and no parent that
 * has one.
 * @param {string} id
 * @param {Book} book
 * @param {Set<string>} [seen]
 * @returns {boolean}
 */
export function isUnowned(id, book, seen = new Set()) {
	if (seen.has(id)) return false;
	seen.add(id);
	const owners = ownerShares({ cls: 'asset', id }, book);
	if (!owners.length) return true;
	return owners.every((o) => o.owner.cls === 'asset' && isUnowned(o.owner.id, book, seen));
}

/**
 * The spheres a record is seen in: its own (an organization's), those of
 * everything that owns it up the chain, and every sphere above those.
 * Empty means it is in no sphere, which is every sphere (spheres.js). An
 * asset nobody owns is only in UNOWNED, so no sphere shows it.
 * @param {Node} node
 * @param {Book} book
 * @returns {string[]}
 */
export function viewSpheres(node, book) {
	return memo(book, `v:${node.cls}:${node.id}`, () =>
		node.cls === 'asset' && isUnowned(node.id, book)
			? [UNOWNED]
			: rollUp([...gather(node, book, new Set())], book)
	);
}

/**
 * @param {Node} node
 * @param {Book} book
 * @param {Set<string>} seen
 * @returns {Set<string>}
 */
function gather(node, book, seen) {
	const k = `${node.cls}:${node.id}`;
	/** @type {Set<string>} */
	const out = new Set();
	if (seen.has(k)) return out;
	seen.add(k);
	if (node.cls === 'organization') for (const s of ownSpheres(node.id, book)) out.add(s);
	for (const { owner } of ownerShares(node, book)) for (const s of gather(owner, book, seen)) out.add(s);
	return out;
}

/** @param {string} org @param {Book} book */
export const orgView = (org, book) => viewSpheres({ cls: 'organization', id: org }, book);
/** @param {string} id @param {Book} book */
export const assetView = (id, book) => viewSpheres({ cls: 'asset', id }, book);

/**
 * Whether an organization is one of a sphere's own (sub-spheres
 * included).
 * @param {string} org
 * @param {string} focus
 * @param {Book} book
 */
export function isOwnOrg(org, focus, book) {
	if (focus === 'all') return true;
	const set = sphereSet(focus, book);
	return ownSpheres(org, book).some((s) => set.has(s));
}

/**
 * How much of a thing a sphere's own organizations own, 0 to 1, and the
 * ways they own it. Their own things are theirs in full (direct). All
 * spheres owns everything.
 * @param {Node} node
 * @param {string} focus
 * @param {Book} book
 * @returns {Reach}
 */
export function reachOf(node, focus, book) {
	if (!focus || focus === 'all') return { share: 1, direct: true, paths: [] };
	return memo(book, `r:${focus}:${node.cls}:${node.id}`, () => walk(node, focus, book, new Set()));
}

/**
 * @param {Node} node
 * @param {string} focus
 * @param {Book} book
 * @param {Set<string>} seen
 * @returns {Reach}
 */
function walk(node, focus, book, seen) {
	if (node.cls === 'organization' && isOwnOrg(node.id, focus, book)) return { share: 1, direct: true, paths: [] };
	const k = `${node.cls}:${node.id}`;
	if (seen.has(k)) return { share: 0, direct: false, paths: [] };
	const next = new Set(seen).add(k);
	/** @type {Map<string, Frac>} */
	const by = new Map();
	/** @param {string} org @param {Frac} f */
	const put = (org, f) => by.set(org, by.has(org) ? add(/** @type {Frac} */ (by.get(org)), f) : f);
	let share = 0;
	// Deep: reached through something the sphere does not hold outright.
	let deep = false;
	for (const { owner, frac } of ownerShares(node, book)) {
		const up = walk(owner, focus, book, next);
		if (!up.share) continue;
		share += up.share * val(frac);
		if (owner.cls === 'organization' && !up.paths.length) put(owner.id, frac);
		else {
			if (!up.direct) deep = true;
			for (const p of up.paths) put(p.org, mul(p.frac, frac));
		}
	}
	share = Math.min(1, Math.round(share * 1e6) / 1e6);
	const paths = [...by].map(([org, frac]) => ({ org, frac }));
	return { share, direct: !deep && share >= 1, paths };
}

/**
 * A share in words: "1/6", or "0.25%" when the numbers get unwieldy.
 * @param {Frac} f
 */
export function fracLabel(f) {
	const t = tidy(f);
	if (t.n >= t.d) return 'all';
	if (t.d <= 1000) return `${t.n}/${t.d}`;
	return pct(Math.round(val(t) * SHARE_UNITS));
}

/**
 * The quiet note on something a sphere reaches through ownership:
 * "through Child2's 1/6", "through Kid1 and Kid2, 1/3 in all". Empty for
 * a sphere's own things, under All spheres, and for anything only seen
 * because spheres overlap.
 * @param {Node} node
 * @param {string} focus
 * @param {Book} book
 */
export function reachNote(node, focus, book) {
	const r = reachOf(node, focus, book);
	if (r.direct || !r.paths.length || !r.share) return '';
	const name = (/** @type {string} */ id) => nodeName({ cls: 'organization', id }, book);
	if (r.paths.length === 1) {
		const [p] = r.paths;
		return `through ${name(p.org)}'s ${fracLabel(p.frac)}`;
	}
	const total = r.paths.reduce((s, p) => add(s, p.frac), /** @type {Frac} */ ({ n: 0, d: 1 }));
	const names = r.paths.map((p) => name(p.org)).sort((a, b) => a.localeCompare(b));
	const who = names.length <= 2 ? names.join(' and ') : `${names[0]}, ${names[1]} and ${names.length - 2} more`;
	return `through ${who}, ${fracLabel(total)} in all`;
}

/**
 * The share of an asset a view counts: 1 under All spheres or for the
 * sphere's own; the owned share when reached; and in full when it is
 * only seen beside the focus because spheres overlap.
 * @param {string} assetId
 * @param {string} focus
 * @param {Book} book
 */
export function countedShare(assetId, focus, book) {
	if (!focus || focus === 'all') return 1;
	const r = reachOf({ cls: 'asset', id: assetId }, focus, book);
	return r.share > 0 ? r.share : 1;
}
