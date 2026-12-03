/**
 * Ownership and control (wave 13): two separate things one organization
 * can hold in another organization or an asset.
 *
 *   Ownership  an Owner link with a share, counted in units ("1 of 6",
 *              or a percentage). Credit and value follow it.
 *   Control    a Control link: who decides and manages (the old Manager,
 *              merged in wave 14). No share; an optional note says what it
 *              covers. It carries up a chain: A controls B and B controls
 *              C, so A has a say over C, "through B".
 *
 * Both are the ownership links the app already keeps (org_links,
 * asset_links), so nothing is duplicated, and an organization that both
 * owns and decides simply has one of each.
 *
 * In the book every share is still out of 10,000, so net worth and equity
 * read it unchanged; `parts` and `of` keep the held side's own units for
 * display.
 *
 * Neither chain can loop (A owns B, B owns A; or the same for control).
 * The two are checked separately, here for the forms and again by the
 * PocketBase hook.
 *
 * Built so the next steps fit: a sphere can reach through ownership
 * (step 5), multiplying each share on the way.
 */

import { SHARE_UNITS, assetOf, links, nodeName, pct } from './assets.js';
import { orgLoopMessage } from './cycles.js';

/** @typedef {import('./assets.js').Link} Link */
/** @typedef {import('./assets.js').Node} Node */
/** @typedef {import('./assets.js').Book} Book */

const isOrg = (/** @type {Node} */ n, /** @type {string} */ orgId) => n.cls === 'organization' && n.id === orgId;

/**
 * Who owns an organization, and what it owns.
 * @param {string} orgId
 * @param {Book} book
 */
export function ownershipOf(orgId, book) {
	const all = links(book).filter((l) => l.role === 'Owner');
	return {
		ownedBy: all.filter((l) => isOrg(l.owned, orgId)),
		owns: all.filter((l) => isOrg(l.owner, orgId))
	};
}

/**
 * @typedef {{
 *   link: Link, node: Node, direct: boolean, via: string[], note: string
 * }} Reach
 *   One organization or asset a control link reaches. `via` names the
 *   organizations between, so an indirect one reads "through B".
 */

/**
 * Who controls an organization, and what it controls: directly, and
 * further along the chain (A controls B and B controls C, so A has a say
 * over C, "through B"). Control is who decides and manages; it holds no
 * share. A shorter way to the same place is the one shown.
 * @param {string} orgId
 * @param {Book} book
 * @returns {{ controlledBy: Reach[], controls: Reach[] }}
 */
export function controlOf(orgId, book) {
	const all = links(book).filter((l) => l.role === 'Control');
	/** @param {Node} n */
	const key = (n) => `${n.cls}:${n.id}`;
	/** @param {string} id */
	const name = (id) => nodeName({ cls: 'organization', id }, book);

	/** @type {Reach[]} */
	const controlledBy = [];
	{
		const seen = new Set([`organization:${orgId}`]);
		/** @type {{ org: string, via: string[] }[]} */
		let level = [{ org: orgId, via: [] }];
		for (let depth = 0; level.length && depth < 20; depth++) {
			/** @type {{ org: string, via: string[] }[]} */
			const next = [];
			for (const here of level) {
				for (const l of all.filter((x) => isOrg(x.owned, here.org))) {
					if (seen.has(key(l.owner))) continue;
					seen.add(key(l.owner));
					controlledBy.push({ link: l, node: l.owner, direct: depth === 0, via: here.via, note: l.note ?? '' });
					next.push({ org: l.owner.id, via: [name(l.owner.id), ...here.via] });
				}
			}
			level = next;
		}
	}

	/** @type {Reach[]} */
	const controls = [];
	{
		const seen = new Set([`organization:${orgId}`]);
		/** @type {{ org: string, via: string[] }[]} */
		let level = [{ org: orgId, via: [] }];
		for (let depth = 0; level.length && depth < 20; depth++) {
			/** @type {{ org: string, via: string[] }[]} */
			const next = [];
			for (const here of level) {
				for (const l of all.filter((x) => isOrg(x.owner, here.org))) {
					if (seen.has(key(l.owned))) continue;
					seen.add(key(l.owned));
					controls.push({ link: l, node: l.owned, direct: depth === 0, via: here.via, note: l.note ?? '' });
					if (l.owned.cls === 'organization') next.push({ org: l.owned.id, via: [...here.via, name(l.owned.id)] });
				}
			}
			level = next;
		}
	}
	return { controlledBy, controls };
}

/**
 * Who has a say over an asset: the organizations with a Control link on
 * it, and those that control them, up the chain ("through B"). Control is
 * who decides and manages; it holds no share.
 * @param {string} assetId
 * @param {Book} book
 * @returns {Reach[]}
 */
export function assetControl(assetId, book) {
	const all = links(book).filter((l) => l.role === 'Control');
	/** @param {string} id */
	const name = (id) => nodeName({ cls: 'organization', id }, book);
	/** @type {Reach[]} */
	const out = [];
	const seen = new Set();
	/** @type {{ owned: Node, via: string[] }[]} */
	let level = [{ owned: { cls: 'asset', id: assetId }, via: [] }];
	for (let depth = 0; level.length && depth < 20; depth++) {
		/** @type {{ owned: Node, via: string[] }[]} */
		const next = [];
		for (const here of level) {
			for (const l of all.filter((x) => x.owned.cls === here.owned.cls && x.owned.id === here.owned.id)) {
				if (l.owner.cls !== 'organization' || seen.has(l.owner.id)) continue;
				seen.add(l.owner.id);
				out.push({ link: l, node: l.owner, direct: depth === 0, via: here.via, note: l.note ?? '' });
				next.push({ owned: l.owner, via: [name(l.owner.id), ...here.via] });
			}
		}
		level = next;
	}
	return out;
}

/** @param {number} n */
const fmt = (n) => Number(n.toFixed(2)).toLocaleString('en-US');

/**
 * An owner's share in words: "1 of 6", "25%", or "share not recorded yet".
 * @param {{ units?: number|null, parts?: number|null, of?: number|null }} l
 */
export function shareLabel(l) {
	if (l.of && l.parts !== null && l.parts !== undefined) return `${fmt(l.parts)} of ${fmt(l.of)}`;
	if (l.units === null || l.units === undefined || l.units === 0) return 'share not recorded yet';
	return pct(l.units);
}

/**
 * How many units an organization or asset is divided into, or null for
 * the usual percentage.
 * @param {Node} held
 * @param {Book} book
 * @returns {number|null}
 */
export function unitsTotal(held, book) {
	const n =
		held.cls === 'organization' ? /** @type {any} */ (book.orgs[held.id])?.stakeUnits : assetOf(held.id, book)?.stakeUnits;
	return typeof n === 'number' && n > 0 ? n : null;
}

/**
 * What is left to own of an organization or asset, in its own units (or
 * percent when it has none), and whether any share is recorded yet.
 * @param {Node} held
 * @param {Book} book
 */
export function ownershipRoom(held, book) {
	const total = unitsTotal(held, book);
	const owners = links(book).filter((l) => l.role === 'Owner' && l.owned.cls === held.cls && l.owned.id === held.id);
	const taken = owners.reduce((n, l) => n + (l.units ?? 0), 0);
	const recorded = owners.some((l) => (l.units ?? 0) > 0);
	const share = Math.max(0, SHARE_UNITS - taken) / SHARE_UNITS;
	return {
		total,
		recorded,
		left: total ? Math.round(share * total * 100) / 100 : Math.round(share * 10000) / 100
	};
}

/**
 * Checks new ownership before it is saved, in plain words. '' when fine.
 * `parts` of `of` is the share; leave `parts` empty for "not recorded yet".
 * @param {{ from: string, held: Node, parts?: number|null, of?: number|null }} f
 * @param {Book} book
 */
export function ownershipProblem(f, book) {
	const base = pairProblem(f, book, 'Owner');
	if (base) return base;
	if (f.parts === null || f.parts === undefined) return '';
	if (!(f.parts > 0)) return 'Units must be more than 0.';
	const room = ownershipRoom(f.held, book);
	const name = nodeName(f.held, book);
	if (room.total && f.of && f.of !== room.total) {
		return `${name} is divided into ${fmt(room.total)}. Count the share out of ${fmt(room.total)}.`;
	}
	if (!room.total && room.recorded && f.of && f.of !== 100) {
		return `${name} already has shares in percent. Give this one out of 100.`;
	}
	const of = room.total ?? (f.of && f.of > 0 ? f.of : 100);
	if (f.parts > of) return `That is more than the whole (${fmt(of)}).`;
	const leftNow = room.total || room.recorded ? room.left : of;
	if (f.parts > leftNow + 1e-9) return `Only ${fmt(leftNow)} of ${fmt(of)} is left to own in ${name}.`;
	return '';
}

/**
 * Checks new control before it is saved, in plain words. '' when fine.
 * @param {{ from: string, held: Node }} f
 * @param {Book} book
 */
export function controlProblem(f, book) {
	const base = pairProblem(f, book, 'Control');
	if (base) return base;
	const already = links(book).some(
		(l) => l.role === 'Control' && isOrg(l.owner, f.from) && l.owned.cls === f.held.cls && l.owned.id === f.held.id
	);
	return already ? `${nodeName({ cls: 'organization', id: f.from }, book)} already controls ${nodeName(f.held, book)}.` : '';
}

/**
 * @param {{ from: string, held: Node }} f
 * @param {Book} book
 * @param {'Owner'|'Control'} role
 */
function pairProblem(f, book, role) {
	if (!f.from) return role === 'Owner' ? 'Pick who owns it.' : 'Pick who controls it.';
	if (!f.held?.id) return role === 'Owner' ? 'Pick what is owned.' : 'Pick what is controlled.';
	if (f.held.cls !== 'organization') return '';
	if (f.held.id === f.from) return `An organization cannot ${role === 'Owner' ? 'own' : 'control'} itself.`;
	return orgLoopMessage(f.from, f.held.id, book, undefined, role);
}
