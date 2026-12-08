/**
 * The Bulk Edits and Bulk Import workspaces' state, kept outside their
 * pages so nothing staged is lost when the page redraws (every save
 * reloads the records), when the view switches between grid and one row
 * at a time, or when the person goes to another screen and comes back
 * (Homepage spec §8.3).
 */

/**
 * @type {{
 *   kind: string, fields: string[], snaps: Record<string, import('./edit.js').Snap>, loadedFor: string,
 *   loading: boolean, error: string, edits: import('./edit.js').Edits, selected: string[],
 *   q: string, stage: string, onlyChanged: boolean, view: 'grid'|'row', viewChosen: boolean, at: number,
 *   step: 'edit'|'review'|'done', nowYes: boolean, busy: string,
 *   result: import('./io.js').EditResult|null
 * }}
 */
export const bulkEdit = $state({
	kind: 'assets',
	fields: [],
	snaps: {},
	loadedFor: '',
	loading: false,
	error: '',
	edits: {},
	selected: [],
	q: '',
	stage: '',
	onlyChanged: false,
	view: 'grid',
	viewChosen: false,
	at: 0,
	step: 'edit',
	nowYes: false,
	busy: '',
	result: null
});

/**
 * @type {{
 *   spec: string, headers: string[], rows: import('./importing.js').Row[],
 *   checked: ReturnType<typeof import('./importing.js').check>|null, checking: boolean,
 *   chosen: string[], step: 'rows'|'map'|'review'|'done', view: 'grid'|'row', viewChosen: boolean, at: number,
 *   file: { name: string, text: string, fileHeaders: string[], mapping: string[] }|null,
 *   busy: string, error: string,
 *   result: { made: Record<string, string>, failed: Record<string, string>, notes: Record<string, string>, skipped: Record<string, string> }|null
 * }}
 */
export const bulkImport = $state({
	spec: 'people',
	headers: [],
	rows: [],
	checked: null,
	checking: false,
	chosen: [],
	step: 'rows',
	view: 'grid',
	viewChosen: false,
	at: 0,
	file: null,
	busy: '',
	error: '',
	result: null
});
