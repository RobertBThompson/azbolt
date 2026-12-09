/**
 * The older importer's glue, still used by the bulk import under Settings (readFileText, loadLookups).
 *
 * Reads and writes as the signed-in person through the same PocketBase
 * client the rest of the app uses, so every collection rule and hook (the
 * ownership-loop and share-limit checks, the Main account for the Chief)
 * applies to imported rows exactly as it does to rows typed in by hand.
 */
import { refresh } from './live.js';
import { pb, createRow, updateRow, myId } from './pb.js';
import { buildRows, makeLookups, needs, parseCsv, runRows } from './csv-import.js';

/**
 * The signed-in person's records, for the collections a section looks in.
 * @param {import('./csv-import.js').Spec} spec
 */
export async function loadLookups(spec) {
	/** @type {Record<string, any[]>} */
	const data = {};
	for (const c of needs(spec)) {
		try {
			data[c] = await pb.collection(c).getFullList({ batch: 500 });
		} catch {
			data[c] = [];
		}
	}
	return makeLookups(data);
}

/**
 * Text of a chosen file. Excel's "CSV UTF-8" is read as UTF-8; its plain
 * "CSV" is Windows-1252, so that is the fallback when the bytes are not UTF-8.
 * @param {File} file
 */
export async function readFileText(file) {
	const bytes = await file.arrayBuffer();
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
	} catch {
		return new TextDecoder('windows-1252').decode(bytes);
	}
}

/**
 * Reads the file against the section, with the person's current records.
 * @param {import('./csv-import.js').Spec} spec
 * @param {string} text
 * @param {boolean} skipExisting
 */
export async function previewText(spec, text, skipExisting) {
	const lookups = await loadLookups(spec);
	return { lookups, built: buildRows(spec, parseCsv(text), lookups, { skipExisting }) };
}

/**
 * Reads again from fresh records (earlier sections may have just added
 * some) and writes what is ready.
 * @param {import('./csv-import.js').Spec} spec
 * @param {string} text
 * @param {boolean} skipExisting
 */
export async function importText(spec, text, skipExisting) {
	const { lookups, built } = await previewText(spec, text, skipExisting);
	if (built.fatal) return { built, result: null };
	markChanged();
	const result = await runRows(spec, built.rows, {
		owner: myId(),
		lookups,
		create: (c, d) => createRow(c, d),
		update: (c, id, d) => updateRow(c, id, d)
	});
	return { built, result };
}

let changed = false;

/** Remember that records were written, so the rest of the app reloads them on leaving. */
export const markChanged = () => {
	changed = true;
};

/** Reloads the app's own view of the records, once, after any import. */
export async function reloadIfChanged() {
	if (!changed) return;
	changed = false;
	await refresh();
}
