/**
 * A Chief's own spheres.
 *
 * The seven in spheres.js were always a stand-in: real spheres are
 * personal, and the set is nobody's business but the Chief's. Signed
 * in, this is the list they wrote. Signed out, or with no server, the
 * stand-ins show so the app is still worth looking at.
 *
 * A sphere can sit inside another as a branch (Robert, 2 Dec: "Sub
 * Spheres just become Spheres and you can branch these"). Looking
 * through a sphere takes in its branches; see focus.js.
 */
import { listSpheres, retireSphere, updateSphere, writeSphere } from './pb.js';
import {
	SAMPLE_TREE,
	canSitInside,
	focusTotal,
	lineage,
	strength,
	throughFocus,
	within
} from './focus.js';
import { setSphere, shell } from './state.svelte.js';
import { SPHERES, derivedSphere } from './spheres.js';

/**
 * `name` is in capitals, the way a sphere is marked on a tag; `label` is
 * the name as written, for use in a sentence ("Look through Family").
 * `parent` is the sphere it sits inside, or ''; `depth` is how many
 * spheres it sits inside, for drawing the tree.
 * @typedef {{ id: string, name: string, label: string, swatch: string, blurb: string, custom: boolean, parent: string, depth: number }} Sphere
 */

/** "FAMILY" as it reads in a sentence. @param {string} caps */
const sentenceCase = (caps) =>
	caps.toLowerCase().replace(/(^|\s)(\S)/g, (_, a, b) => a + b.toUpperCase());

/** @type {{ list: import('./pb.js').SphereRow[], source: import('./pb.js').Source, error: string, loaded: boolean }} */
export const spheres = $state({ list: [], source: 'fixture', error: '', loaded: false });

/** Whether a sphere made here will outlive the session. */
export const kept = () => spheres.source === 'live';

/**
 * Which sphere each branch sits inside: the Chief's own, or for the
 * stand-ins, Children inside Family.
 * @returns {import('./focus.js').Tree}
 */
export function tree() {
	if (!kept()) return SAMPLE_TREE;
	/** @type {import('./focus.js').Tree} */
	const t = {};
	for (const s of spheres.list) if (s.parent) t[s.id] = s.parent;
	return t;
}

/** @type {Promise<void>|null} A read in flight, shared by everyone who asks during it. */
let reading = null;

export function load() {
	reading ??= read().finally(() => (reading = null));
	return reading;
}

async function read() {
	const { data, source, error } = await listSpheres();
	spheres.list = data;
	spheres.source = source;
	spheres.error = error ?? '';
	/* A focus on a sphere that is no longer there would hide everything.
	   The stand-in keys mean nothing in an account's own list, and the
	   other way round. */
	if (shell.sphere !== 'all' && !placeable().some(([k]) => k === shell.sphere)) {
		setSphere('all');
	}
	spheres.loaded = true;
}

/** Whether a sphere is being looked through, rather than All spheres. */
export const focused = () => shell.sphere !== 'all';

/**
 * Whether a record is in the current focus: 100 or 0.
 * @param {string[]} keys  the spheres the record is in
 */
export const strengthOf = (keys) => strength(keys, shell.sphere, tree());

/** A sphere and every branch under it. @param {string} key */
export const branchesWithin = (key) => within(key, tree());

/** The spheres a branch sits inside, nearest first. @param {string} key */
export const lineageOf = (key) => lineage(key, tree());

/** The branches directly inside a sphere. @param {string} key */
export const branchesOf = (key) => placeable().filter(([k, s]) => k !== 'all' && s.parent === key);

/** The spheres a sphere may be moved inside, without making a loop. @param {string} key */
export const placesFor = (key) =>
	canSitInside(
		key,
		placeable()
			.filter(([k]) => k !== 'all')
			.map(([k]) => k),
		tree()
	);

/**
 * A list as it reads through the current focus. `throughOf` says how a
 * record out of view is reached one step out (sight.svelte.js), so it
 * stays in, quiet.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {(item: T) => string} [throughOf]
 */
export const inFocus = (items, spheresOf, throughOf) =>
	throughFocus(items, spheresOf, shell.sphere, tree(), throughOf);

/**
 * A total as it reads through the current focus, each record counted
 * once: in full when in view, by `shareOf` when one step out.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {(item: T) => number} valueOf
 * @param {(item: T) => number} [shareOf]
 */
export const totalInFocus = (items, spheresOf, valueOf, shareOf) =>
	focusTotal(items, spheresOf, valueOf, shell.sphere, tree(), shareOf);

/**
 * Every sphere that can be chosen, All spheres first — it is the default
 * rather than an empty slot, so it belongs in the list it is the
 * default of. The rest read as a tree: each sphere, then its branches
 * under it, in the order they were made.
 * @returns {[string, Sphere][]}
 */
export function placeable() {
	const all = /** @type {[string, Sphere]} */ ([
		'all',
		{ ...SPHERES.all, id: 'all', label: 'All spheres', custom: false, parent: '', depth: 0 }
	]);
	const t = tree();
	/** @type {Sphere[]} */
	const flat = kept()
		? spheres.list.map((row) => shape(row, t))
		: Object.entries(SPHERES)
				.filter(([id]) => id !== 'all')
				.map(([id, s]) => ({
					...s,
					id,
					label: sentenceCase(s.name),
					custom: false,
					parent: t[id] ?? '',
					depth: lineage(id, t).length
				}));
	const ids = new Set(flat.map((s) => s.id));
	/* A branch whose parent is gone reads at the top. */
	const top = flat.filter((s) => !s.parent || !ids.has(s.parent));
	/** @type {[string, Sphere][]} */
	const out = [all];
	const seen = new Set();
	/** @param {Sphere} s @param {number} depth */
	const walk = (s, depth) => {
		if (seen.has(s.id)) return;
		seen.add(s.id);
		out.push([s.id, { ...s, depth }]);
		for (const c of flat) if (c.parent === s.id) walk(c, depth + 1);
	};
	for (const s of top) walk(s, 0);
	for (const s of flat) walk(s, 0);
	return out;
}

/**
 * @param {import('./pb.js').SphereRow} row
 * @param {import('./focus.js').Tree} t
 * @returns {Sphere}
 */
function shape(row, t) {
	return {
		id: row.id,
		name: row.name.toUpperCase(),
		label: row.name,
		swatch: row.hue || derivedSphere(row.name).swatch,
		blurb: row.blurb ?? '',
		custom: true,
		parent: row.parent ?? '',
		depth: lineage(row.id, t).length
	};
}

/**
 * A sphere by its id, wherever it came from: the Chief's own list, the
 * stand-ins, or a name typed on a person that is no sphere at all yet.
 * @param {string} id
 * @returns {Sphere}
 */
export function sphereOf(id) {
	const mine = spheres.list.find((s) => s.id === id);
	if (mine) return shape(mine, tree());
	const known = SPHERES[id];
	if (known)
		return {
			...known,
			id,
			label: id === 'all' ? 'All spheres' : sentenceCase(known.name),
			custom: false,
			parent: SAMPLE_TREE[id] ?? '',
			depth: lineage(id, SAMPLE_TREE).length
		};
	return { ...derivedSphere(id), id, label: id, custom: true, parent: '', depth: 0 };
}

/**
 * A new sphere, at the top or inside another as a branch.
 *
 * No "Build <Sphere>" endeavor is made with it any more (stakes and
 * sight, 2 Dec): endeavors belong to organizations, never to a sphere,
 * and four kid spheres would have made four of them.
 * @param {string} name
 * @param {string} [blurb] what it is for
 * @param {string} [parent] the sphere it sits inside
 */
export async function addSphere(name, blurb = '', parent = '') {
	const row = await writeSphere(name, blurb, '', parent);
	spheres.list = [...spheres.list, row];
	return row.id;
}

/**
 * A sphere's name, what it is for, and what it sits inside. A place
 * that would make a loop is refused.
 * @param {string} id
 * @param {{ name: string, blurb: string, parent?: string }} f
 */
export async function change(id, f) {
	if (f.parent && !placesFor(id).includes(f.parent))
		throw new Error('A sphere cannot sit inside itself or one of its own branches.');
	const row = await updateSphere(id, f);
	spheres.list = spheres.list.map((s) => (s.id === id ? row : s));
}

/**
 * Delete a sphere. Its branches move up to where it sat, so none is
 * left pointing at nothing.
 * @param {string} id
 */
export async function retire(id) {
	const gone = spheres.list.find((s) => s.id === id);
	const up = gone?.parent ?? '';
	for (const child of spheres.list.filter((s) => s.parent === id)) {
		await updateSphere(child.id, { name: child.name, blurb: child.blurb, parent: up });
	}
	await retireSphere(id);
	spheres.list = spheres.list
		.filter((s) => s.id !== id)
		.map((s) => (s.parent === id ? { ...s, parent: up } : s));
}

/**
 * How many of a list the current focus puts out of view.
 * @template T
 * @param {T[]} items
 * @param {(item: T) => string[]} spheresOf
 * @param {(item: T) => string} [throughOf]  what one step out keeps in view
 */
export const outOfView = (items, spheresOf, throughOf) =>
	items.length - inFocus(items, spheresOf, throughOf).length;
