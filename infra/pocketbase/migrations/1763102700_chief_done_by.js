// PocketBase runs these in its own JS runtime, where `migrate`,
// `Record`, `RelationField`, `BoolField` and `app` are globals. They are
// not Node modules.

/**
 * Who owns a task and who does it (stakes and sight, step 2; Robert,
 * 2 Dec: "Credit goes to the owner, and the work shows up in the doer's
 * sphere").
 *
 * - The owner is the organization of the task's endeavor, as before.
 * - `tasks.done_by`: the organization carrying it out. Empty is the
 *   Chief.
 * - `endeavors.general`: an organization's default endeavor, "General",
 *   made the first time a task for that organization needs one. It
 *   replaces "Build <Sphere>" as where a task goes when nothing else is
 *   named.
 *
 * Last round's `tasks.organization` ("who it is for") moves across. A
 * task that had one goes under that organization's General endeavor when
 * it had no endeavor, or only the "Build <Sphere>" one Task It chose for
 * it. That is what Task It now does. A task under an endeavor someone
 * picked keeps it. The field itself is left in place and no longer
 * written.
 */
migrate(
	function (app) {
		const tasks = app.findCollectionByNameOrId('tasks');
		const endeavors = app.findCollectionByNameOrId('endeavors');
		const orgs = app.findCollectionByNameOrId('organizations');
		if (!tasks.fields.getByName('done_by')) {
			tasks.fields.add(
				new RelationField({
					name: 'done_by',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: orgs.id
				})
			);
			app.save(tasks);
		}
		if (!endeavors.fields.getByName('general')) {
			endeavors.fields.add(new BoolField({ name: 'general' }));
			app.save(endeavors);
		}

		/** @type {Record<string, any>} one General endeavor per organization */
		const generals = {};
		const generalFor = (org, owner) => {
			if (generals[org]) return generals[org];
			let found = null;
			try {
				found = app.findFirstRecordByFilter(
					'endeavors',
					'organization = {:org} && general = true && archived = null',
					{ org }
				);
			} catch (err) {
				found = null;
			}
			if (!found) {
				found = new Record(endeavors);
				found.set('name', 'General');
				found.set('outcome', '');
				found.set('organization', org);
				found.set('stage', 'Now');
				found.set('general', true);
				found.set('owner', owner);
				app.save(found);
			}
			generals[org] = found;
			return found;
		};

		for (const t of app.findAllRecords('tasks')) {
			const org = t.getString('organization');
			if (!org) continue;
			const was = t.getString('endeavor');
			let chosen = false;
			if (was) {
				try {
					const e = app.findRecordById('endeavors', was);
					/* A Build endeavor was only Task It's default; any other was picked. */
					chosen = !e.getString('sphere');
				} catch (err) {
					chosen = false;
				}
			}
			if (chosen) continue;
			const g = generalFor(org, t.getString('owner'));
			t.set('endeavor', g.id);
			app.save(t);
		}
	},
	function (app) {
		const tasks = app.findCollectionByNameOrId('tasks');
		if (tasks.fields.getByName('done_by')) {
			tasks.fields.removeByName('done_by');
			app.save(tasks);
		}
		const endeavors = app.findCollectionByNameOrId('endeavors');
		if (endeavors.fields.getByName('general')) {
			endeavors.fields.removeByName('general');
			app.save(endeavors);
		}
	}
);
