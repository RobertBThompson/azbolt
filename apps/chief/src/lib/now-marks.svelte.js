/**
 * Where Home's marks are kept: FRONT pins, a record's own place in its
 * lane, and its "Why now?" note (now.js).
 *
 * Always on this device, at once. Signed in, and once wave 26 is applied,
 * also in the account's `now_marks`, so FRONT is the same on the phone and
 * the computer; the account's copy wins when both exist. Marks made on a
 * device before wave 26 was applied are sent up the first time the
 * collection is there. If the server does not have it yet, or cannot be
 * reached, Home carries on with the device copy.
 *
 * A mark never touches the record it marks.
 */
import { myId, pb } from './pb.js';
import { status } from './state.svelte.js';

/** @typedef {import('./now.js').Mark} Mark */

/**
 * @type {{ marks: Record<string, Mark>, remote: 'unknown'|'ok'|'missing'|'offline', account: string }}
 *   `remote` says where the account's copy stands: 'missing' until wave
 *   26 is applied, 'offline' when it could not be reached.
 */
export const nowMarks = $state({ marks: {}, remote: 'unknown', account: '' });

/** Remote row ids, by mark key. */
let ids = /** @type {Record<string, string>} */ ({});

const online = () => status.source === 'live' && Boolean(pb.authStore.record?.id);
const accountNow = () => (online() ? String(pb.authStore.record?.id ?? '') : '');
/** @param {string} account */
const localKey = (account) => `chief.now.marks.v1:${account || 'sample'}`;

/** @param {Mark} m */
const isEmpty = (m) => !m.front && !m.reason && !m.rank;
/** @param {any} m @returns {Mark} */
const clean = (m) => ({
	front: Number(m?.front) > 0 ? Math.min(5, Math.round(Number(m.front))) : 0,
	reason: typeof m?.reason === 'string' ? m.reason.slice(0, 200) : '',
	rank: Number(m?.rank) ? Number(m.rank) : null
});

/** @param {string} account @returns {Record<string, Mark>} */
function readLocal(account) {
	try {
		const raw = JSON.parse(localStorage.getItem(localKey(account)) ?? '{}');
		/** @type {Record<string, Mark>} */
		const out = {};
		for (const [k, m] of Object.entries(raw ?? {})) {
			const c = clean(m);
			if (!isEmpty(c)) out[k] = c;
		}
		return out;
	} catch {
		return {};
	}
}

function writeLocal() {
	try {
		localStorage.setItem(localKey(nowMarks.account), JSON.stringify($state.snapshot(nowMarks.marks)));
	} catch {
		// Private browsing: the marks last while the page is open.
	}
}

/**
 * Reads the marks for whoever is on screen: the device copy at once,
 * then the account's.
 */
export async function loadMarks() {
	const account = accountNow();
	if (account !== nowMarks.account || nowMarks.remote === 'unknown') {
		ids = {};
		nowMarks.account = account;
		nowMarks.marks = readLocal(account);
	}
	if (!online()) {
		nowMarks.remote = 'unknown';
		return;
	}
	try {
		const rows = await pb.collection('now_marks').getFullList({ batch: 500 });
		/** @type {Record<string, Mark>} */
		const there = {};
		ids = {};
		for (const r of rows) {
			const k = `${r.kind}:${r.record}`;
			ids[k] = r.id;
			const c = clean(r);
			if (!isEmpty(c)) there[k] = c;
		}
		// Marks made here before the account had the collection go up once.
		const onlyHere = Object.keys(nowMarks.marks).filter((k) => !(k in there) && !ids[k]);
		nowMarks.marks = { ...Object.fromEntries(onlyHere.map((k) => [k, nowMarks.marks[k]])), ...there };
		nowMarks.remote = 'ok';
		writeLocal();
		for (const k of onlyHere) await push(k);
	} catch (/** @type {any} */ e) {
		nowMarks.remote = e?.status === 404 ? 'missing' : 'offline';
	}
}

/** Loads the marks unless they are already loaded for whoever is on screen. */
export function ensureMarks() {
	if (nowMarks.account === accountNow() && nowMarks.remote !== 'unknown') return;
	void loadMarks();
}

/**
 * Changes marks: here at once, in the account a moment later. Returns the
 * marks as they were, so the change can be undone with another setMarks.
 * @param {Record<string, Partial<Mark>>} changes
 * @returns {Record<string, Mark>}
 */
export function setMarks(changes) {
	/** @type {Record<string, Mark>} */
	const before = {};
	for (const [k, patch] of Object.entries(changes)) {
		const was = nowMarks.marks[k] ?? { front: 0, reason: '', rank: null };
		before[k] = { ...was };
		const next = clean({ ...was, ...patch });
		if (isEmpty(next)) delete nowMarks.marks[k];
		else nowMarks.marks[k] = next;
	}
	writeLocal();
	if (online() && nowMarks.remote !== 'missing') for (const k of Object.keys(changes)) void push(k);
	return before;
}

/** @param {string} k */
async function push(k) {
	const m = nowMarks.marks[k] ?? { front: 0, reason: '', rank: null };
	const [kind, record] = k.split(':');
	const fields = { front: m.front, rank: m.rank ?? 0, reason: m.reason };
	const col = pb.collection('now_marks');
	try {
		const id = ids[k];
		if (isEmpty(m)) {
			if (id) await col.delete(id);
			delete ids[k];
		} else if (id) await col.update(id, fields);
		else ids[k] = (await col.create({ owner: myId(), kind, record, ...fields })).id;
	} catch (/** @type {any} */ e) {
		if (e?.status === 404 && !ids[k]) nowMarks.remote = 'missing';
		else if (e?.status === 404) delete ids[k];
		// Otherwise (offline, a clash with another device) the device copy
		// stands; the next load takes the account's.
	}
}
