import { ENDEAVORS, PEOPLE, REPORTING, TASKS, UNSPHERED } from './data.js';
import { SAMPLE_OVERLAPS } from './focus.js';
import { SPHERES } from './spheres.js';

/**
 * The focused sphere is remembered per account in localStorage, so it
 * survives closing the app and one account's focus never leaks into
 * another's. The sample (nobody signed in) has its own key.
 */
let sphereAccount = '';

/** @param {string} [account] */
export const sphereStoreKey = (account = sphereAccount) => `chief.sphere.${account || 'guest'}`;

/**
 * @param {string} [account]
 * @returns {string}
 */
export function readStoredSphere(account = sphereAccount) {
	if (typeof localStorage === 'undefined') return 'all';
	try {
		const v = localStorage.getItem(sphereStoreKey(account));
		return v && typeof v === 'string' ? v : 'all';
	} catch {
		return 'all';
	}
}

/** Keep the focused sphere across reloads, so the header does not snap back. */
/** @param {string} key */
export function setSphere(key) {
	const next = key || 'all';
	shell.sphere = next;
	if (typeof localStorage === 'undefined') return;
	try {
		if (next === 'all') localStorage.removeItem(sphereStoreKey());
		else localStorage.setItem(sphereStoreKey(), next);
	} catch {
		/* private mode */
	}
}

/**
 * Whose focus the switcher reads and writes. Called by live.js once it
 * knows which account (or the sample) is on screen.
 * @param {string} account the user id, or '' for the sample
 */
export function useSphereAccount(account) {
	sphereAccount = account || '';
	shell.sphere = readStoredSphere();
}

/** Active sphere. Set by the sphere switcher (SH1). 'all' is every sphere at once. */
export const shell = $state({
	sphere: readStoredSphere(),
	/**
	 * The Chief's spheres, as keys ('all' not included). The built-in
	 * seven until an account's own sphere records have loaded (live.js).
	 * @type {string[]}
	 */
	spheres: Object.keys(SPHERES).filter((k) => k !== 'all'),
	/**
	 * Sub-spheres: child key → parent key (Yard → Household). Empty for
	 * the sample.
	 * @type {Record<string, string>}
	 */
	sphereParents: /** @type {Record<string, string>} */ ({}),
	/**
	 * How close each pair of spheres is, set by the Chief on the switcher
	 * (decision 10). A live pair carries its row id.
	 * @type {(import('./focus.js').Overlap & { id?: string })[]}
	 */
	overlaps: SAMPLE_OVERLAPS.map((o) => ({ ...o }))
});

/**
 * The sample's tasks, endeavors, jots, reporting links and people, as
 * fresh copies.
 * @returns {Work}
 */
export function sampleWork() {
	return {
		tasks: structuredClone(TASKS),
		endeavors: structuredClone(ENDEAVORS),
		milestones: {},
		jots: Object.fromEntries(
			Object.entries(UNSPHERED).map(([id, j]) => [
				id,
				{ text: j.text, stage: /** @type {const} */ ('thrown'), org: null, people: [], assets: [], task: null, thrown: j.thrown, at: '' }
			])
		),
		reporting: structuredClone(REPORTING),
		people: Object.fromEntries(
			Object.entries(PEOPLE).map(([id, p]) => [
				id,
				{
					name: p.name,
					spheres: p.spheres ?? [],
					email: p.email && p.email !== '—' ? p.email : '',
					phone: p.phone ?? ''
				}
			])
		),
		// The sample has no jot placement rules of its own; those screens
		// show the design placeholders instead (decision 28).
		rules: /** @type {Record<string, import('./jotrules.js').Rule>} */ ({}),
		decisions: /** @type {Record<string, import('./jotrules.js').Decision>} */ ({}),
		// Standing must / must-not Rules (liferules.js). Empty in the sample.
		lifeRules: /** @type {Record<string, import('./liferules.js').LifeRule>} */ ({}),
		// Business plans (plans.js). Empty in the sample.
		plans: /** @type {Record<string, import('./plans.js').Plan>} */ ({})
	};
}

/**
 * @typedef {{
 *   tasks: Record<string, import('./tasks.js').Task>,
 *   endeavors: Record<string, import('./tasks.js').Endeavor>,
 *   milestones: Record<string, import('./tasks.js').Milestone>,
 *   jots: Record<string, import('./rows.js').Jot>,
 *   reporting: Record<string, import('./rows.js').Report>,
 *   people: Record<string, { name: string, spheres?: string[], email?: string, phone?: string, friendship?: number|null, stage?: string, role?: string, relationship?: string }>,
 *   rules: Record<string, import('./jotrules.js').Rule>,
 *   decisions: Record<string, import('./jotrules.js').Decision>,
 *   lifeRules: Record<string, import('./liferules.js').LifeRule>,
 *   plans: Record<string, import('./plans.js').Plan>
 * }} Work
 */

/**
 * What the Work, Jot and Structure screens show: the account's own once
 * loaded (live.js), otherwise copies of the sample, so a change made on
 * one screen shows on every other one alike.
 * @type {Work}
 */
export const work = $state(sampleWork());

/**
 * Where the records on screen came from, and the last write that failed.
 * `version` goes up each time the records are loaded again, so the
 * layout can redraw every screen from them.
 *
 * `problem` is set when someone signed in cannot be shown their records:
 * 'unreachable' (the server did not answer or refused the read) or
 * 'expired' (the session ended). The layout then shows that, with a way
 * on, instead of any screen; the sample is never shown in their place.
 * `stale` is set when a reload fails after your records were already on
 * screen: they stay where they are (with a note and a way to try again)
 * rather than the screen being swapped away mid-task.
 * @type {{ source: 'live'|'anon'|'fixture', problem: ''|'unreachable'|'expired', stale: boolean, version: number, error: string, blocked: import('./remove.js').UsageItem[] }}
 */
export const status = $state({
	source: 'fixture',
	problem: '',
	stale: false,
	version: 0,
	error: '',
	/** @type {import('./remove.js').UsageItem[]} */
	blocked: []
});
