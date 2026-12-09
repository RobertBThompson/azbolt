import { beforeEach, describe, expect, it } from 'vitest';
import {
	LEGACY_KEY,
	SAMPLE,
	cleanLines,
	clearLegacy,
	isBlank,
	isSample,
	mergeNotes,
	readDevice,
	readLegacy,
	sameLines,
	syncNotes,
	writeDevice,
	writeLegacy
} from './notes.js';

/** A small stand-in for the browser's storage. */
const store = new Map();
const storage = {
	getItem: (/** @type {string} */ k) => store.get(k) ?? null,
	setItem: (/** @type {string} */ k, /** @type {string} */ v) => store.set(k, v),
	removeItem: (/** @type {string} */ k) => store.delete(k)
};
globalThis.localStorage = /** @type {any} */ (storage);

/** @param {string} id @param {string} [text] @param {number} [depth] */
const L = (id, text = id, depth = 0) => ({ id, text, depth });
const ids = (/** @type {{ id: string }[]} */ l) => l.map((n) => n.id);

/** A server with one row, and a switch to cut the network. */
function fakeServer(/** @type {any[]|null} */ start = null) {
	/** @type {{ id: string, lines: any[] }|null} */
	let row = start ? { id: 'row1', lines: start } : null;
	const s = {
		down: false,
		missing: false,
		writes: 0,
		get row() {
			return row;
		},
		/** @type {import('./notes.js').NotesApi} */
		api: {
			async get() {
				if (s.missing) throw { status: 404 };
				if (s.down) throw { status: 0 };
				return row;
			},
			async create(lines) {
				if (s.down) throw { status: 0 };
				if (row)
					throw { status: 400, response: { data: { owner: { code: 'validation_not_unique' } } } };
				s.writes++;
				row = { id: 'row1', lines };
				return row;
			},
			async update(id, lines) {
				if (s.down) throw { status: 0 };
				s.writes++;
				row = { id, lines };
				return row;
			}
		}
	};
	return s;
}

describe('cleanLines', () => {
	it('keeps only well-formed lines and bounds depth', () => {
		expect(cleanLines('x')).toEqual([]);
		expect(
			cleanLines([
				{ id: 'a', text: 'one', depth: 2 },
				{ id: '', text: 'x', depth: 0 },
				{ text: 'no id' },
				{ id: 'b', text: 'two', depth: -3 },
				null
			])
		).toEqual([L('a', 'one', 2), L('b', 'two', 0)]);
	});
	it('knows blank and sample outlines', () => {
		expect(isBlank([L('a', '  ')])).toBe(true);
		expect(isBlank([L('a', 'x')])).toBe(false);
		expect(isSample(SAMPLE.map(([t, d], i) => L('s' + i, t, d)))).toBe(true);
		expect(isSample([L('a', 'Storage build-out')])).toBe(false);
	});
});

describe('mergeNotes', () => {
	const base = [L('a'), L('b'), L('c')];

	it('takes the server when nothing changed here, and this device when nothing changed there', () => {
		const server = [L('a'), L('b'), L('c'), L('d')];
		expect(mergeNotes(base, base, server)).toBe(server);
		const local = [L('c'), L('a'), L('b')]; // reordered here
		expect(mergeNotes(base, local, base)).toBe(local);
	});

	it('keeps a line added on each side', () => {
		const local = [L('a'), L('b'), L('x'), L('c')];
		const server = [L('a'), L('b'), L('c'), L('y')];
		expect(ids(mergeNotes(base, local, server))).toEqual(['a', 'b', 'x', 'c', 'y']);
	});

	it('keeps the text edited here over the server copy, and the server edits elsewhere', () => {
		const local = [L('a', 'A here'), L('b'), L('c')];
		const server = [L('a'), L('b', 'B there'), L('c')];
		const out = mergeNotes(base, local, server);
		expect(out.map((n) => n.text)).toEqual(['A here', 'B there', 'c']);
	});

	it('carries indent changes as edits', () => {
		const local = [L('a'), L('b', 'b', 1), L('c')];
		const server = [L('a'), L('b'), L('c'), L('d')];
		expect(mergeNotes(base, local, server).map((n) => n.depth)).toEqual([0, 1, 0, 0]);
	});

	it('a delete on either side holds unless the other side edited the line', () => {
		// deleted here, untouched there: gone
		expect(ids(mergeNotes(base, [L('a'), L('c')], [L('a'), L('b'), L('c'), L('d')]))).toEqual([
			'a',
			'c',
			'd'
		]);
		// deleted there, untouched here: gone
		expect(ids(mergeNotes(base, [L('a'), L('b'), L('c'), L('x')], [L('a'), L('c')]))).toEqual([
			'a',
			'c',
			'x'
		]);
		// deleted there, edited here: kept
		expect(
			ids(mergeNotes(base, [L('a'), L('b', 'edited'), L('c'), L('x')], [L('a'), L('c')]))
		).toEqual(['a', 'b', 'c', 'x']);
		// deleted here, edited there: kept
		expect(
			ids(mergeNotes(base, [L('a'), L('c'), L('x')], [L('a'), L('b', 'edited'), L('c')]))
		).toEqual(['a', 'b', 'c', 'x']);
	});

	it('puts a new first line first', () => {
		expect(ids(mergeNotes(base, [L('n'), ...base], [...base, L('d')]))).toEqual([
			'n',
			'a',
			'b',
			'c',
			'd'
		]);
	});

	it('never loses a line this device added', () => {
		const local = [L('p'), L('q')];
		const out = mergeNotes([], local, [L('s')]);
		expect(ids(out).sort()).toEqual(['p', 'q', 's']);
	});
});

describe('device copies', () => {
	beforeEach(() => store.clear());

	it('keeps lines and base per account', () => {
		writeDevice('u1', { lines: [L('a')] });
		writeDevice('u1', { base: [L('a')] });
		writeDevice('u2', { lines: [L('z')] });
		expect(readDevice('u1')).toEqual({ lines: [L('a')], base: [L('a')] });
		expect(readDevice('u2')?.lines).toEqual([L('z')]);
		expect(readDevice('')).toBeNull();
		expect(readDevice('nobody')).toBeNull();
	});

	it('reads and clears the notes kept before there was a database', () => {
		expect(readLegacy()).toEqual([]);
		writeLegacy([L('a', 'old note')]);
		expect(store.has(LEGACY_KEY)).toBe(true);
		expect(readLegacy()).toEqual([L('a', 'old note')]);
		clearLegacy();
		expect(readLegacy()).toEqual([]);
	});

	it('a damaged copy reads as none', () => {
		store.set('chief.notes.v1:u1', '{not json');
		expect(readDevice('u1')).toBeNull();
		store.set(LEGACY_KEY, '{not json');
		expect(readLegacy()).toEqual([]);
	});
});

describe('syncNotes', () => {
	beforeEach(() => store.clear());

	it('makes the account its row the first time (the notes already on the device go up)', async () => {
		const server = fakeServer();
		const lines = [L('a', 'from this device'), L('b', 'second', 1)];
		const r = await syncNotes({ account: 'u1', lines, api: server.api, storage });
		expect(r).toEqual({ state: 'saved', lines });
		expect(server.row?.lines).toEqual(lines);
		expect(readDevice('u1')?.base).toEqual(lines);
	});

	it('does not make a row from one empty line, nor add it to saved notes', async () => {
		const empty = fakeServer();
		expect(
			(await syncNotes({ account: 'u1', lines: [L('x', '')], api: empty.api, storage })).state
		).toBe('saved');
		expect(empty.row).toBeNull();
		const full = fakeServer([L('a', 'kept')]);
		const r = await syncNotes({ account: 'u1', lines: [L('x', '')], api: full.api, storage });
		expect(r).toEqual({ state: 'saved', lines: [L('a', 'kept')] });
		expect(full.writes).toBe(0);
	});

	it('writes nothing when both sides already agree', async () => {
		const server = fakeServer([L('a')]);
		await syncNotes({ account: 'u1', lines: [L('a')], api: server.api, storage });
		await syncNotes({ account: 'u1', lines: [L('a')], api: server.api, storage });
		expect(server.writes).toBe(0);
	});

	it('an offline device keeps its copy and sends it when back online', async () => {
		const server = fakeServer([L('a')]);
		await syncNotes({ account: 'u1', lines: [L('a')], api: server.api, storage });
		const typed = [L('a'), L('b', 'typed on the train')];
		server.down = true;
		expect(await syncNotes({ account: 'u1', lines: typed, api: server.api, storage })).toEqual({
			state: 'offline'
		});
		expect(server.row?.lines).toEqual([L('a')]);
		server.down = false;
		const r = await syncNotes({ account: 'u1', lines: typed, api: server.api, storage });
		expect(r).toEqual({ state: 'saved', lines: typed });
		expect(server.row?.lines).toEqual(typed);
	});

	it('two devices that both typed end up with both', async () => {
		const server = fakeServer();
		const phone = [L('a', 'start')];
		await syncNotes({ account: 'phone', lines: phone, api: server.api, storage });
		await syncNotes({ account: 'laptop', lines: [L('x', '')], api: server.api, storage }); // laptop takes it in
		const onPhone = [...phone, L('p', 'phone line')];
		const onLaptop = [L('a', 'start'), L('l', 'laptop line')];
		const first = await syncNotes({ account: 'phone', lines: onPhone, api: server.api, storage });
		const second = await syncNotes({
			account: 'laptop',
			lines: onLaptop,
			api: server.api,
			storage
		});
		expect(first.state).toBe('saved');
		expect(second.state === 'saved' && ids(second.lines).sort()).toEqual(['a', 'l', 'p']);
		expect(ids(server.row?.lines ?? []).sort()).toEqual(['a', 'l', 'p']);
	});

	it('joins when another device made the row first', async () => {
		const server = fakeServer();
		const get = server.api.get;
		let first = true;
		server.api.get = async () => {
			if (first) {
				first = false;
				return null; // looked before the other device saved
			}
			return get();
		};
		await server.api.create([L('s', 'theirs')]);
		const r = await syncNotes({ account: 'u1', lines: [L('m', 'mine')], api: server.api, storage });
		expect(r.state === 'saved' && ids(r.lines).sort()).toEqual(['m', 's']);
	});

	it('says so when the server has no notes collection yet, or refuses', async () => {
		const server = fakeServer();
		server.missing = true;
		expect(await syncNotes({ account: 'u1', lines: [L('a')], api: server.api, storage })).toEqual({
			state: 'unavailable'
		});
		server.missing = false;
		server.api.get = async () => {
			throw { status: 400, message: 'nope' };
		};
		expect(await syncNotes({ account: 'u1', lines: [L('a')], api: server.api, storage })).toEqual({
			state: 'refused',
			error: 'nope'
		});
	});

	it('sameLines compares ids, text and level', () => {
		expect(sameLines([L('a')], [L('a')])).toBe(true);
		expect(sameLines([L('a')], [L('a', 'a', 1)])).toBe(false);
		expect(sameLines([L('a')], [L('b')])).toBe(false);
	});
});
