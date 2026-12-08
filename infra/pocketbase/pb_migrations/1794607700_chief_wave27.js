/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 27 (PocketBase 0.40 JSVM): finishing a throw once, and
 * discarding with time to change your mind (Homepage phase 2, 8 Dec 2026).
 *
 *   jot_runs    new: one row per throw that has been finished into a
 *               record. Its id is the jot's own id, so a second device
 *               finishing the same throw is refused by the database
 *               itself (the id is taken) and makes nothing. The row goes
 *               when the throw is reopened, and with the throw if it is
 *               deleted.
 *     owner     the account
 *     jot       that throw (deleting the throw deletes this row)
 *
 *   jots.status gains `discarded`: a discarded throw is kept, out of
 *               Update it, and can be restored from Throw history. Chief
 *               deletes it for good 30 days after it was discarded (its
 *               `updated` time).
 *
 * Only the owner can list, read, make or delete their runs. A run is
 * never changed once made.
 *
 * Way back: jot_runs is dropped; discarded throws go back to `thrown`
 * and the value is removed.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id && jot.owner = @request.auth.id";

migrate(
	(app) => {
		const jots = app.findCollectionByNameOrId('jots');
		const status = jots.fields.getByName('status');
		if (status && Array.isArray(status.values) && !status.values.includes('discarded')) {
			status.values = [...status.values, 'discarded'];
			app.save(jots);
		}

		try {
			app.findCollectionByNameOrId('jot_runs');
			return; // already there
		} catch (e) {
			// not yet: make it
		}
		const usersId = app.findCollectionByNameOrId('users').id;
		const runs = new Collection({
			type: 'base',
			name: 'jot_runs',
			listRule: OWNER_ONLY,
			viewRule: OWNER_ONLY,
			createRule: CREATE_OWN,
			updateRule: null,
			deleteRule: OWNER_ONLY,
			fields: [
				{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
				{ name: 'jot', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: jots.id },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false }
			],
			indexes: ['CREATE UNIQUE INDEX idx_jot_runs_jot ON jot_runs (jot)']
		});
		app.save(runs);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('jot_runs'));
		} catch (e) {
			// already gone
		}
		const jots = app.findCollectionByNameOrId('jots');
		app.db().newQuery("UPDATE jots SET status = 'thrown' WHERE status = 'discarded'").execute();
		const status = jots.fields.getByName('status');
		if (status && Array.isArray(status.values) && status.values.includes('discarded')) {
			status.values = status.values.filter((/** @type {string} */ v) => v !== 'discarded');
			app.save(jots);
		}
	}
);
