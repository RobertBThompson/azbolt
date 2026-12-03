/**
 * Helpers for the compact Sphere It and Task It forms: a short list of
 * relevant organizations, people and assets, and the sphere choices that
 * follow from an organization (its own ties, not a guess).
 */

import { buildEndeavorName } from './foundations.js';

/** How many quick picks to show before "More". */
export const QUICK_LIMIT = 4;

/**
 * Spheres offered after an organization is picked: the ones tied to that
 * organization, or every sphere when it has none (or when no organization
 * is picked yet).
 * @param {string[]} orgSpheres
 * @param {string[]} allSpheres
 */
export function spheresForOrg(orgSpheres, allSpheres) {
	return orgSpheres.length ? orgSpheres : allSpheres;
}

/**
 * Which sphere to select after an organization is picked.
 * One tied sphere is chosen for you. Several: keep the current pick when
 * it is still tied, otherwise leave it blank. None tied: keep the current
 * pick, because every sphere is on offer.
 * @param {string[]} orgSpheres
 * @param {string} current
 */
export function preselectSphere(orgSpheres, current) {
	if (orgSpheres.length === 1) return orgSpheres[0];
	if (current && (orgSpheres.length === 0 || orgSpheres.includes(current))) return current;
	return '';
}

/**
 * Mentions of organizations, people and assets on jots and tasks, with
 * a recency bonus so something used yesterday ranks above something
 * used often a year ago.
 * @param {{
 *   jots?: Record<string, { org?: string|null, people?: string[], assets?: string[], at?: string }>,
 *   tasks?: Record<string, { org?: string|null, person?: string|null, asset?: string|null }>
 * }} src
 * @param {Date} [now]
 * @returns {Map<string, number>} keys like `org:abc`, `person:xyz`, `asset:1`
 */
export function usageScores(src, now = new Date()) {
	const scores = new Map();
	/** @param {string} kind @param {string|null|undefined} id @param {number} n */
	const bump = (kind, id, n) => {
		if (!id) return;
		const k = `${kind}:${id}`;
		scores.set(k, (scores.get(k) ?? 0) + n);
	};
	const t0 = now.getTime();
	for (const j of Object.values(src.jots ?? {})) {
		let recency = 1;
		if (j.at) {
			const t = new Date(String(j.at).replace(' ', 'T')).getTime();
			if (Number.isFinite(t)) {
				const days = Math.max(0, (t0 - t) / 86400000);
				recency = 8 / (1 + days);
			}
		}
		bump('org', j.org, recency);
		for (const p of j.people ?? []) bump('person', p, recency);
		for (const a of j.assets ?? []) bump('asset', a, recency);
	}
	for (const t of Object.values(src.tasks ?? {})) {
		bump('org', t.org, 1);
		bump('person', t.person, 1);
		bump('asset', t.asset, 1);
	}
	return scores;
}

/**
 * A short list of quick picks, then the rest for "More" or search.
 * Selected ids are always shown, even when they would not otherwise
 * make the cut. `inFocus` is "tied to the chosen sphere (or org)".
 * @param {{
 *   ids: string[],
 *   selected?: string[],
 *   inFocus?: (id: string) => boolean,
 *   scores?: Map<string, number>,
 *   kind: 'org'|'person'|'asset',
 *   limit?: number
 * }} opt
 * @returns {{ shown: string[], rest: string[] }}
 */
export function splitPicks(opt) {
	const ids = opt.ids;
	const selected = (opt.selected ?? []).filter((id) => ids.includes(id));
	const inFocus = opt.inFocus ?? (() => true);
	const scores = opt.scores ?? new Map();
	const limit = opt.limit ?? QUICK_LIMIT;
	const scoreOf = (/** @type {string} */ id) => scores.get(`${opt.kind}:${id}`) ?? 0;
	const byScore = (/** @type {string} */ a, /** @type {string} */ b) => scoreOf(b) - scoreOf(a) || ids.indexOf(a) - ids.indexOf(b);
	const sel = [...selected];
	const focused = ids.filter((id) => inFocus(id) && !sel.includes(id)).sort(byScore);
	const outside = ids.filter((id) => !inFocus(id) && !sel.includes(id)).sort(byScore);
	const head = [...sel, ...focused];
	const shown = head.slice(0, Math.max(limit, sel.length));
	const rest = [...head.slice(shown.length), ...outside];
	return { shown, rest };
}

/** @param {unknown} phone */
export function normalizePhone(phone) {
	const s = String(phone ?? '').trim();
	if (!s || s === '—') return '';
	const n = s.replace(/[^\d+]/g, '');
	if (n.replace(/\+/g, '').length < 3) return '';
	return n;
}

/** @param {unknown} phone */
export function telHref(phone) {
	const n = normalizePhone(phone);
	return n ? `tel:${n}` : '';
}

/** @param {unknown} phone */
export function smsHref(phone) {
	const n = normalizePhone(phone);
	return n ? `sms:${n}` : '';
}

/** @param {unknown} email */
export function mailHref(email) {
	const e = String(email ?? '').trim();
	if (!e || e === '—') return '';
	if (!e.includes('@')) return '';
	return `mailto:${e}`;
}

/**
 * The "Build <Sphere>" endeavor to attach to a new task, when one already
 * exists. Never returns an endeavor on a different organization than the
 * one already picked, so the default does not move the task.
 * @param {Record<string, { name?: string, org?: string, sphere?: string|null }>} endeavors
 * @param {{ org?: string, sphere?: string, sphereName?: string }} [opt]
 */
export function findBuildEndeavor(endeavors, opt = {}) {
	const org = opt.org ?? '';
	const sphere = opt.sphere ?? '';
	const want = opt.sphereName ? buildEndeavorName(opt.sphereName) : '';
	const same = (/** @type {string} */ a, /** @type {string} */ b) =>
		String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
	/** @param {{ name?: string, sphere?: string|null }} e */
	const match = (e) => (sphere && e.sphere === sphere) || (want && same(e.name ?? '', want));
	const entries = Object.entries(endeavors);
	if (org) {
		const hit = entries.find(([, e]) => e.org === org && match(e));
		return hit ? hit[0] : '';
	}
	const hit = entries.find(([, e]) => match(e));
	return hit ? hit[0] : '';
}

/**
 * The compact Task It screen, carrying what Sphere It already picked.
 * @param {{ text: string, org?: string|null, people?: string[], assets?: string[], sphere?: string|null }} jot
 * @param {string} id
 */
export function taskItHref(jot, id) {
	const params = new URLSearchParams({ name: jot.text, jot: id });
	if (jot.org) params.set('org', jot.org);
	if (jot.people?.length) params.set('who', jot.people.join(','));
	if (jot.assets?.length) params.set('asset', jot.assets.join(','));
	if (jot.sphere) params.set('sphere', jot.sphere);
	return `/work/tasks/new?${params}`;
}
