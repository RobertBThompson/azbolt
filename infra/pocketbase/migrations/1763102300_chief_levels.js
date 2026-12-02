// PocketBase runs these in its own JS runtime, where `migrate`,
// `Collection`, `Record` and `app` are globals. They are not Node modules.

/**
 * The UX levels (Robert, "Chief — UX Levels", 2 Dec 2026).
 *
 * - Endeavors move like tasks and assets: Now, Soon, Later, Done. They
 *   were Active, Planned, Done ("Align them when this is touched").
 *   Active becomes Now and Planned becomes Soon.
 * - An organization can be named before its type is chosen: "Name an
 *   organization … Type, members, assets, and endeavors are not
 *   required" at Level 1; the type is chosen at Level 3.
 * - A task can be tied to an organization, most often a person's own:
 *   "Tasks are tied to the Person Org (the associate), not to the Person
 *   contact alone." `tasks.organization` is who the task is for. It is
 *   separate from its endeavor, which still says what it is part of.
 */
migrate(
	function (app) {
		const endeavors = app.findCollectionByNameOrId('endeavors');
		const stage = endeavors.fields.getByName('stage');
		stage.values = ['Active', 'Planned', 'Now', 'Soon', 'Later', 'Done'];
		app.save(endeavors);
		const to = { Active: 'Now', Planned: 'Soon' };
		for (const r of app.findAllRecords('endeavors')) {
			const now = to[r.getString('stage')];
			if (now) {
				r.set('stage', now);
				app.save(r);
			}
		}
		stage.values = ['Now', 'Soon', 'Later', 'Done'];
		app.save(endeavors);

		const orgs = app.findCollectionByNameOrId('organizations');
		orgs.fields.getByName('code').required = false;
		app.save(orgs);

		const tasks = app.findCollectionByNameOrId('tasks');
		if (!tasks.fields.getByName('organization')) {
			tasks.fields.add(
				new RelationField({
					name: 'organization',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: orgs.id
				})
			);
			app.save(tasks);
		}
	},
	function (app) {
		const endeavors = app.findCollectionByNameOrId('endeavors');
		const stage = endeavors.fields.getByName('stage');
		stage.values = ['Active', 'Planned', 'Now', 'Soon', 'Later', 'Done'];
		app.save(endeavors);
		const back = { Now: 'Active', Soon: 'Planned', Later: 'Planned' };
		for (const r of app.findAllRecords('endeavors')) {
			const was = back[r.getString('stage')];
			if (was) {
				r.set('stage', was);
				app.save(r);
			}
		}
		stage.values = ['Active', 'Planned', 'Done'];
		app.save(endeavors);

		const tasks = app.findCollectionByNameOrId('tasks');
		if (tasks.fields.getByName('organization')) {
			tasks.fields.removeByName('organization');
			app.save(tasks);
		}
		// An organization's type stays optional: one saved without a type
		// could not be saved again if it were required.
	}
);
