/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 26 (PocketBase 0.40 JSVM): Home's FRONT pins, each Now
 * record's own place in its lane, and its "Why now?" note (Homepage
 * phase 1, 8 Dec 2026).
 *
 *   now_marks   new: at most one row per record the Chief has marked.
 *     owner     the account (deleting the account deletes its marks)
 *     kind      task, person, asset, org or endeavor
 *     record    that record's id
 *     front     its place in FRONT, 1 to 5 (0: not pinned)
 *     rank      its own place in its lane, when moved (empty: natural)
 *     reason    "Why now?", optional, up to 200 characters
 *
 * Whether a record is in NOW is not stored here: NOW is the Now stage on
 * the record itself. A mark only says how Home shows it. Removing a mark
 * never touches the record, and removing a record leaves at most a
 * harmless mark that Home ignores.
 *
 * Only the owner can list, read, change or delete their marks; one row
 * per (owner, kind, record).
 *
 * Way back: the collection is dropped (marks on the device are untouched).
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

migrate(
	(app) => {
		try {
			app.findCollectionByNameOrId('now_marks');
			return; // already there
		} catch (e) {
			// not yet: make it
		}
		const usersId = app.findCollectionByNameOrId('users').id;
		const marks = new Collection({
			type: 'base',
			name: 'now_marks',
			listRule: OWNER_ONLY,
			viewRule: OWNER_ONLY,
			createRule: CREATE_OWN,
			updateRule: UPDATE_OWN,
			deleteRule: OWNER_ONLY,
			fields: [
				{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
				{ name: 'kind', type: 'select', required: true, maxSelect: 1, values: ['task', 'person', 'asset', 'org', 'endeavor'] },
				{ name: 'record', type: 'text', required: true, max: 40 },
				{ name: 'front', type: 'number', min: 0, max: 5, onlyInt: true },
				{ name: 'rank', type: 'number' },
				{ name: 'reason', type: 'text', max: 200 },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: ['CREATE UNIQUE INDEX idx_now_marks_record ON now_marks (owner, kind, record)']
		});
		app.save(marks);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('now_marks'));
		} catch (e) {
			// already gone
		}
	}
);
