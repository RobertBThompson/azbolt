/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 22 (PocketBase 0.40 JSVM): asset groups (plan after the
 * first round of testing, 7a; the asset model papers, "Group").
 *
 *   asset_groups   new: a whole that assets belong to for browsing and
 *                  reporting, across categories. "The Heart of Joseph"
 *                  holds its copyright, manuscript, goodwill and
 *                  publishing right side by side. Name, an optional kind
 *                  (Book, Application, Property…) and notes.
 *   assets.group   new, optional: the one group an asset is in. Must be
 *                  one of the owner's own groups.
 *
 * A group adds no value of its own and passes on no ownership: who owns
 * each asset is still its own ownership links. Deleting a group leaves
 * its assets, outside any group.
 *
 * Way back: assets.group is removed (with its check on the asset rules)
 * and asset_groups is dropped.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';
const G = {
	create: "(group = '' || group.owner = @request.auth.id)",
	update: "(@request.body.group:isset = false || @request.body.group = '' || @request.body.group.owner = @request.auth.id)"
};

migrate(
	(app) => {
		const usersId = app.findCollectionByNameOrId('users').id;
		let groups = null;
		try {
			groups = app.findCollectionByNameOrId('asset_groups');
		} catch (e) {
			groups = new Collection({
				type: 'base',
				name: 'asset_groups',
				listRule: OWNER_ONLY,
				viewRule: OWNER_ONLY,
				createRule: CREATE_OWN,
				updateRule: UPDATE_OWN,
				deleteRule: OWNER_ONLY,
				fields: [
					{ name: 'name', type: 'text', required: true, presentable: true, min: 1, max: 120 },
					{ name: 'kind', type: 'text', max: 60 },
					{ name: 'notes', type: 'text', max: 2000 },
					{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: [
					'CREATE INDEX idx_asset_groups_owner ON asset_groups (owner)',
					'CREATE UNIQUE INDEX idx_asset_groups_owner_name ON asset_groups (owner, name)'
				]
			});
			app.save(groups);
		}

		const assets = app.findCollectionByNameOrId('assets');
		if (!assets.fields.getByName('group')) {
			assets.fields.add(
				new RelationField({ name: 'group', maxSelect: 1, cascadeDelete: false, collectionId: groups.id })
			);
			assets.createRule = `(${assets.createRule || CREATE_OWN}) && ${G.create}`;
			assets.updateRule = `(${assets.updateRule || UPDATE_OWN}) && ${G.update}`;
			app.save(assets);
		}
	},
	(app) => {
		const assets = app.findCollectionByNameOrId('assets');
		if (assets.fields.getByName('group')) {
			assets.createRule = String(assets.createRule || '').replace(` && ${G.create}`, '').replace(/^\((.*)\)$/, '$1');
			assets.updateRule = String(assets.updateRule || '').replace(` && ${G.update}`, '').replace(/^\((.*)\)$/, '$1');
			assets.fields.removeByName('group');
			app.save(assets);
		}
		try {
			app.delete(app.findCollectionByNameOrId('asset_groups'));
		} catch (e) {
			// already gone
		}
	}
);
