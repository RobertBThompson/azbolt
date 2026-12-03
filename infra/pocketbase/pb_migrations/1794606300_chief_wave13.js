/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 13 (PocketBase 0.40 JSVM): ownership and control, done by,
 * asset units.
 *
 * Ownership and control are two separate things, kept in the two link
 * collections that already join organizations to organizations and to
 * assets (org_links, asset_links); nothing is duplicated.
 *
 *   Ownership  an Owner link: a share, counted in units. Credit and value
 *              follow it.
 *   Control    a Control link (new role): who decides, a controlling
 *              partner. No share; an optional note says what it covers.
 *
 * One organization can hold both on the same thing: they are two links.
 *
 *   organizations.stake_units  new, optional: how many units it is divided
 *   assets.stake_units         into ("1 of 6"). Empty means the old
 *                              10,000 (a percentage to two places), so
 *                              every existing share keeps its meaning.
 *
 *   org_links.units            an Owner's units, now counted out of the
 *   asset_links.units          held side's stake_units (or 10,000). The
 *                              upper bound is raised to match.
 *
 *   org_links.role             gains 'Control'.
 *   asset_links.role
 *
 *   tasks.done_by              new, optional: the organization that carries
 *                              the task out. The endeavor's organization is
 *                              still who it is for (and who gets the value);
 *                              `who` is still who it is about.
 *
 *   assets.unit                new, optional: what its value is counted in.
 *                              Empty or 'usd' is US dollars; 'tokens' never
 *                              mixes into money totals. Free text (lower
 *                              case) so more units can follow.
 *
 * Way back: the new fields are removed, Control links are deleted (the
 * old roles have no place for them), and units are capped at 10,000 again
 * (a share recorded in other units is set back to "not recorded").
 */

const BIG = 1000000000;

/** @param {string} f */
function ownRel(f) {
	return {
		create: `(${f} = '' || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || @request.body.${f} = '' || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** @param {any} col @param {any} field */
function addField(col, field) {
	if (!col.fields.getByName(field.name)) col.fields.add(field);
}

migrate(
	(app) => {
		for (const name of ['organizations', 'assets']) {
			const col = app.findCollectionByNameOrId(name);
			addField(col, new NumberField({ name: 'stake_units', onlyInt: true, min: 0, max: BIG }));
			if (name === 'assets') {
				addField(col, new TextField({ name: 'unit', max: 20, pattern: '^[a-z0-9_-]*$' }));
			}
			app.save(col);
		}
		for (const name of ['org_links', 'asset_links']) {
			const col = app.findCollectionByNameOrId(name);
			const units = col.fields.getByName('units');
			units.max = BIG;
			const role = col.fields.getByName('role');
			if (!role.values.includes('Control')) role.values = [...role.values, 'Control'];
			app.save(col);
		}
		const tasks = app.findCollectionByNameOrId('tasks');
		const orgsId = app.findCollectionByNameOrId('organizations').id;
		addField(tasks, new RelationField({ name: 'done_by', maxSelect: 1, cascadeDelete: false, collectionId: orgsId }));
		const D = ownRel('done_by');
		if (!String(tasks.createRule || '').includes('done_by')) {
			tasks.createRule = `(${tasks.createRule}) && ${D.create}`;
			tasks.updateRule = `(${tasks.updateRule}) && ${D.update}`;
		}
		app.save(tasks);
	},
	(app) => {
		const tasks = app.findCollectionByNameOrId('tasks');
		const D = ownRel('done_by');
		/** @param {string} rule @param {string} tail */
		const unwrap = (rule, tail) => {
			const s = String(rule || '');
			const end = `) && ${tail}`;
			return s.startsWith('(') && s.endsWith(end) ? s.slice(1, s.length - end.length) : s;
		};
		tasks.createRule = unwrap(tasks.createRule, D.create);
		tasks.updateRule = unwrap(tasks.updateRule, D.update);
		tasks.fields.removeByName('done_by');
		app.save(tasks);

		for (const name of ['org_links', 'asset_links']) {
			for (const r of app.findRecordsByFilter(name, "role = 'Control'", '', 0, 0)) app.delete(r);
			for (const r of app.findRecordsByFilter(name, 'units > 10000', '', 0, 0)) {
				r.set('units', 0);
				app.saveNoValidate(r);
			}
			const col = app.findCollectionByNameOrId(name);
			col.fields.getByName('units').max = 10000;
			const role = col.fields.getByName('role');
			role.values = role.values.filter((/** @type {string} */ v) => v !== 'Control');
			app.save(col);
		}
		for (const name of ['organizations', 'assets']) {
			const col = app.findCollectionByNameOrId(name);
			col.fields.removeByName('stake_units');
			if (name === 'assets') col.fields.removeByName('unit');
			app.save(col);
		}
	}
);
