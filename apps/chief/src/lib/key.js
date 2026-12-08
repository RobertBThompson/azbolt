/**
 * KEY: Chief's short command language for Throw it (Homepage spec §06,
 * Robert 8 Dec 2026: "here is an asset, or here is an asset and it goes
 * with this organization").
 *
 *   A.   adds a new record          A..  points at one already in Chief
 *   T.   a new record it goes with  T..  one already in Chief it goes with
 *   R.   a relationship code (kept, not acted on yet)
 *
 *   a asset · ac asset category · ag asset group · p person ·
 *   po person organization · t task · e endeavor · s sphere ·
 *   o organization
 *
 *   A.a Lawn mower 300 T..o Thompson LLC
 *     → a new asset "Lawn mower", value 300, owned by Thompson LLC
 *   A.t Call about the roof T..p Carmen Ruiz T..a Family home
 *     → a new task, with Carmen, on the Family home
 *
 * Tokens count only at the start or after a space, so "e.g." or "U.S."
 * are words, not commands. A quoted stretch is always words. Anything
 * that is not KEY is a plain thought, and a thought is never wrong:
 * nothing here can make a throw fail. The raw words are always kept as
 * they were typed; this only reads them.
 *
 * Pure: it can be tested.
 */

/** @typedef {'a'|'ac'|'ag'|'p'|'po'|'t'|'e'|'s'|'o'} KeyType */

/** The types, longest code first so "ac" is not read as "a". */
export const KEY_TYPES = /** @type {{ code: KeyType, label: string }[]} */ ([
	{ code: 'ac', label: 'Asset category' },
	{ code: 'ag', label: 'Asset group' },
	{ code: 'po', label: 'Person organization' },
	{ code: 'a', label: 'Asset' },
	{ code: 'p', label: 'Person' },
	{ code: 't', label: 'Task' },
	{ code: 'e', label: 'Endeavor' },
	{ code: 's', label: 'Sphere' },
	{ code: 'o', label: 'Organization' }
]);
/** @param {string} code */
export const typeLabel = (code) => KEY_TYPES.find((t) => t.code === code)?.label ?? code;

/**
 * @typedef {{ role: 'A'|'T', create: boolean, type: KeyType, name: string, value: number|null }} KeyPart
 * @typedef {{ parts: KeyPart[], relation: string|null, plain: string, isKey: boolean }} Parsed
 *   `parts` in the order written. `plain` is the words before the first
 *   token (or all of them, for a plain thought).
 */

const TOKEN = /(^|\s)(?:([AT])(\.{1,2})(ac|ag|po|a|p|t|e|s|o)|R\.(\S+))(?=\s|$)/g;

/** Words with quoted stretches blanked out, same length, so tokens inside quotes are not seen. @param {string} s */
function maskQuotes(s) {
	return s.replace(/"[^"]*"|“[^”]*”/g, (m) => ' '.repeat(m.length));
}
/** @param {string} s */
const unquote = (s) => s.replace(/^["“](.*)["”]$/s, '$1').trim();

/**
 * Splits a name and a trailing amount ("Lawn mower 300", "Truck $14,000").
 * @param {string} text @param {KeyType} type
 */
function nameAndValue(text, type) {
	const t = unquote(text.trim());
	if (type !== 'a') return { name: t, value: null };
	const m = t.match(/^(.*\S)\s+\$?(\d[\d,]*(?:\.\d+)?)$/);
	if (!m) return { name: t, value: null };
	const v = Number(m[2].replace(/,/g, ''));
	return Number.isFinite(v) ? { name: m[1].trim(), value: v } : { name: t, value: null };
}

/**
 * Reads a throw.
 * @param {string} raw
 * @returns {Parsed}
 */
export function parseKey(raw) {
	const text = String(raw ?? '');
	const masked = maskQuotes(text);
	/** @type {{ at: number, end: number, role?: 'A'|'T', dots?: string, type?: KeyType, rel?: string }[]} */
	const hits = [];
	for (const m of masked.matchAll(TOKEN)) {
		const at = (m.index ?? 0) + m[1].length;
		hits.push({ at, end: (m.index ?? 0) + m[0].length, role: /** @type {any} */ (m[2]), dots: m[3], type: /** @type {any} */ (m[4]), rel: m[5] });
	}
	if (!hits.length) return { parts: [], relation: null, plain: text.trim(), isKey: false };
	/** @type {KeyPart[]} */
	const parts = [];
	let relation = null;
	hits.forEach((h, i) => {
		const words = text.slice(h.end, hits[i + 1]?.at ?? text.length).trim();
		if (h.rel) {
			relation = h.rel;
			return;
		}
		if (!h.role || !h.type) return;
		const { name, value } = nameAndValue(words, h.type);
		parts.push({ role: h.role, create: h.dots === '.', type: h.type, name, value });
	});
	return { parts, relation, plain: text.slice(0, hits[0].at).trim(), isKey: parts.length > 0 };
}

/**
 * What a throw would become, for Update it: the one new record and what
 * it goes with. The first new record (A. before T.) is the one made;
 * every other part is something it links to. A plain thought has no
 * record yet: Update it asks what it is.
 * @param {Parsed} p
 * @returns {{ make: KeyPart|null, links: KeyPart[], extra: KeyPart[] }}
 *   `extra` holds further new records, which v1 does not make at once
 *   (they are shown, so nothing is silently dropped).
 */
export function intentOf(p) {
	const creates = p.parts.filter((x) => x.create);
	const make = creates.find((x) => x.role === 'A') ?? creates[0] ?? null;
	return {
		make,
		links: p.parts.filter((x) => !x.create),
		extra: creates.filter((x) => x !== make)
	};
}

/**
 * Finds one record by name, case and spacing ignored. One match is the
 * answer; none or more than one is for the Chief to pick, never a guess.
 * @param {string} name
 * @param {Record<string, { name?: string }>} records
 * @returns {{ id: string|null, matches: string[] }}
 */
export function findByName(name, records) {
	const want = String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
	if (!want) return { id: null, matches: [] };
	const matches = Object.entries(records ?? {})
		.filter(([, r]) => String(r?.name ?? '').trim().replace(/\s+/g, ' ').toLowerCase() === want)
		.map(([id]) => id);
	return { id: matches.length === 1 ? matches[0] : null, matches };
}

/** The pieces the KEY helper inserts. */
export const KEY_INSERTS = {
	add: [
		{ text: 'A.a ', label: 'Asset' },
		{ text: 'A.t ', label: 'Task' },
		{ text: 'A.p ', label: 'Person' },
		{ text: 'A.o ', label: 'Organization' }
	],
	with: [
		{ text: ' T..o ', label: 'Organization' },
		{ text: ' T..p ', label: 'Person' },
		{ text: ' T..a ', label: 'Asset' },
		{ text: ' T..ag ', label: 'Group' },
		{ text: ' T..ac ', label: 'Category' }
	]
};

/* ── Reading a throw for finishing (Update it) ──────────────────────── */

/**
 * @typedef {'t'|'a'|'p'|'o'|'link'} Kind
 *   What a throw becomes: a task, asset, person or organization, or a
 *   link between two records already in Chief.
 * @typedef {{ type: KeyType, id: string, name: string }} Ref
 * @typedef {'owner'|'control'|'on'|'group'} Relation
 *   owner / control: an organization holds an asset or another
 *   organization; on: a task is on an asset, with a person, or for an
 *   organization; group: an asset is in a group.
 * @typedef {{
 *   kind: Kind|null, name: string, value: number|null,
 *   org: string, asset: string, person: string, category: string, group: string,
 *   newOrg: string, newPerson: string, newCategory: string, newGroup: string,
 *   from: Ref|null, to: Ref|null, relation: Relation|'', relations: Relation[]
 * }} Draft
 *   `new…` are names of records the throw makes alongside the main one
 *   (T. or a second A.). `from`/`to` are the two ends of a link throw;
 *   `relations` the ways they can be linked, `relation` the one chosen.
 * @typedef {{
 *   orgs?: Record<string, { name?: string }>, assets?: Record<string, { name?: string }>,
 *   people?: Record<string, { name?: string }>, categories?: Record<string, { name?: string }>,
 *   groups?: Record<string, { name?: string }>, tasks?: Record<string, { name?: string }>
 * }} Records
 */

const KIND_OF = /** @type {Record<string, Kind>} */ ({ t: 't', a: 'a', p: 'p', po: 'p', o: 'o' });

/** R. codes and the relation each names. */
const RELATION_CODES = /** @type {Record<string, Relation>} */ ({
	owner: 'owner',
	owns: 'owner',
	own: 'owner',
	control: 'control',
	controls: 'control'
});

/** Plain words for a relation, from one end to the other. */
export const RELATION_WORDS = /** @type {Record<Relation, string>} */ ({
	owner: 'owns',
	control: 'controls',
	on: 'is tied to',
	group: 'is in'
});

/**
 * The ways two records can be linked, holder first. Only links Chief has
 * a handler for; anything else is not offered (spec §6.1: never invent a
 * relationship).
 * @param {KeyType} a @param {KeyType} b
 * @returns {Relation[]}
 */
export function linkOptions(a, b) {
	const org = (/** @type {string} */ t) => t === 'o' || t === 'po';
	const pair = (/** @type {(t: string) => boolean} */ x, /** @type {(t: string) => boolean} */ y) => (x(a) && y(b)) || (x(b) && y(a));
	const is = (/** @type {string} */ c) => (/** @type {string} */ t) => t === c;
	if (pair(org, is('a')) || (org(a) && org(b))) return ['owner', 'control'];
	if (pair(is('t'), (t) => t === 'a' || t === 'p' || org(t))) return ['on'];
	if (pair(is('a'), is('ag'))) return ['group'];
	return [];
}

/**
 * Reads a throw for Update it: what it makes, what it goes with, and what
 * is still missing. A name is filled in only when exactly one record has
 * it; anything else is left for a pick, with a note saying why. Pure.
 * @param {string} text
 * @param {Records} recs
 * @returns {{ draft: Draft, notes: string[], isKey: boolean }}
 */
export function readThrow(text, recs) {
	const parsed = parseKey(text);
	const { make, links, extra } = intentOf(parsed);
	/** @type {string[]} */
	const notes = [];
	/** @type {Draft} */
	const d = {
		kind: null,
		name: '',
		value: null,
		org: '',
		asset: '',
		person: '',
		category: '',
		group: '',
		newOrg: '',
		newPerson: '',
		newCategory: '',
		newGroup: '',
		from: null,
		to: null,
		relation: '',
		relations: []
	};
	if (!parsed.isKey) {
		d.name = text.trim();
		return { draft: d, notes, isKey: false };
	}
	if (make) {
		d.kind = KIND_OF[make.type] ?? 't';
		d.name = make.name;
		d.value = make.value;
		if (!KIND_OF[make.type]) notes.push(`A new ${typeLabel(make.type).toLowerCase()} is made on its own screen for now; this one starts as a task.`);
	} else {
		d.name = parsed.plain;
	}

	/** @type {Ref[]} */
	const refs = [];
	for (const l of links) {
		/** @param {Record<string, { name?: string }>|undefined} pool @param {string} what */
		const find = (pool, what) => {
			const f = findByName(l.name, pool ?? {});
			if (f.id) return f.id;
			notes.push(
				f.matches.length > 1
					? `More than one ${what} is called “${l.name}”: pick one.`
					: `No ${what} called “${l.name}” yet: pick one, or add it first.`
			);
			return '';
		};
		const pool =
			l.type === 'o' || l.type === 'po'
				? recs.orgs
				: l.type === 'p'
					? recs.people
					: l.type === 'a'
						? recs.assets
						: l.type === 'ac'
							? recs.categories
							: l.type === 'ag'
								? recs.groups
								: l.type === 't'
									? recs.tasks
									: null;
		if (!pool) {
			notes.push(`“${l.name}” (${typeLabel(l.type).toLowerCase()}) is noted, not linked yet.`);
			continue;
		}
		const id = find(pool, typeLabel(l.type).toLowerCase());
		if (!id) continue;
		refs.push({ type: l.type, id, name: pool[id]?.name ?? l.name });
		if (l.type === 'o' || l.type === 'po') d.org ||= id;
		else if (l.type === 'p') d.person ||= id;
		else if (l.type === 'a') d.asset ||= id;
		else if (l.type === 'ac') d.category ||= id;
		else if (l.type === 'ag') d.group ||= id;
	}

	for (const x of extra) {
		if ((x.type === 'o' || x.type === 'po') && !d.org && !d.newOrg) d.newOrg = x.name;
		else if (x.type === 'p' && !d.person && !d.newPerson) d.newPerson = x.name;
		else if (x.type === 'ac' && !d.category && !d.newCategory) d.newCategory = x.name;
		else if (x.type === 'ag' && !d.group && !d.newGroup) d.newGroup = x.name;
		else notes.push(`Also new: ${typeLabel(x.type).toLowerCase()} “${x.name}”. Add it after this one.`);
	}

	// Nothing new, two records named: a link between them.
	if (!make && links.length) {
		d.kind = 'link';
		const [from, to] = refs;
		d.from = from ?? null;
		d.to = to ?? null;
		if (from && to) {
			d.relations = linkOptions(from.type, to.type);
			if (!d.relations.length) notes.push(`Chief has no link between a ${typeLabel(from.type).toLowerCase()} and a ${typeLabel(to.type).toLowerCase()} yet.`);
		}
		const said = parsed.relation ? RELATION_CODES[parsed.relation.toLowerCase()] : undefined;
		if (said && d.relations.includes(said)) d.relation = said;
		else if (parsed.relation) notes.push(`R.${parsed.relation} is not a link Chief knows here: pick one.`);
		else if (d.relations.length === 1) d.relation = d.relations[0];
	} else if (parsed.relation) {
		notes.push(`R.${parsed.relation} is kept with the words; links are set when two records are named.`);
	}
	return { draft: d, notes, isKey: true };
}

/**
 * What still stops a throw from finishing, in a few words; '' when it
 * can finish.
 * @param {Draft} d
 */
export function missingFor(d) {
	if (!d.kind) return 'What is it?';
	if (d.kind === 'link') {
		if (!d.from || !d.to) return 'Needs two records';
		if (!d.relations.length) return 'No link for these';
		return d.relation ? '' : 'Pick the link';
	}
	if (!d.name.trim()) return 'Needs a name';
	if (d.kind === 'a' && !d.category && !d.newCategory.trim()) return 'Needs a category';
	return '';
}

/**
 * Whether a throw may run by itself the moment it is saved (spec §6.1):
 * one new task, person or organization, named, and nothing else — no
 * second record, no link, no relationship, no reference. Everything else
 * waits in Update it for one tap.
 * @param {string} text
 */
export function runsByItself(text) {
	const p = parseKey(text);
	if (p.parts.length !== 1 || p.relation) return false;
	const [only] = p.parts;
	return only.role === 'A' && only.create && (only.type === 't' || only.type === 'p' || only.type === 'o') && only.name.trim().length > 0;
}
