/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 16 (PocketBase 0.40 JSVM): repeating tasks, token decay,
 * and retiring "Build <Sphere>".
 *
 * Repeating tasks:
 *   tasks.repeat           new: '' (none), daily, weekly or monthly
 *   tasks.miss_cents       new: what a missed occurrence does to the task's
 *                          asset, signed, in its own unit × 100 (a loss is
 *                          negative); 0 means a miss costs nothing
 *   tasks.repeat_spawned   new: this one has already made the next
 *
 * A default endeavor on an organization (made when a task first needs one):
 *   endeavors.is_default   new
 *
 * "Build <Sphere>" retired. An endeavor belongs to an organization. Each
 * endeavor still tied to a sphere is moved onto an organization that is in
 * that sphere: the Chief organization when it is in the sphere, else the
 * first organization in it, else it stays where it is. Once it sits on an
 * organization in the sphere, its own sphere link is cleared (the
 * organization carries the sphere). Its tasks move with it. Nothing is
 * deleted, and an endeavor that has no organization in its sphere keeps
 * its sphere link so nothing is lost.
 *
 * Way back: the new fields are removed, and "Build <Name>" endeavors that
 * lost their sphere link get it back (by the sphere's name). Where an
 * endeavor was moved to another organization it stays there.
 */

/** @param {core.Collection} col @param {any} field */
function addField(col, field) {
	if (!col.fields.getByName(field.name)) col.fields.add(field);
}

/** @param {string} name */
function displayName(name) {
	const n = String(name || '').trim();
	if (n && n.toUpperCase() === n) return n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
	return n;
}

/** @param {core.Record} org @param {string} sphereId */
function inSphere(org, sphereId) {
	const have = org.get('spheres') || [];
	for (let i = 0; i < have.length; i++) if (String(have[i]) === sphereId) return true;
	return false;
}

migrate(
	(app) => {
		const tasks = app.findCollectionByNameOrId('tasks');
		addField(tasks, new SelectField({ name: 'repeat', maxSelect: 1, values: ['daily', 'weekly', 'monthly'] }));
		addField(tasks, new NumberField({ name: 'miss_cents', onlyInt: true }));
		addField(tasks, new BoolField({ name: 'repeat_spawned' }));
		app.save(tasks);

		const endeavors = app.findCollectionByNameOrId('endeavors');
		addField(endeavors, new BoolField({ name: 'is_default' }));
		app.save(endeavors);

		const tied = app.findRecordsByFilter('endeavors', "sphere != ''", 'created', 0, 0);
		for (const e of tied) {
			const owner = e.getString('owner');
			const sphereId = e.getString('sphere');
			const orgs = app.findRecordsByFilter('organizations', 'owner = {:o}', 'created', 0, 0, { o: owner });
			if (!orgs.length) continue;
			const current = orgs.find((o) => o.id === e.getString('organization'));
			const chief = orgs.find((o) => o.get('is_chief')) || orgs[0];
			let target = null;
			if (current && inSphere(current, sphereId)) target = current;
			else if (inSphere(chief, sphereId)) target = chief;
			else target = orgs.find((o) => inSphere(o, sphereId)) || null;
			if (!target) continue;
			if (target.id !== e.getString('organization')) {
				e.set('organization', target.id);
				const moved = app.findRecordsByFilter('tasks', 'endeavor = {:id}', '', 0, 0, { id: e.id });
				for (const t of moved) {
					t.set('organization', target.id);
					app.saveNoValidate(t);
				}
			}
			e.set('sphere', '');
			app.saveNoValidate(e);
		}
	},
	(app) => {
		// Give "Build <Name>" endeavors their sphere link back.
		const loose = app.findRecordsByFilter('endeavors', "sphere = '' && name ~ 'Build %'", '', 0, 0);
		for (const e of loose) {
			const owner = e.getString('owner');
			const want = e.getString('name').replace(/^Build\s+/i, '').trim().toLowerCase();
			const spheres = app.findRecordsByFilter('spheres', 'owner = {:o}', '', 0, 0, { o: owner });
			const hit = spheres.find((s) => displayName(s.getString('name')).toLowerCase() === want);
			if (hit) {
				e.set('sphere', hit.id);
				app.saveNoValidate(e);
			}
		}

		const tasks = app.findCollectionByNameOrId('tasks');
		for (const f of ['repeat', 'miss_cents', 'repeat_spawned']) tasks.fields.removeByName(f);
		app.save(tasks);
		const endeavors = app.findCollectionByNameOrId('endeavors');
		endeavors.fields.removeByName('is_default');
		app.save(endeavors);
	}
);
