/**
 * Bulk Edits and Bulk Import, talking to the server (Homepage spec §8.4).
 *
 * Everything goes through the signed-in person's own PocketBase client,
 * so every collection rule and hook applies to bulk changes exactly as it
 * does to one typed by hand. Each record is checked again just before it
 * is written: an edit to a record that changed since it was loaded is not
 * written but reported; an import row is read again against fresh
 * records. Every operation is kept in the operation history (wave 28, or
 * on this device until then) with what it changed, for undo.
 */
import { currentBook } from '../assets.js';
import { errorText, runRows } from '../csv-import.js';
import { loadLookups } from '../bulk-import.js';
import { refresh } from '../live.js';
import { alreadySaved } from '../outbox.js';
import { createRow, deleteRow, myId, pb, updateRow } from '../pb.js';
import { valuationToRow } from '../rows.js';
import { work } from '../state.svelte.js';
import { changesOf, patchFor, snapshot, staleFields } from './edit.js';
import { cellText, readValue, withOptions } from './fields.js';
import { check } from './importing.js';

/* ── Choices ──────────────────────────────────────────────────────── */

/** @param {Record<string, { name?: string }>} recs */
const optionsOf = (recs) =>
	Object.entries(recs ?? {})
		.map(([value, r]) => ({ value, label: String(r?.name ?? value) }))
		.sort((a, b) => a.label.localeCompare(b.label));

/**
 * A kind with its category, organization, person and asset choices.
 * @param {import('./fields.js').Kind} kind
 */
export function kindWithChoices(kind) {
	const book = /** @type {any} */ (currentBook());
	return withOptions(kind, {
		categories: (book.categories ?? []).map((/** @type {any} */ c) => ({ value: c.id, label: c.name })),
		organizations: optionsOf(book.orgs),
		people: optionsOf(work.people),
		assets: optionsOf(book.assets)
	});
}

/* ── Bulk Edits ───────────────────────────────────────────────────── */

/**
 * The person's records of a kind, as a snapshot to edit.
 * @param {import('./fields.js').Kind} kind
 */
export async function loadForEdit(kind) {
	const rows = await pb.collection(kind.key).getFullList({ batch: 500 });
	const book = /** @type {any} */ (currentBook());
	return snapshot(kind, rows, (r) => (kind.key === 'assets' ? { value: book.assets?.[r.id]?.value ?? null } : {}));
}

/**
 * @typedef {{ id: string, name: string, before: Record<string, string>, after: Record<string, string>, valuation?: string }} EditedRow
 * @typedef {{ saved: EditedRow[], stale: { id: string, name: string, fields: string[] }[], failed: { id: string, name: string, message: string }[] }} EditResult
 */

/**
 * Writes the staged edits that are valid, one record at a time, each
 * checked against the record as it is now.
 * @param {import('./fields.js').Kind} kind
 * @param {Record<string, import('./edit.js').Snap>} snaps
 * @param {import('./edit.js').Edits} edits
 * @param {(done: number, of: number) => void} [progress]
 * @returns {Promise<EditResult>}
 */
export async function commitEdits(kind, snaps, edits, progress) {
	const changes = changesOf(kind, snaps, edits).filter((c) => !c.error);
	const ids = [...new Set(changes.map((c) => c.id))];
	/** @type {EditResult} */
	const out = { saved: [], stale: [], failed: [] };
	let n = 0;
	for (const id of ids) {
		const snap = snaps[id];
		const mine = changes.filter((c) => c.id === id);
		const fields = mine.map((c) => c.field.key);
		progress?.(n++, ids.length);
		try {
			const fresh = await pb.collection(kind.key).getOne(id);
			const stale = staleFields(kind, snap, fresh, fields);
			if (stale.length) {
				out.stale.push({ id, name: snap.name, fields: stale });
				continue;
			}
			const { patch, value } = patchFor(kind, mine);
			if (Object.keys(patch).length) await updateRow(kind.key, id, patch);
			/** @type {string|undefined} */
			let valuation;
			if (value !== undefined && value !== null) {
				const v = await createRow('valuations', valuationToRow(id, value, myId(), new Date(), { reason: 'Bulk edit' }));
				valuation = v.id;
			}
			out.saved.push({
				id,
				name: snap.name,
				before: Object.fromEntries(mine.map((c) => [c.field.key, c.old])),
				after: Object.fromEntries(mine.map((c) => [c.field.key, c.next])),
				...(valuation ? { valuation } : {})
			});
		} catch (e) {
			out.failed.push({ id, name: snap.name, message: errorText(e) });
		}
	}
	progress?.(ids.length, ids.length);
	if (out.saved.length) {
		await keepOp({
			kind: 'edit',
			collection: kind.key,
			summary: `${out.saved.length} ${kind.label.toLowerCase()} changed${out.stale.length ? `, ${out.stale.length} left (changed since loaded)` : ''}${out.failed.length ? `, ${out.failed.length} failed` : ''}`,
			detail: { rows: out.saved, stale: out.stale, failed: out.failed }
		});
	}
	return out;
}

/* ── Bulk Import ──────────────────────────────────────────────────── */

/**
 * Makes the chosen rows, checked again against fresh records first. Each
 * row is made with its own record id, so a row sent twice is made once.
 * @param {import('../csv-import.js').Spec} spec
 * @param {string[]} headers
 * @param {import('./importing.js').Row[]} rows
 * @param {Set<string>} chosen draft ids to make
 * @returns {Promise<{ made: Record<string, string>, failed: Record<string, string>, notes: Record<string, string>, skipped: Record<string, string> }>}
 */
export async function commitImport(spec, headers, rows, chosen) {
	const lookups = await loadLookups(spec);
	const fresh = check(spec, headers, rows, lookups);
	const order = rows.filter((r) => chosen.has(r.rid) && fresh.byRow[r.rid]);
	/** @type {Record<string, string>} */
	const skipped = {};
	const go = order.filter((r) => {
		const b = fresh.byRow[r.rid];
		if (b.status === 'ok') return true;
		skipped[r.rid] = [...b.errors, b.reason].filter(Boolean).join(' ') || 'Not ready.';
		return false;
	});
	/** @type {Map<number, string>} */
	const ridOfLine = new Map(go.map((r) => [fresh.byRow[r.rid].line, r.rid]));
	const result = await runRows(
		spec,
		go.map((r) => fresh.byRow[r.rid]),
		{
			owner: myId(),
			lookups,
			create: async (c, d) => {
				try {
					return await createRow(c, d);
				} catch (e) {
					// Sent before and made; the answer was lost.
					if (alreadySaved(e) && d.id) return { id: String(d.id) };
					throw e;
				}
			},
			update: (c, id, d) => updateRow(c, id, d)
		}
	);
	/** @type {Record<string, string>} */
	const made = {};
	/** @type {Record<string, string>} */
	const failed = {};
	/** @type {Record<string, string>} */
	const notes = {};
	for (const c of result.created) made[ridOfLine.get(c.line) ?? ''] = c.id;
	for (const f of result.failed) failed[ridOfLine.get(f.line) ?? ''] = f.message;
	for (const n of result.notes) notes[ridOfLine.get(n.line) ?? ''] = n.message;
	delete made[''];
	delete failed[''];
	if (Object.keys(made).length) {
		await keepOp({
			kind: 'import',
			collection: spec.collection,
			summary: `${Object.keys(made).length} ${spec.label.toLowerCase()} imported${Object.keys(failed).length ? `, ${Object.keys(failed).length} failed` : ''}`,
			detail: {
				made: Object.entries(made).map(([rid, id]) => ({ id, name: rowName(spec, rows.find((r) => r.rid === rid)) })),
				failed: Object.values(failed)
			}
		});
	}
	return { made, failed, notes, skipped };
}

/** @param {import('../csv-import.js').Spec} spec @param {import('./importing.js').Row|undefined} r */
function rowName(spec, r) {
	if (!r) return '';
	if (spec.key === 'people') return `${r.cells['First name'] ?? ''} ${r.cells['Last name'] ?? ''}`.trim();
	return String(r.cells.Name ?? '');
}

/** The checks, with the person's current records. @param {import('../csv-import.js').Spec} spec @param {string[]} headers @param {import('./importing.js').Row[]} rows */
export async function checkImport(spec, headers, rows) {
	return check(spec, headers, rows, await loadLookups(spec));
}

/* ── Operation history ────────────────────────────────────────────── */

/**
 * @typedef {{ id: string, kind: 'edit'|'import', collection: string, summary: string, detail: any, undone: boolean, at: string, local?: boolean }} Op
 */

const LOCAL = () => `chief.bulk.ops.v1:${myId()}`;
/** @returns {Op[]} */
function localOps() {
	try {
		return JSON.parse(localStorage.getItem(LOCAL()) ?? '[]');
	} catch {
		return [];
	}
}
/** @param {Op[]} list */
function keepLocal(list) {
	try {
		localStorage.setItem(LOCAL(), JSON.stringify(list.slice(0, 50)));
	} catch {
		// nothing to keep it in
	}
}

/**
 * Keeps an operation in the history: on the server (wave 28), or on this
 * device if the server has no place for it yet.
 * @param {{ kind: 'edit'|'import', collection: string, summary: string, detail: any }} op
 */
async function keepOp(op) {
	try {
		await createRow('bulk_ops', { ...op, owner: myId(), undone: false });
	} catch {
		keepLocal([{ id: `local-${Date.now().toString(36)}`, ...op, undone: false, at: new Date().toISOString(), local: true }, ...localOps()]);
	}
}

/** The history, newest first. @returns {Promise<Op[]>} */
export async function listOps() {
	/** @type {Op[]} */
	let server = [];
	try {
		const rows = await pb.collection('bulk_ops').getList(1, 50, { sort: '-created' });
		server = rows.items.map((r) => ({
			id: r.id,
			kind: r.kind,
			collection: r.collection,
			summary: r.summary,
			detail: r.detail,
			undone: Boolean(r.undone),
			at: String(r.created ?? '')
		}));
	} catch {
		// no history on the server yet (wave 28)
	}
	return [...server, ...localOps()].sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

/**
 * Undoes a bulk edit: each record goes back to what it was, but only if
 * nobody changed it since (otherwise it is left and reported). A value it
 * added to an asset's value log is taken out again.
 * @param {Op} op
 * @param {import('./fields.js').Kind} kind
 * @returns {Promise<{ back: number, left: string[] }>}
 */
export async function undoEdit(op, kind) {
	/** @type {EditedRow[]} */
	const rows = op.detail?.rows ?? [];
	let back = 0;
	/** @type {string[]} */
	const left = [];
	for (const r of rows) {
		try {
			const fresh = await pb.collection(kind.key).getOne(r.id);
			const keys = Object.keys(r.after).filter((k) => k !== 'value');
			const moved = keys.filter((k) => {
				const f = kind.fields.find((x) => x.key === k);
				return f && cellText(f, fresh[k]) !== r.after[k];
			});
			if (moved.length) {
				left.push(r.name);
				continue;
			}
			/** @type {Record<string, any>} */
			const patch = {};
			for (const k of keys) {
				const f = kind.fields.find((x) => x.key === k);
				if (f) patch[k] = readValue({ ...f, required: false }, r.before[k]).value ?? '';
			}
			if (kind.key === 'assets' && 'stage' in patch) patch.let_go = patch.stage === 'done';
			if (Object.keys(patch).length) await updateRow(kind.key, r.id, patch);
			if (r.valuation) await deleteRow('valuations', r.valuation).catch(() => {});
			back += 1;
		} catch {
			left.push(r.name);
		}
	}
	await markUndone(op);
	return { back, left };
}

/** @param {Op} op */
async function markUndone(op) {
	if (op.local) {
		keepLocal(localOps().map((o) => (o.id === op.id ? { ...o, undone: true } : o)));
		return;
	}
	await updateRow('bulk_ops', op.id, { undone: true }).catch(() => {});
}

/** After writes: the rest of the app reads the records again. */
export const reloadAll = () => refresh();

