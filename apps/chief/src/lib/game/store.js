/**
 * Kingdom Trail — where a run is kept.
 *
 * Always on this device (browser storage). Signed in, and once wave 25 is
 * applied, also in the account's `game_runs`, so the same run opens on the
 * phone and the computer. Whichever copy was saved last wins. If the
 * server does not have the collection yet, or cannot be reached, the game
 * carries on with the device copy and tries again on the next save.
 *
 * Nothing here reads or writes real records.
 */
import { myId, pb } from '../pb.js';
import { status } from '../state.svelte.js';

const KEY = 'chief.game.run.v1';
const REMOTE = 'chief.game.remote.v1';

/** @typedef {import('./engine.js').Run & { savedAt?: number }} Kept */

/** The account row this device's run is saved in: { seed, id }. */
let remote = /** @type {{ seed: number, id: string }|null} */ (null);
try {
	remote = JSON.parse(localStorage.getItem(REMOTE) ?? 'null');
} catch {
	remote = null;
}
/** @param {{ seed: number, id: string }|null} r */
function setRemote(r) {
	remote = r;
	try {
		if (r) localStorage.setItem(REMOTE, JSON.stringify(r));
		else localStorage.removeItem(REMOTE);
	} catch {
		// fine
	}
}
/** @param {Kept} run */
const remoteIdOf = (run) => (remote && remote.seed === run.seed ? remote.id : '');

/** @returns {Kept|null} */
export function readLocal() {
	try {
		const t = localStorage.getItem(KEY);
		return t ? JSON.parse(t) : null;
	} catch {
		return null;
	}
}

/** @param {Kept|null} run */
function writeLocal(run) {
	try {
		if (run) localStorage.setItem(KEY, JSON.stringify(run));
		else localStorage.removeItem(KEY);
	} catch {
		// Private browsing: the run lasts while the page is open.
	}
}

const online = () => status.source === 'live' && Boolean(myId());

/**
 * The run to open: the newer of the device copy and the account's latest.
 * @returns {Promise<Kept|null>}
 */
export async function loadRun() {
	const local = readLocal();
	if (!online()) return local;
	try {
		const list = await pb.collection('game_runs').getList(1, 1, { sort: '-updated', filter: 'ended = false' });
		const row = list.items[0];
		if (!row?.data) return local;
		/** @type {Kept} */
		const there = row.data;
		if (!local || (there.savedAt ?? 0) > (local.savedAt ?? 0)) {
			writeLocal(there);
			setRemote({ seed: there.seed, id: row.id });
			return there;
		}
		if (local.seed === there.seed) setRemote({ seed: there.seed, id: row.id });
		return local;
	} catch {
		// No game_runs yet (wave 25 not applied) or offline: the device copy.
		return local;
	}
}

let timer = /** @type {ReturnType<typeof setTimeout>|null} */ (null);

/**
 * Keeps the run: on the device at once, and in the account a moment later
 * (several quick moves are sent as one save).
 * @param {Kept|null} run a plain copy, not a live state object
 * @returns {void}
 */
export function saveRun(run) {
	if (run) run.savedAt = Date.now();
	writeLocal(run);
	if (!run || !online()) return;
	if (timer) clearTimeout(timer);
	timer = setTimeout(() => void push(run), 800);
}

/** @param {Kept} run */
async function push(run) {
	const fields = { owner: myId(), start: run.start, season: run.season, ended: run.ended, data: run };
	const id = remoteIdOf(run);
	try {
		if (id) await pb.collection('game_runs').update(id, fields);
		else {
			const row = await pb.collection('game_runs').create(fields);
			setRemote({ seed: run.seed, id: row.id });
		}
	} catch (/** @type {any} */ e) {
		// The row was deleted elsewhere: start a fresh one next time.
		if (e?.status === 404 && id) setRemote(null);
		// Otherwise (no collection yet, offline) the device copy stands.
	}
}

/**
 * Forgets the current run here. The account's copy is marked ended, not
 * deleted, so a finished run's Journal is not lost.
 * @param {Kept|null} run
 */
export async function forgetRun(run) {
	writeLocal(null);
	const id = run ? remoteIdOf(run) : '';
	setRemote(null);
	if (!id || !online()) return;
	try {
		await pb.collection('game_runs').update(id, { ended: true });
	} catch {
		// nothing to mark
	}
}
