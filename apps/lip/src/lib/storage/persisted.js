/**
 * What LIP keeps in this browser between visits: your quiz position, saved
 * entities, QC verdicts, Act pledges and Act participation. Private by
 * default — nothing here is sent anywhere.
 *
 * Everything read back is re-validated, so a half-written or hand-edited
 * value cannot place a dot, record a bogus verdict, or join a campaign
 * whose gate is closed. A stored pledge never becomes a join.
 */
import { VERDICTS } from '../data/seed.js';
import { revalidateAct } from '../logic/gate.js';

export const STORAGE_KEY = 'lip.state.v2';

/**
 * @typedef {object} Persisted
 * @property {{ fiscal: number, social: number } | null} user
 * @property {Record<string, boolean>} saved
 * @property {Record<string, string>} verdicts   QC item index → verdict
 * @property {Record<string, boolean>} pledged   campaign index → true (non-binding)
 * @property {Record<string, boolean>} joined    campaign index → true
 */

/** @returns {Persisted} */
export function emptyPersisted() {
	return { user: null, saved: {}, verdicts: {}, pledged: {}, joined: {} };
}

/**
 * @param {unknown} raw
 * @param {{ entityIds: string[], qcCount: number, campaigns: { evidence: number, evidenceBar: number, joined: number, joinBar: number }[] }} ctx
 * @returns {Persisted}
 */
export function sanitize(raw, ctx) {
	const out = emptyPersisted();
	if (!raw || typeof raw !== 'object') return out;
	const r = /** @type {Record<string, any>} */ (raw);
	const u = r.user;
	if (u && Number.isFinite(u.fiscal) && Number.isFinite(u.social) && Math.abs(u.fiscal) <= 100 && Math.abs(u.social) <= 100) {
		out.user = { fiscal: u.fiscal, social: u.social };
	}
	if (r.saved && typeof r.saved === 'object') {
		for (const id of Object.keys(r.saved)) if (r.saved[id] === true && ctx.entityIds.includes(id)) out.saved[id] = true;
	}
	if (r.verdicts && typeof r.verdicts === 'object') {
		for (const k of Object.keys(r.verdicts)) {
			const i = Number(k);
			const v = r.verdicts[k];
			if (Number.isInteger(i) && i >= 0 && i < ctx.qcCount && /** @type {readonly string[]} */ (VERDICTS).includes(v)) out.verdicts[k] = v;
		}
	}
	const act = revalidateAct(
		r.pledged && typeof r.pledged === 'object' ? r.pledged : {},
		r.joined && typeof r.joined === 'object' ? r.joined : {},
		ctx.campaigns
	);
	out.pledged = act.pledged;
	out.joined = act.joined;
	return out;
}

/**
 * localStorage throws in private windows and with site data blocked, so
 * every access is guarded.
 * @param {Storage | undefined} store
 * @returns {unknown}
 */
export function readRaw(store) {
	try {
		const s = store?.getItem(STORAGE_KEY);
		return s ? JSON.parse(s) : null;
	} catch {
		return null;
	}
}

/**
 * @param {Storage | undefined} store
 * @param {Persisted} value
 */
export function writeRaw(store, value) {
	try {
		store?.setItem(STORAGE_KEY, JSON.stringify(value));
	} catch {
		// Storage unavailable: the app still works for this session.
	}
}
