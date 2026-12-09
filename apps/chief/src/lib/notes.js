/**
 * Notes: the outline's rules for keeping itself (the lines themselves are
 * in outline.svelte.js).
 *
 * A signed-in account keeps its notes in the `notes` collection (wave 29):
 * one row per account, holding the whole outline as a list of lines. Every
 * device also keeps a copy and the version it last saw on the server (its
 * "base"), so two devices that both changed the outline are joined line by
 * line (mergeNotes) instead of one overwriting the other, and a device
 * that is offline simply keeps its copy and sends it when it can.
 *
 * The sample (nobody signed in) stays on the device, as before.
 */
import { alreadySaved, isNetwork } from './outbox.js';

/** @typedef {{ id: string, text: string, depth: number }} Line */

/** Where notes lived on a device before they had a database (and where the sample still does). */
export const LEGACY_KEY = 'azbolt.chief.notes';

/** The sample outline: text and depth only; the screen gives the lines their ids. @type {[string, number][]} */
export const SAMPLE = [
	['Storage build-out', 0],
	['Walk the site before Friday', 1],
	['Ask who has the access code', 2],
	['Decide on shelving depth', 1],
	['Questions for the next meeting', 0],
	['Who goes on the visit', 1]
];

/**
 * Only well-formed lines, whatever was stored or sent.
 * @param {any} raw
 * @returns {Line[]}
 */
export function cleanLines(raw) {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter((n) => n && typeof n.id === 'string' && n.id && typeof n.text === 'string')
		.map((n) => ({
			id: n.id,
			text: n.text,
			depth: Math.max(0, Math.min(30, Math.floor(Number(n.depth) || 0)))
		}));
}

/** @param {Line} a @param {Line} b */
const same = (a, b) => a.text === b.text && a.depth === b.depth;

/** True when the two outlines are the same lines in the same order. @param {Line[]} a @param {Line[]} b */
export function sameLines(a, b) {
	return a.length === b.length && a.every((n, i) => n.id === b[i].id && same(n, b[i]));
}

/** True for no lines, or only empty ones. @param {Line[]} lines */
export const isBlank = (lines) => lines.every((n) => !n.text.trim());

/** True when these are the sample outline, untouched. @param {Line[]} lines */
export const isSample = (lines) =>
	lines.length === SAMPLE.length &&
	lines.every((n, i) => n.text === SAMPLE[i][0] && n.depth === SAMPLE[i][1]);

/**
 * Joins this device's outline with the server's, each having started from
 * `base` (the server's outline when this device last synced).
 *
 *  - nothing changed on the device: the server's outline;
 *  - nothing changed on the server: the device's (so a move or a reorder holds);
 *  - both changed: the server's order, a line edited here keeps the
 *    device's text and level, a line added here is kept (after the line it
 *    followed), a line deleted on one side stays deleted unless the other
 *    side edited it since.
 *
 * @param {Line[]} base @param {Line[]} local @param {Line[]} server
 * @returns {Line[]}
 */
export function mergeNotes(base, local, server) {
	if (sameLines(local, base)) return server;
	if (sameLines(server, base)) return local;
	const inBase = new Map(base.map((n) => [n.id, n]));
	const inLocal = new Map(local.map((n) => [n.id, n]));
	const inServer = new Map(server.map((n) => [n.id, n]));
	/** @type {Line[]} */
	const out = [];
	for (const s of server) {
		const l = inLocal.get(s.id);
		const b = inBase.get(s.id);
		if (l) out.push(b && !same(b, l) ? l : s);
		else if (!b || !same(b, s)) out.push(s); // new elsewhere, or edited there after this device deleted it
	}
	local.forEach((l, i) => {
		if (inServer.has(l.id)) return;
		const b = inBase.get(l.id);
		// Deleted on the server: kept only if it was edited here since.
		if (b && same(b, l)) return;
		// Where it goes: right after the nearest line before it that survived.
		let at = 0;
		for (let k = i - 1; k >= 0; k--) {
			const p = out.findIndex((n) => n.id === local[k].id);
			if (p >= 0) {
				at = p + 1;
				break;
			}
		}
		out.splice(at, 0, l);
	});
	return out;
}

/* ── What a device keeps ─────────────────────────────────────────────── */

/** @param {string} account */
const deviceKey = (account) => `chief.notes.v1:${account}`;

/**
 * @typedef {{ lines: Line[], base: Line[] }} Device
 *   `lines` is the outline as it is on this device; `base` is what the
 *   server held when they last agreed. They differ while a change waits to go up.
 */

/**
 * @param {string} account
 * @param {Pick<Storage, 'getItem'>} [storage]
 * @returns {Device|null}
 */
export function readDevice(account, storage = localStorage) {
	if (!account) return null;
	try {
		const raw = JSON.parse(storage.getItem(deviceKey(account)) ?? 'null');
		if (!raw || typeof raw !== 'object') return null;
		return { lines: cleanLines(raw.lines), base: cleanLines(raw.base) };
	} catch {
		return null;
	}
}

/**
 * @param {string} account @param {Partial<Device>} part
 * @param {Pick<Storage, 'getItem'|'setItem'>} [storage]
 */
export function writeDevice(account, part, storage = localStorage) {
	if (!account) return;
	try {
		const cur = readDevice(account, storage) ?? { lines: [], base: [] };
		storage.setItem(deviceKey(account), JSON.stringify({ ...cur, ...part }));
	} catch {
		// A device that cannot store has nothing to keep; the server copy still goes up.
	}
}

/** Notes saved in this browser before they had a database, or the sample's. @returns {Line[]} */
export function readLegacy(storage = localStorage) {
	try {
		return cleanLines(JSON.parse(storage.getItem(LEGACY_KEY) ?? 'null'));
	} catch {
		return [];
	}
}

/** @param {Line[]} lines */
export function writeLegacy(lines, storage = localStorage) {
	try {
		storage.setItem(LEGACY_KEY, JSON.stringify(lines));
	} catch {
		// private window: nothing to keep it in
	}
}

export function clearLegacy(storage = localStorage) {
	try {
		storage.removeItem(LEGACY_KEY);
	} catch {
		// nothing to clear
	}
}

/* ── Syncing ─────────────────────────────────────────────────────────── */

/**
 * @typedef {{
 *   get: () => Promise<{ id: string, lines: Line[] }|null>,
 *   create: (lines: Line[]) => Promise<{ id: string, lines: Line[] }>,
 *   update: (id: string, lines: Line[]) => Promise<{ id: string, lines: Line[] }>
 * }} NotesApi
 */

/**
 * Brings this device and the server together, once: reads the server's
 * outline, joins it with `lines`, writes the join back if the server's
 * copy was behind, and remembers it as the new base.
 *
 * 'saved' (lines = what both now hold), 'offline' (nothing answered; the
 * device keeps its copy), 'unavailable' (the server has no notes
 * collection yet: wave 29 not applied), or 'refused' (the server said no).
 *
 * @param {{ account: string, lines: Line[], api: NotesApi, storage?: Pick<Storage, 'getItem'|'setItem'> }} p
 * @returns {Promise<{ state: 'saved', lines: Line[] } | { state: 'offline'|'unavailable' } | { state: 'refused', error: string }>}
 */
export async function syncNotes({ account, lines, api, storage = localStorage }) {
	const base = readDevice(account, storage)?.base ?? [];
	// A fresh device's one empty line is not a note: it must not be added to what is already saved.
	const local = isBlank(lines) && !base.length ? [] : lines;
	try {
		for (let tries = 0; tries < 2; tries++) {
			const server = await api.get();
			if (!server) {
				if (isBlank(local)) return { state: 'saved', lines: [] };
				try {
					const row = await api.create(local);
					writeDevice(account, { base: row.lines }, storage);
					return { state: 'saved', lines: row.lines };
				} catch (/** @type {any} */ e) {
					// Another device made the row first: read it and join.
					if (alreadySaved(e)) continue;
					throw e;
				}
			}
			const merged = mergeNotes(base, local, server.lines);
			let kept = server.lines;
			if (!sameLines(merged, server.lines)) kept = (await api.update(server.id, merged)).lines;
			writeDevice(account, { base: kept }, storage);
			return { state: 'saved', lines: kept };
		}
		return { state: 'refused', error: 'Two devices saved at once. It will be tried again.' };
	} catch (/** @type {any} */ e) {
		if (e?.status === 404) return { state: 'unavailable' };
		if (isNetwork(e)) return { state: 'offline' };
		return { state: 'refused', error: String(e?.message ?? 'The server would not take it.') };
	}
}
