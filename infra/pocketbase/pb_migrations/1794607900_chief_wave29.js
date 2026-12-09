/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 29 (PocketBase 0.40 JSVM): Notes saved on the server
 * (Notes fixes, 9 Dec 2026).
 *
 *   notes   one row per account: its whole outline
 *     owner     the account (one row each: a unique index)
 *     lines     the outline as a list of { id, text, depth }, in order;
 *               depth 0 is the first level
 *     created / updated
 *
 * Only the owner can see, make, change or delete their row, and it cannot
 * be handed to another account. Chief keeps a copy on each device and
 * joins a device's changes into the server's outline line by line, so a
 * device that was offline does not overwrite what another one wrote.
 * Until this wave is applied, Chief keeps notes on the device only.
 *
 * Way back: the collection is dropped, and with it the notes on the server
 * (devices keep their own copy).
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

migrate(
	(app) => {
		try {
			app.findCollectionByNameOrId('notes');
			return; // already there
		} catch (e) {
			// not yet: make it
		}
		const usersId = app.findCollectionByNameOrId('users').id;
		const notes = new Collection({
			type: 'base',
			name: 'notes',
			listRule: OWNER_ONLY,
			viewRule: OWNER_ONLY,
			createRule: CREATE_OWN,
			updateRule: UPDATE_OWN,
			deleteRule: OWNER_ONLY,
			fields: [
				{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
				{ name: 'lines', type: 'json', maxSize: 5000000 },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: ['CREATE UNIQUE INDEX idx_notes_owner ON notes (owner)']
		});
		app.save(notes);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('notes'));
		} catch (e) {
			// already gone
		}
	}
);
