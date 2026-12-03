/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 5 (PocketBase 0.40 JSVM): placement rules and the record
 * of what was done with Chief's suggestions (decision 28).
 *
 *   jot_rules        new: "a jot that says <keyword> goes to <organization>"
 *                    — and, if set, these people and assets. Made by the
 *                    user; nothing is learned silently. `uses` and
 *                    `last_used` say how often a suggestion from it was
 *                    accepted.
 *   jot_suggestions  new: one suggestion for one jot that the user accepted
 *                    or declined — an organization, a person or an asset,
 *                    why it was suggested, and the rule it came from if
 *                    any. Suggestions not yet decided are not stored: they
 *                    are worked out from the rules and the names on file
 *                    each time, so they follow the records as they change.
 *                    A declined one is not offered again for that jot.
 *
 * Every row is the owner's, and every relation must point at the owner's
 * own records. Deleting a jot deletes its suggestions; deleting a rule
 * leaves them, without the rule.
 *
 * Way back: both collections are dropped. Nothing else changed.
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
		const peopleId = app.findCollectionByNameOrId('people').id;
		const assetsId = app.findCollectionByNameOrId('assets').id;
		const jotsId = app.findCollectionByNameOrId('jots').id;

		/* ── jot_rules ───────────────────────────────────────────────── */
		const R = all([ownRel('organization'), ownRel('people', true), ownRel('assets', true)]);
		const rules = owned(
			app,
			'jot_rules',
			[
				// Matched as a whole word or phrase, any case.
				{ name: 'keyword', type: 'text', required: true, presentable: true, min: 2, max: 80 },
				{ name: 'organization', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: orgsId },
				{ name: 'people', type: 'relation', maxSelect: 999, cascadeDelete: false, collectionId: peopleId },
				{ name: 'assets', type: 'relation', maxSelect: 999, cascadeDelete: false, collectionId: assetsId },
				{ name: 'off', type: 'bool' },
				{ name: 'uses', type: 'number', onlyInt: true, min: 0 },
				{ name: 'last_used', type: 'date' },
				{ name: 'notes', type: 'text', max: 2000 }
			],
			[],
			R.create,
			R.update
		);
		app.save(rules);

		/* ── jot_suggestions ─────────────────────────────────────────── */
		const S = all([ownRel('organization'), ownRel('person'), ownRel('asset'), ownRel('rule')]);
		app.save(
			owned(
				app,
				'jot_suggestions',
				[
					{ name: 'jot', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: jotsId },
					{ name: 'kind', type: 'select', required: true, maxSelect: 1, values: ['organization', 'person', 'asset'] },
					{ name: 'organization', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: orgsId },
					{ name: 'person', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: peopleId },
					{ name: 'asset', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: assetsId },
					{ name: 'rule', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: rules.id },
					{ name: 'reason', type: 'text', max: 200 },
					{ name: 'state', type: 'select', required: true, maxSelect: 1, values: ['accepted', 'declined'] }
				],
				[
					'CREATE INDEX idx_jot_suggestions_jot ON jot_suggestions (jot)',
					'CREATE UNIQUE INDEX idx_jot_suggestions_one ON jot_suggestions (jot, kind, organization, person, asset)'
				],
				// Exactly the one thing its kind names, for the owner's own jot.
				`jot.owner = @request.auth.id && ${S.create} && ` +
					"((kind = 'organization' && organization != '' && person = '' && asset = '') || " +
					"(kind = 'person' && person != '' && organization = '' && asset = '') || " +
					"(kind = 'asset' && asset != '' && organization = '' && person = ''))",
				// Only its decision may change; what it suggested is fixed.
				'@request.body.jot:isset = false && @request.body.kind:isset = false && ' +
					'@request.body.organization:isset = false && @request.body.person:isset = false && ' +
					`@request.body.asset:isset = false && ${ownRel('rule').update}`
			)
		);
	},
	(app) => {
		for (const name of ['jot_suggestions', 'jot_rules']) {
			try {
				app.delete(app.findCollectionByNameOrId(name));
			} catch (e) {
				// already gone
			}
		}
	}
);
