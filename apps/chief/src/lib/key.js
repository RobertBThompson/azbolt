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
