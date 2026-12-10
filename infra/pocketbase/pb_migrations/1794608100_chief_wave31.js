/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 31 (PocketBase 0.40 JSVM): a bulk history row cannot be
 * handed to another account (audit item 8, 10 Dec 2026).
 *
 *   bulk_ops   the update rule was just "owner = @request.auth.id", which
 *              checks who owns the row now but not who it would belong to
 *              afterwards. It is now the same rule Notes uses: the row
 *              must be yours, and a change may not set owner to anyone
 *              else. Chief only ever changes `undone`, so nothing it does
 *              is affected.
 *
 * Way back: the update rule returns to the wave 28 one.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

migrate(
	(app) => {
		let ops;
		try {
			ops = app.findCollectionByNameOrId('bulk_ops');
		} catch (e) {
			return; // wave 28 not applied: nothing to tighten
		}
		ops.updateRule = UPDATE_OWN;
		app.save(ops);
	},
	(app) => {
		let ops;
		try {
			ops = app.findCollectionByNameOrId('bulk_ops');
		} catch (e) {
			return;
		}
		ops.updateRule = OWNER_ONLY;
		app.save(ops);
	}
);
