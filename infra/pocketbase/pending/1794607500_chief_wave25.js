/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 25 (PocketBase 0.40 JSVM): Kingdom Trail runs saved to the
 * account, so a run follows you from the phone to the computer.
 *
 *   game_runs   new: one row per run.
 *     owner     the account (deleting the account deletes its runs)
 *     start     which start it began from (paycheck, side, land, shop,
 *               mirror), for listing
 *     season    how far it has come, for listing
 *     ended     whether it is over
 *     data      the whole run as the game keeps it (JSON, up to 2 MB):
 *               the sandbox ledger, organizations, assets, journal and
 *               the seed. Game figures only; it never holds or points at
 *               a real record.
 *
 * Only the owner can list, read, change or delete their runs. Nothing
 * else in Chief reads this collection; a game row can never become a
 * real asset, task or payment except by the player's own Make it real,
 * which writes an ordinary plan through the usual rules.
 *
 * Way back: the collection is dropped (runs on the device are untouched).
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

migrate(
	(app) => {
		try {
			app.findCollectionByNameOrId('game_runs');
			return; // already there
		} catch (e) {
			// not yet: make it
		}
		const usersId = app.findCollectionByNameOrId('users').id;
		const runs = new Collection({
			type: 'base',
			name: 'game_runs',
			listRule: OWNER_ONLY,
			viewRule: OWNER_ONLY,
			createRule: CREATE_OWN,
			updateRule: UPDATE_OWN,
			deleteRule: OWNER_ONLY,
			fields: [
				{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
				{ name: 'start', type: 'text', max: 40 },
				{ name: 'season', type: 'number', min: 0, max: 1000, onlyInt: true },
				{ name: 'ended', type: 'bool' },
				{ name: 'data', type: 'json', maxSize: 2000000 },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: ['CREATE INDEX idx_game_runs_owner ON game_runs (owner, updated)']
		});
		app.save(runs);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('game_runs'));
		} catch (e) {
			// already gone
		}
	}
);
