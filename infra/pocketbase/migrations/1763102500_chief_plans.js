// PocketBase runs these in its own JS runtime, where `migrate`,
// `Collection`, `RelationField` and `app` are globals. They are not
// Node modules.

/**
 * Business plans (Robert, "UX Levels", 2 Dec 2026).
 *
 * "Business Plans are my mind mapping out the sphere and its future." A
 * plan belongs to a sphere and grows by level:
 *
 * 2. "A business plan in two points": `title` and `purpose`.
 * 3. The usual sections, still writing: `summary`, `does` (what it
 *    does), `runs` (who runs it), `ownership`, `operations`, `goals`
 *    (near-term goals).
 * 4. "When I look at a paragraph in the business plan, at some point I
 *    will want to push that to an endeavor or create an asset." What is
 *    pushed goes to an organization, never to the sphere, and points
 *    back at the plan it came from: `endeavors.from_plan` and
 *    `assets.from_plan`.
 *
 * Deleting a sphere deletes its plans; what they pushed stays, without
 * the pointer.
 */
migrate(
	function (app) {
		const spheres = app.findCollectionByNameOrId('spheres');
		if (!exists(app, 'plans')) {
			const users = app.findCollectionByNameOrId('users');
			const text = (name, max) => ({ name, type: 'text', max });
			app.save(
				new Collection({
					name: 'plans',
					type: 'base',
					listRule: 'owner = @request.auth.id',
					viewRule: 'owner = @request.auth.id',
					createRule: "@request.auth.id != '' && owner = @request.auth.id",
					updateRule: 'owner = @request.auth.id',
					deleteRule: 'owner = @request.auth.id',
					fields: [
						{
							name: 'sphere',
							type: 'relation',
							required: true,
							maxSelect: 1,
							cascadeDelete: true,
							collectionId: spheres.id
						},
						{ name: 'title', type: 'text', required: true, presentable: true, max: 200 },
						text('purpose', 2000),
						text('summary', 20000),
						text('does', 20000),
						text('runs', 20000),
						text('ownership', 20000),
						text('operations', 20000),
						text('goals', 20000),
						{ name: 'archived', type: 'date' },
						{
							name: 'owner',
							type: 'relation',
							required: true,
							maxSelect: 1,
							cascadeDelete: true,
							collectionId: users.id
						},
						{ name: 'created', type: 'autodate', onCreate: true },
						{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
					],
					indexes: ['CREATE INDEX idx_plans_owner_sphere ON plans (owner, sphere)']
				})
			);
		}
		const plans = app.findCollectionByNameOrId('plans');
		for (const name of ['endeavors', 'assets']) {
			const c = app.findCollectionByNameOrId(name);
			if (c.fields.getByName('from_plan')) continue;
			c.fields.add(
				new RelationField({
					name: 'from_plan',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: plans.id
				})
			);
			app.save(c);
		}
	},
	function (app) {
		for (const name of ['endeavors', 'assets']) {
			const c = app.findCollectionByNameOrId(name);
			if (!c.fields.getByName('from_plan')) continue;
			c.fields.removeByName('from_plan');
			app.save(c);
		}
		if (exists(app, 'plans')) app.delete(app.findCollectionByNameOrId('plans'));
	}
);

function exists(app, name) {
	try {
		return !!app.findCollectionByNameOrId(name);
	} catch (err) {
		return false;
	}
}
