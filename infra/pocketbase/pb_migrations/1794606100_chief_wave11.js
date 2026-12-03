/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 11 (PocketBase 0.40 JSVM): sub-spheres and business plans.
 *
 *   spheres.parent   new, optional: the sphere this one sits under, for a
 *                    sub-sphere ("I have household as a sphere, but I have
 *                    yard and inside house"). Empty for a top sphere. Must
 *                    be one of the owner's own spheres.
 *
 *   plans            new: a business plan, "my mind mapping out the
 *                    sphere and its future". Level 2 is two points: a
 *                    title and a short purpose. Level 3 builds it out in
 *                    paragraphs (a JSON list), and Level 4 pushes a
 *                    paragraph to an endeavor or an asset, which is noted
 *                    on the paragraph. It belongs to a sphere (or a
 *                    sub-sphere); pushed work goes to an organization,
 *                    never straight to the sphere.
 *
 * Way back: plans is dropped and spheres.parent removed. Nothing else
 * changed.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

/** @param {string} f */
function ownRel(f) {
	return {
		create: `(${f} = '' || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || @request.body.${f} = '' || @request.body.${f}.owner = @request.auth.id)`
	};
}

migrate(
	(app) => {
		const spheres = app.findCollectionByNameOrId('spheres');
		if (!spheres.fields.getByName('parent')) {
			spheres.fields.add(
				new RelationField({ name: 'parent', maxSelect: 1, cascadeDelete: false, collectionId: spheres.id })
			);
		}
		const P = ownRel('parent');
		spheres.createRule = `(${spheres.createRule || CREATE_OWN}) && ${P.create}`;
		spheres.updateRule = `(${spheres.updateRule || UPDATE_OWN}) && ${P.update}`;
		app.save(spheres);

		const usersId = app.findCollectionByNameOrId('users').id;
		const orgsId = app.findCollectionByNameOrId('organizations').id;
		const S = ownRel('sphere');
		const O = ownRel('organization');
		app.save(
			new Collection({
				type: 'base',
				name: 'plans',
				listRule: OWNER_ONLY,
				viewRule: OWNER_ONLY,
				createRule: `${CREATE_OWN} && ${S.create} && ${O.create}`,
				updateRule: `${UPDATE_OWN} && ${S.update} && ${O.update}`,
				deleteRule: OWNER_ONLY,
				fields: [
					{ name: 'title', type: 'text', required: true, presentable: true, min: 1, max: 200 },
					{ name: 'purpose', type: 'text', max: 2000 },
					{ name: 'sphere', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: spheres.id },
					{ name: 'organization', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: orgsId },
					{ name: 'paragraphs', type: 'json', maxSize: 200000 },
					{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: ['CREATE INDEX idx_plans_owner ON plans (owner)', 'CREATE INDEX idx_plans_sphere ON plans (sphere)']
			})
		);
	},
	(app) => {
		try {
			app.delete(app.findCollectionByNameOrId('plans'));
		} catch (e) {
			// already gone
		}
		const spheres = app.findCollectionByNameOrId('spheres');
		const P = ownRel('parent');
		spheres.createRule = String(spheres.createRule || '').replace(` && ${P.create}`, '').replace(/^\((.*)\)$/, '$1');
		spheres.updateRule = String(spheres.updateRule || '').replace(` && ${P.update}`, '').replace(/^\((.*)\)$/, '$1');
		spheres.fields.removeByName('parent');
		app.save(spheres);
	}
);
