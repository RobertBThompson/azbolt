/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 10 (PocketBase 0.40 JSVM): Rules, the must-dos and
 * must-not-dos (guidelines, OSHA, boundaries, taxes, laws).
 *
 *   rules            new: a short must or must-not the Chief writes on
 *                    the Action page. Title and kind (do / dont) are
 *                    enough at Level 1. Organizations, a follow-through
 *                    endeavor, a watch date and what it guards are
 *                    filled in later. Every relation must point at the
 *                    owner's own records. Nothing is deleted when a
 *                    related row is.
 *
 * "Rules" in the app also used to mean jot placement rules; those stay
 * in jot_rules and are labelled "Jot placement rules" so this collection
 * can be called Rule.
 *
 * Way back: the collection is dropped. Nothing else changed.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

/** @param {string} f @param {boolean} [multi] */
function ownRel(f, multi = false) {
	const empty = multi ? `${f}:length = 0` : `${f} = ''`;
	const bodyEmpty = multi ? `@request.body.${f}:length = 0` : `@request.body.${f} = ''`;
	return {
		create: `(${empty} || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || ${bodyEmpty} || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** @param {{ create: string, update: string }[]} rels */
function all(rels) {
	return { create: rels.map((r) => r.create).join(' && '), update: rels.map((r) => r.update).join(' && ') };
}

/** @param {string} name @param {any[]} fields @param {string[]} indexes @param {string} create @param {string} update */
function owned(app, name, fields, indexes, create, update) {
	const usersId = app.findCollectionByNameOrId('users').id;
	return new Collection({
		type: 'base',
		name,
		listRule: OWNER_ONLY,
		viewRule: OWNER_ONLY,
		createRule: `${CREATE_OWN} && ${create}`,
		updateRule: `${UPDATE_OWN} && ${update}`,
		deleteRule: OWNER_ONLY,
		fields: [
			...fields,
			{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
			{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
			{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
		],
		indexes: [`CREATE INDEX idx_${name}_owner ON ${name} (owner)`, ...indexes]
	});
}

migrate(
	(app) => {
		const orgsId = app.findCollectionByNameOrId('organizations').id;
		const endeavorsId = app.findCollectionByNameOrId('endeavors').id;
		const R = all([ownRel('organizations', true), ownRel('endeavor')]);
		app.save(
			owned(
				app,
				'rules',
				[
					{ name: 'title', type: 'text', required: true, presentable: true, min: 1, max: 200 },
					{ name: 'kind', type: 'select', required: true, maxSelect: 1, values: ['do', 'dont'] },
					{
						name: 'organizations',
						type: 'relation',
						maxSelect: 999,
						cascadeDelete: false,
						collectionId: orgsId
					},
					{
						name: 'endeavor',
						type: 'relation',
						maxSelect: 1,
						cascadeDelete: false,
						collectionId: endeavorsId
					},
					{ name: 'watch_date', type: 'date' },
					{ name: 'guards', type: 'text', max: 500 },
					{ name: 'notes', type: 'text', max: 5000 }
				],
				['CREATE INDEX idx_rules_endeavor ON rules (endeavor)'],
				R.create,
				R.update
			)
		);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('rules'));
		} catch (e) {
			// already gone
		}
	}
);
