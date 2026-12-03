/**
 * Chief's suggestions for where a jot goes, and the rules they come from
 * (decision 28).
 *
 * No model is asked anything. A suggestion is one of two plain things:
 *
 *   a rule the user made   — "a jot that says <keyword> goes to <organization>",
 *                            and, if set, these people and assets;
 *   a name on file         — the jot says an organization's, a person's or an
 *                            asset's name (a person's first name too, when
 *                            no one else on file shares it).
 *
 * A keyword or name counts only as a whole word or phrase, in any case,
 * so "Al" does not match "also". Rules come first, so a rule's reason is
 * the one shown when a name says the same thing.
 *
 * Nothing is applied on its own: a suggestion is shown, and accepting it
 * is what attaches it. What the user decided is kept (accepted or
 * declined) so it is not offered again for that jot; suggestions not yet
 * decided are worked out again each time from the records as they are.
 */

/**
 * @typedef {'organization'|'person'|'asset'} Kind
 * @typedef {{ keyword: string, org: string|null, people: string[], assets: string[],
 *             off: boolean, uses: number, lastUsed: string, notes: string, at: string }} Rule
 * @typedef {{ jot: string, kind: Kind, target: string, rule: string|null, reason: string,
 *             state: 'accepted'|'declined', at: string }} Decision
 * @typedef {{ kind: Kind, target: string, reason: string, rule: string|null }} Suggestion
 * @typedef {{ text: string, org: string|null, people: string[], assets: string[] }} JotLike
 * @typedef {{ rules: Record<string, Rule>, orgs: Record<string, { name: string }>,
 *             people: Record<string, { name: string }>, assets: { id: string, name: string }[],
 *             decided?: Decision[] }} Context
 */

/** The shortest name or keyword worth matching on its own. */
export const MIN_WORDS = 2;

/** @param {string} s */
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * True when `phrase` stands in `text` as whole words, in any case. Runs
 * of spaces count as one.
 * @param {string} text
 * @param {string} phrase
 */
export function says(text, phrase) {
	const re = phraseRe(phrase);
	return re ? re.test(text) : false;
}

/**
 * One compiled pattern per phrase. Suggestions test every rule keyword and
 * every name against every waiting jot, so building them afresh each time
 * was most of the cost. Bounded, so a long session cannot grow it forever.
 * @type {Map<string, RegExp|null>}
 */
const PATTERNS = new Map();
const MAX_PATTERNS = 2000;

/** @param {string} phrase */
export function phraseRe(phrase) {
	const hit = PATTERNS.get(phrase);
	if (hit !== undefined) return hit;
	const p = phrase.trim().replace(/\s+/g, ' ');
	let re = null;
	if (p.length >= MIN_WORDS) {
		const body = p.split(' ').map(escape).join('\\s+');
		// No 'g' flag: test() then keeps no lastIndex between calls.
		re = new RegExp(`(^|[^\\p{L}\\p{N}])${body}($|[^\\p{L}\\p{N}])`, 'iu');
	}
	if (PATTERNS.size >= MAX_PATTERNS) PATTERNS.clear();
	PATTERNS.set(phrase, re);
	return re;
}

/** @param {Kind} kind @param {string} target */
export const keyOf = (kind, target) => `${kind}:${target}`;

/**
 * What Chief suggests for one jot: the organization (only while it has
 * none), people and assets it does not already carry and the user has not
 * already decided on.
 * @param {string} jotId
 * @param {JotLike} jot
 * @param {Context} c
 * @returns {Suggestion[]}
 */
export function suggestFor(jotId, jot, c) {
	const text = jot.text ?? '';
	/** @type {Map<string, Suggestion>} */
	const out = new Map();
	const decided = new Set((c.decided ?? []).filter((d) => d.jot === jotId).map((d) => keyOf(d.kind, d.target)));
	const has = (/** @type {Kind} */ kind, /** @type {string} */ id) =>
		kind === 'organization' ? jot.org !== null && jot.org !== '' : kind === 'person' ? jot.people.includes(id) : jot.assets.includes(id);
	const known = {
		organization: (/** @type {string} */ id) => Object.hasOwn(c.orgs, id),
		person: (/** @type {string} */ id) => Object.hasOwn(c.people, id),
		asset: (/** @type {string} */ id) => c.assets.some((a) => a.id === id)
	};
	/** @param {Kind} kind @param {string} target @param {string} reason @param {string|null} rule */
	const add = (kind, target, reason, rule) => {
		const key = keyOf(kind, target);
		if (!target || out.has(key) || decided.has(key) || has(kind, target) || !known[kind](target)) return;
		out.set(key, { kind, target, reason, rule });
	};

	// Rules first, oldest first, so the order is the same every time.
	const rules = Object.entries(c.rules)
		.filter(([, r]) => !r.off && says(text, r.keyword))
		.sort(([a, x], [b, y]) => String(x.at).localeCompare(String(y.at)) || a.localeCompare(b));
	for (const [id, r] of rules) {
		const why = `Your rule: “${r.keyword.trim()}”`;
		if (r.org) add('organization', r.org, why, id);
		for (const p of r.people) add('person', p, why, id);
		for (const a of r.assets) add('asset', a, why, id);
	}

	for (const [id, o] of Object.entries(c.orgs)) if (says(text, o.name)) add('organization', id, `Says “${o.name}”`, null);

	/** @type {Map<string, string[]>} */
	const firsts = new Map();
	for (const [id, p] of Object.entries(c.people)) {
		const first = p.name.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
		if (first.length > MIN_WORDS) firsts.set(first, [...(firsts.get(first) ?? []), id]);
	}
	for (const [id, p] of Object.entries(c.people)) {
		const name = p.name.trim();
		if (says(text, name)) {
			add('person', id, `Says “${name}”`, null);
			continue;
		}
		const first = name.split(/\s+/)[0] ?? '';
		if (first !== name && firsts.get(first.toLowerCase())?.length === 1 && says(text, first)) add('person', id, `Says “${first}”`, null);
	}

	for (const a of c.assets) if (a.name.trim().length > MIN_WORDS && says(text, a.name)) add('asset', a.id, `Says “${a.name}”`, null);

	// Only one organization can be the jot's; offer the first.
	const list = [...out.values()];
	const firstOrg = list.findIndex((s) => s.kind === 'organization');
	return list.filter((s, i) => s.kind !== 'organization' || i === firstOrg);
}

/**
 * A jot's placement once a suggestion is accepted.
 * @param {JotLike} jot
 * @param {Suggestion} s
 * @returns {{ org: string|null, people: string[], assets: string[] }}
 */
export function accept(jot, s) {
	const org = s.kind === 'organization' ? s.target : jot.org;
	const people = s.kind === 'person' && !jot.people.includes(s.target) ? [...jot.people, s.target] : jot.people;
	const assets = s.kind === 'asset' && !jot.assets.includes(s.target) ? [...jot.assets, s.target] : jot.assets;
	return { org: org || null, people, assets };
}

/**
 * What a rule does, as words.
 * @param {Rule} r
 * @param {{ org: (id: string) => string, person: (id: string) => string, asset: (id: string) => string }} names
 */
export function ruleSays(r, names) {
	const parts = [
		...(r.org ? [names.org(r.org)] : []),
		...r.people.map(names.person),
		...r.assets.map(names.asset)
	].filter(Boolean);
	return parts.length ? parts.join(' · ') : 'Nothing yet';
}

/* ── Rows ───────────────────────────────────────────────────────────── */

/**
 * @param {Record<string, any>} r a jot_rules row
 * @returns {Rule & { id: string }}
 */
export function ruleFromRow(r) {
	return {
		id: r.id,
		keyword: String(r.keyword ?? ''),
		org: r.organization || null,
		people: Array.isArray(r.people) ? r.people : [],
		assets: Array.isArray(r.assets) ? r.assets : [],
		off: Boolean(r.off),
		uses: Number(r.uses) || 0,
		lastUsed: String(r.last_used ?? '').slice(0, 10),
		notes: String(r.notes ?? ''),
		at: String(r.created ?? '')
	};
}

/**
 * The stored shape of a rule's terms. The keyword is kept as typed, less
 * its outer spaces.
 * @param {{ keyword?: string, org?: string|null, people?: string[], assets?: string[], off?: boolean, notes?: string }} f
 */
export function ruleToRow(f) {
	/** @type {Record<string, any>} */
	const row = {};
	if (f.keyword !== undefined) row.keyword = f.keyword.trim().replace(/\s+/g, ' ');
	if (f.org !== undefined) row.organization = f.org || '';
	if (f.people !== undefined) row.people = f.people;
	if (f.assets !== undefined) row.assets = f.assets;
	if (f.off !== undefined) row.off = f.off;
	if (f.notes !== undefined) row.notes = f.notes;
	return row;
}

/**
 * @param {Record<string, any>} r a jot_suggestions row
 * @returns {Decision & { id: string }}
 */
export function decisionFromRow(r) {
	/** @type {Kind} */
	const kind = r.kind === 'person' || r.kind === 'asset' ? r.kind : 'organization';
	const target = kind === 'organization' ? r.organization : kind === 'person' ? r.person : r.asset;
	return {
		id: r.id,
		jot: r.jot,
		kind,
		target: target ?? '',
		rule: r.rule || null,
		reason: String(r.reason ?? ''),
		state: r.state === 'declined' ? 'declined' : 'accepted',
		at: String(r.created ?? '')
	};
}

/**
 * @param {string} jot
 * @param {Suggestion} s
 * @param {'accepted'|'declined'} state
 * @param {string} owner
 */
export function decisionToRow(jot, s, state, owner) {
	return {
		jot,
		kind: s.kind,
		organization: s.kind === 'organization' ? s.target : '',
		person: s.kind === 'person' ? s.target : '',
		asset: s.kind === 'asset' ? s.target : '',
		rule: s.rule ?? '',
		reason: s.reason.slice(0, 200),
		state,
		owner
	};
}
