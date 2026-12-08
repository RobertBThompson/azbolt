/**
 * Bulk Edits staging (Homepage spec §8.1, §8.4). Pure.
 *
 * Records are loaded once into a snapshot: each one's cell texts and its
 * `updated` time. Edits are kept beside the snapshot, cell by cell, and
 * never touch it, so "what it was" is always known for the review and for
 * undo. Typing a cell back to what it was removes that edit. Nothing here
 * writes anything.
 */
import { cellText, readValue, shown } from './fields.js';

/**
 * @typedef {{ id: string, name: string, updated: string, cells: Record<string, string> }} Snap
 * @typedef {Record<string, Record<string, string>>} Edits  id → field → typed text
 * @typedef {{ id: string, name: string, field: import('./fields.js').Field, old: string, next: string, error: string }} Change
 */

/**
 * A snapshot of loaded rows for a kind's fields.
 * @param {import('./fields.js').Kind} kind
 * @param {Record<string, any>[]} rows
 * @param {(r: Record<string, any>) => Record<string, unknown>} [extra] values not on the row (an asset's value)
 * @returns {Record<string, Snap>}
 */
export function snapshot(kind, rows, extra = () => ({})) {
	/** @type {Record<string, Snap>} */
	const out = {};
	for (const r of rows) {
		const more = extra(r);
		/** @type {Record<string, string>} */
		const cells = {};
		for (const f of kind.fields) {
			const text = cellText(f, f.key in more ? more[f.key] : r[f.key]);
			// An empty stage reads as Now (wave 19), so it shows and compares as Now.
			cells[f.key] = f.stage && !text ? 'now' : text;
		}
		out[r.id] = { id: r.id, name: kind.nameOf(r) || '(no name)', updated: String(r.updated ?? ''), cells };
	}
	return out;
}

/**
 * Stages one cell. Back to what it was: the edit goes.
 * @param {Edits} edits
 * @param {Snap} snap
 * @param {string} field
 * @param {string} text
 * @returns {Edits}
 */
export function stageCell(edits, snap, field, text) {
	const mine = { ...(edits[snap.id] ?? {}) };
	if (text === snap.cells[field]) delete mine[field];
	else mine[field] = text;
	const next = { ...edits };
	if (Object.keys(mine).length) next[snap.id] = mine;
	else delete next[snap.id];
	return next;
}

/**
 * Stages the same text in one field of every selected record: a value to
 * set, or '' to clear it.
 * @param {Edits} edits
 * @param {Record<string, Snap>} snaps
 * @param {string[]} ids
 * @param {string} field
 * @param {string} text
 */
export function applyTo(edits, snaps, ids, field, text) {
	let out = edits;
	for (const id of ids) if (snaps[id]) out = stageCell(out, snaps[id], field, text);
	return out;
}

/** The text a cell shows now: its edit, or what it was. @param {Edits} edits @param {Snap} snap @param {string} field */
export const cellNow = (edits, snap, field) => edits[snap.id]?.[field] ?? snap.cells[field] ?? '';

/**
 * Every staged change, checked.
 * @param {import('./fields.js').Kind} kind
 * @param {Record<string, Snap>} snaps
 * @param {Edits} edits
 * @returns {Change[]}
 */
export function changesOf(kind, snaps, edits) {
	/** @type {Change[]} */
	const out = [];
	for (const [id, cells] of Object.entries(edits)) {
		const snap = snaps[id];
		if (!snap) continue;
		for (const [key, next] of Object.entries(cells)) {
			const field = kind.fields.find((f) => f.key === key);
			if (!field) continue;
			const read = readValue(field, next);
			out.push({ id, name: snap.name, field, old: snap.cells[key] ?? '', next, error: read.error ?? '' });
		}
	}
	return out;
}

/**
 * The review: what will change, on how many records, what blocks it, and
 * how many records move in or out of Now (past ten, one more yes).
 * @param {Change[]} changes
 */
export function reviewOf(changes) {
	const records = new Set(changes.map((c) => c.id));
	const invalid = changes.filter((c) => c.error);
	const stage = changes.filter((c) => c.field.stage && !c.error);
	const nowMoves = new Set(stage.filter((c) => (c.old || 'now') === 'now' || c.next === 'now').map((c) => c.id));
	return { count: changes.length, records: records.size, invalid, nowMoves: nowMoves.size, needsSecondYes: nowMoves.size > 10 };
}

/**
 * Old → new, in words, for one change.
 * @param {Change} c
 */
export const changeWords = (c) => `${shown(c.field, c.old)} → ${shown(c.field, c.next)}`;

/**
 * What to write for one record: the row patch, and an asset value for its
 * value log (null when the value is not changed).
 * @param {import('./fields.js').Kind} kind
 * @param {Change[]} changes this record's changes, all valid
 * @param {Date} [now]
 * @returns {{ patch: Record<string, any>, value: number|null|undefined }}
 */
export function patchFor(kind, changes, now = new Date()) {
	/** @type {Record<string, any>} */
	const patch = {};
	/** @type {number|null|undefined} */
	let value;
	for (const c of changes) {
		const read = readValue(c.field, c.next);
		if (c.field.key === 'value') {
			value = read.value ?? null;
			continue;
		}
		patch[c.field.key] = read.value;
		if (kind.key === 'assets' && c.field.key === 'stage') {
			patch.let_go = read.value === 'done';
			patch.stage_set = `${now.toISOString().slice(0, 10)} 00:00:00.000Z`;
		}
	}
	return { patch, value };
}

/**
 * Whether a record changed on the server since it was loaded, in any field
 * being edited (spec §8.4: a stale edit is never written blind).
 * @param {import('./fields.js').Kind} kind
 * @param {Snap} snap
 * @param {Record<string, any>} fresh the row as it is now
 * @param {string[]} fields the fields being edited
 */
export function staleFields(kind, snap, fresh, fields) {
	if (String(fresh.updated ?? '') === snap.updated) return [];
	return fields.filter((key) => {
		if (key === 'value') return false;
		const f = kind.fields.find((x) => x.key === key);
		return f ? cellText(f, fresh[key]) !== snap.cells[key] : false;
	});
}

/**
 * The records a filter shows, in name order. The selection is kept apart:
 * a filter never adds to or takes from it.
 * @param {Record<string, Snap>} snaps
 * @param {{ q: string, stage: string, stageKey: string|null }} f
 */
export function filtered(snaps, f) {
	const q = f.q.trim().toLowerCase();
	return Object.values(snaps)
		.filter((s) => !q || s.name.toLowerCase().includes(q))
		.filter((s) => !f.stage || !f.stageKey || (s.cells[f.stageKey] || 'now') === f.stage)
		.sort((a, b) => a.name.localeCompare(b.name));
}
