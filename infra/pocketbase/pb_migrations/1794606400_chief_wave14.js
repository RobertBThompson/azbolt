/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 14 (PocketBase 0.40 JSVM): Control is managing, and the
 * value log.
 *
 * Control and managing are one idea (who decides and manages), so the
 * Manager role is merged into Control:
 *   org_links.role, asset_links.role   every Manager link becomes Control,
 *                                      keeping its dates and note. If the
 *                                      same two ends already have an open
 *                                      Control link, the Manager's note is
 *                                      added to it and the duplicate goes.
 *                                      'Manager' stays in the list so old
 *                                      clients and the way back still read.
 *
 * Value changes are a log (the valuations rows already were one: each
 * change is a new row and the latest is the current value). Each entry
 * can now say why, and what caused it:
 *   valuations.reason      new, optional: "Starting value", "Re-scored", or
 *                          the task that changed it
 *   valuations.task        new, optional: the task behind the change
 *   valuations.done_by     new, optional: the organization that did the
 *                          work (the contribution)
 *   valuations.credit_org  new, optional: the organization credited, the
 *                          endeavor's own (who gets the value)
 * The first entry of every asset that has none is marked "Starting value",
 * so what was typed before is the log's first line.
 *
 *   tasks.effect_cents     new, optional: the change a task is expected to
 *                          make to its asset, signed, in the asset's own
 *                          unit (dollars or tokens) × 100
 *   tasks.effect_done      new: it has been written to the log
 *
 * Way back: the new fields are removed, the rules unwrapped, and Control
 * links go back to Manager.
 */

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

/** @param {string} rule @param {string} tail */
function unwrap(rule, tail) {
	const s = String(rule || '');
	const end = `) && ${tail}`;
	return s.startsWith('(') && s.endsWith(end) ? s.slice(1, s.length - end.length) : s;
}

const NEW_REL = ['task', 'done_by', 'credit_org'];

migrate(
	(app) => {
		// Manager → Control.
		for (const name of ['org_links', 'asset_links']) {
			const to = name === 'org_links' ? 'to_org' : 'to_asset';
			for (const r of app.findRecordsByFilter(name, "role = 'Manager'", '', 0, 0)) {
				const open = r.getString('ended') === '';
				const twin = open
					? app.findRecordsByFilter(
							name,
							`role = 'Control' && from_org = {:f} && ${to} = {:t} && ended = ''`,
							'',
							1,
							0,
							{ f: r.getString('from_org'), t: r.getString(to) }
						)[0]
					: null;
				if (twin) {
					const note = [twin.getString('notes'), r.getString('notes')].filter((x) => x).join(' · ');
					twin.set('notes', note.slice(0, 2000));
					app.saveNoValidate(twin);
					app.delete(r);
				} else {
					r.set('role', 'Control');
					app.saveNoValidate(r);
				}
			}
		}

		// The value log.
		const orgsId = app.findCollectionByNameOrId('organizations').id;
		const tasks = app.findCollectionByNameOrId('tasks');
		const vals = app.findCollectionByNameOrId('valuations');
		addField(vals, new TextField({ name: 'reason', max: 200 }));
		addField(vals, new RelationField({ name: 'task', maxSelect: 1, cascadeDelete: false, collectionId: tasks.id }));
		addField(vals, new RelationField({ name: 'done_by', maxSelect: 1, cascadeDelete: false, collectionId: orgsId }));
		addField(vals, new RelationField({ name: 'credit_org', maxSelect: 1, cascadeDelete: false, collectionId: orgsId }));
		const rules = NEW_REL.map(ownRel);
		if (!String(vals.createRule || '').includes('credit_org')) {
			vals.createRule = `(${vals.createRule}) && ${rules.map((r) => r.create).join(' && ')}`;
			vals.updateRule = `(${vals.updateRule}) && ${rules.map((r) => r.update).join(' && ')}`;
		}
		app.save(vals);

		addField(tasks, new NumberField({ name: 'effect_cents', onlyInt: true }));
		addField(tasks, new BoolField({ name: 'effect_done' }));
		app.save(tasks);

		// What was typed before is the first line of the log.
		const assets = app.findRecordsByFilter('assets', "id != ''", '', 0, 0);
		for (const a of assets) {
			const first = app.findRecordsByFilter('valuations', 'asset = {:a}', 'as_of,created', 1, 0, { a: a.id })[0];
			if (first && first.getString('reason') === '') {
				first.set('reason', 'Starting value');
				app.saveNoValidate(first);
			}
		}
	},
	(app) => {
		const vals = app.findCollectionByNameOrId('valuations');
		const rules = NEW_REL.map(ownRel);
		vals.createRule = unwrap(vals.createRule, rules.map((r) => r.create).join(' && '));
		vals.updateRule = unwrap(vals.updateRule, rules.map((r) => r.update).join(' && '));
		for (const f of ['reason', ...NEW_REL]) vals.fields.removeByName(f);
		app.save(vals);

		const tasks = app.findCollectionByNameOrId('tasks');
		tasks.fields.removeByName('effect_cents');
		tasks.fields.removeByName('effect_done');
		app.save(tasks);

		for (const name of ['org_links', 'asset_links']) {
			for (const r of app.findRecordsByFilter(name, "role = 'Control'", '', 0, 0)) {
				r.set('role', 'Manager');
				app.saveNoValidate(r);
			}
		}
	}
);
