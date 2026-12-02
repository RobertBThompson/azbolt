// PocketBase runs these in its own JS runtime, where `migrate`,
// `NumberField`, `SelectField`, `BoolField`, `RelationField` and `app`
// are globals. They are not Node modules.

/**
 * Rises and credit (stakes and sight, step 5).
 *
 * Robert's example: Child2 sweeps the kitchen, a task under Down Stairs
 * that raises Household Goodwill by one token. When it is marked done the
 * rise waits for the Chief's OK, "because a chore can be marked done
 * without being done", unless the asset is set to rise when done. Once
 * added, the new value is credited to the asset's owner and logged with
 * the task and who did it.
 *
 * - `tasks.gain_count`: what the task adds to a counted asset, in its
 *   unit (1 token). `gain` stays what it adds in dollars, for anything
 *   else and for ranking the work.
 * - `tasks.rise`: Waiting (for the Chief's OK), Added, or Declined
 *   ("not this time"). Empty until the task is done.
 * - `assets.rise_when_done`: add a task's rise as soon as it is done,
 *   without waiting.
 * - `valuations.task`, `valuations.done_by`, `valuations.added`: the
 *   task a value came from, the organization that did it, and how much
 *   that rise added in cents. Step 6's "Work" figure adds these up.
 */
migrate(
	function (app) {
		const tasks = app.findCollectionByNameOrId('tasks');
		let changed = false;
		if (!tasks.fields.getByName('gain_count')) {
			tasks.fields.add(new NumberField({ name: 'gain_count', min: 0 }));
			changed = true;
		}
		if (!tasks.fields.getByName('rise')) {
			tasks.fields.add(
				new SelectField({ name: 'rise', maxSelect: 1, values: ['Waiting', 'Added', 'Declined'] })
			);
			changed = true;
		}
		if (changed) app.save(tasks);

		const assets = app.findCollectionByNameOrId('assets');
		if (!assets.fields.getByName('rise_when_done')) {
			assets.fields.add(new BoolField({ name: 'rise_when_done' }));
			app.save(assets);
		}

		const values = app.findCollectionByNameOrId('valuations');
		const orgs = app.findCollectionByNameOrId('organizations');
		changed = false;
		if (!values.fields.getByName('task')) {
			values.fields.add(
				new RelationField({
					name: 'task',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: tasks.id
				})
			);
			changed = true;
		}
		if (!values.fields.getByName('done_by')) {
			values.fields.add(
				new RelationField({
					name: 'done_by',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: orgs.id
				})
			);
			changed = true;
		}
		if (!values.fields.getByName('added')) {
			values.fields.add(new NumberField({ name: 'added', onlyInt: true }));
			changed = true;
		}
		if (changed) app.save(values);
	},
	function (app) {
		const drop = (/** @type {string} */ name, /** @type {string[]} */ fields) => {
			const c = app.findCollectionByNameOrId(name);
			for (const f of fields) if (c.fields.getByName(f)) c.fields.removeByName(f);
			app.save(c);
		};
		drop('valuations', ['task', 'done_by', 'added']);
		drop('assets', ['rise_when_done']);
		drop('tasks', ['gain_count', 'rise']);
	}
);
