/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 28 (PocketBase 0.40 JSVM): the operation history for Bulk
 * Edits and Bulk Import (Homepage phase 3, 8 Dec 2026).
 *
 *   bulk_ops    one row per bulk change that wrote anything
 *     owner       the account
 *     kind        edit | import
 *     collection  which records (assets, tasks, people, …)
 *     summary     one line ("12 assets changed")
 *     detail      what it did: for an edit, each record's id with its old
 *                 and new values (and any value-log line it added), so it
 *                 can be undone; for an import, the records it made
 *     undone      true once an edit has been undone
 *     created     when
 *
 * Only the owner can see, add or change their own history; only `undone`
 * is ever changed after it is written. Until this wave is applied, Chief
 * keeps the history on the device instead.
 *
 * Way back: the collection is dropped (the records the bulk changes made
 * or changed are not touched).
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";

migrate(
	(app) => {
		try {
			app.findCollectionByNameOrId('bulk_ops');
			return; // already there
		} catch (e) {
			// not yet: make it
		}
		const usersId = app.findCollectionByNameOrId('users').id;
		const ops = new Collection({
			type: 'base',
			name: 'bulk_ops',
			listRule: OWNER_ONLY,
			viewRule: OWNER_ONLY,
			createRule: CREATE_OWN,
			updateRule: OWNER_ONLY,
			deleteRule: OWNER_ONLY,
			fields: [
				{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
				{ name: 'kind', type: 'select', required: true, maxSelect: 1, values: ['edit', 'import'] },
				{ name: 'collection', type: 'text', required: true, max: 60 },
				{ name: 'summary', type: 'text', max: 300 },
				{ name: 'detail', type: 'json', maxSize: 4000000 },
				{ name: 'undone', type: 'bool' },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: ['CREATE INDEX idx_bulk_ops_owner_created ON bulk_ops (owner, created)']
		});
		app.save(ops);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('bulk_ops'));
		} catch (e) {
			// already gone
		}
	}
);
