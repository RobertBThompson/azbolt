/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 9 (PocketBase 0.40 JSVM): asset focus stages, Build
 * <Sphere> endeavors, and optional task effort, impact and asset
 * (decisions 36–41).
 *
 *   assets.stage        now, soon, later, or done. Empty is treated as
 *                       now. Existing rows are filled: let-go records
 *                       become done, the rest now.
 *   assets.stage_set    the day the stage last changed, when known.
 *   endeavors.sphere    optional: the sphere a "Build <Sphere>" endeavor
 *                       was created for (decision 37).
 *   tasks.effort        optional: low, medium, or high.
 *   tasks.impact        optional: low, medium, or high.
 *   tasks.asset         optional: the asset a task is for (decision 40).
 *
 * The new endeavor and task relations must point at the owner's own
 * records. Nothing is deleted when the related row is.
 *
 * Way back: the new fields are dropped and the extra owner checks come
 * off the create and update rules. Existing values are discarded with
 * the fields.
 */

const OWNER_ONLY = 'owner = @request.auth.id';

/** @param {string} f */
function ownRel(f) {
	return {
		create: `(${f} = '' || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || @request.body.${f} = '' || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** @param {string} rule @param {string} part */
function strip(rule, part) {
	const bits = String(rule || '')
		.split(' && ')
		.map((s) => s.trim())
		.filter((s) => s && s !== part);
	return bits.join(' && ');
}

const SPHERE = ownRel('sphere');
const TASK_ASSET = ownRel('asset');

migrate(
	(app) => {
		const assets = app.findCollectionByNameOrId('assets');
		if (!assets.fields.getByName('stage')) {
			assets.fields.add(
				new SelectField({
					name: 'stage',
					values: ['now', 'soon', 'later', 'done'],
					maxSelect: 1
				})
			);
		}
		if (!assets.fields.getByName('stage_set')) {
			assets.fields.add(new DateField({ name: 'stage_set' }));
		}
		app.save(assets);

		const rows = app.findRecordsByFilter('assets', '', '', 0, 0);
		for (const r of rows) {
			const stage = String(r.get('stage') || '');
			if (stage === 'now' || stage === 'soon' || stage === 'later' || stage === 'done') continue;
			r.set('stage', r.get('let_go') ? 'done' : 'now');
			app.save(r);
		}

		const spheres = app.findCollectionByNameOrId('spheres');
		const endeavors = app.findCollectionByNameOrId('endeavors');
		if (!endeavors.fields.getByName('sphere')) {
			endeavors.fields.add(
				new RelationField({
					name: 'sphere',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: spheres.id
				})
			);
		}
		endeavors.createRule = `${endeavors.createRule} && ${SPHERE.create}`;
		endeavors.updateRule = `${endeavors.updateRule} && ${SPHERE.update}`;
		app.save(endeavors);

		const tasks = app.findCollectionByNameOrId('tasks');
		if (!tasks.fields.getByName('effort')) {
			tasks.fields.add(
				new SelectField({
					name: 'effort',
					values: ['low', 'medium', 'high'],
					maxSelect: 1
				})
			);
		}
		if (!tasks.fields.getByName('impact')) {
			tasks.fields.add(
				new SelectField({
					name: 'impact',
					values: ['low', 'medium', 'high'],
					maxSelect: 1
				})
			);
		}
		if (!tasks.fields.getByName('asset')) {
			tasks.fields.add(
				new RelationField({
					name: 'asset',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: assets.id
				})
			);
		}
		tasks.createRule = `${tasks.createRule} && ${TASK_ASSET.create}`;
		tasks.updateRule = `${tasks.updateRule} && ${TASK_ASSET.update}`;
		app.save(tasks);
	},
	(app) => {
		const tasks = app.findCollectionByNameOrId('tasks');
		tasks.createRule = strip(tasks.createRule, TASK_ASSET.create);
		tasks.updateRule = strip(tasks.updateRule, TASK_ASSET.update);
		tasks.fields.removeByName('asset');
		tasks.fields.removeByName('impact');
		tasks.fields.removeByName('effort');
		app.save(tasks);

		const endeavors = app.findCollectionByNameOrId('endeavors');
		endeavors.createRule = strip(endeavors.createRule, SPHERE.create);
		endeavors.updateRule = strip(endeavors.updateRule, SPHERE.update);
		endeavors.fields.removeByName('sphere');
		app.save(endeavors);

		const assets = app.findCollectionByNameOrId('assets');
		assets.fields.removeByName('stage_set');
		assets.fields.removeByName('stage');
		app.save(assets);
	}
);
