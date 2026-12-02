// PocketBase runs these in its own JS runtime, where `migrate`,
// `Collection` and `app` are globals. They are not Node modules.

/**
 * Rules — the musts and must-nots (Robert, "UX Levels", 2 Dec 2026).
 *
 * "These are the 'must' do or do nots… following guidelines, osha,
 * boundaries, taxes, laws, etc." A rule sits next to endeavors and tasks
 * on the Action tab and grows by level:
 *
 * 1. `text`: the rule in the Chief's own words. Nothing else is needed.
 * 2. `organizations`: who it affects. Through them it is in their spheres.
 * 3. `endeavor`: the endeavor that follows it through; `watch`, the date
 *    to watch (April 15 for taxes), and `repeats` if it comes round
 *    again; `guards`, what it protects.
 * 4. Tasks under that endeavor, and whether the rule was kept or missed
 *    the last time it was checked: `outcome` and `outcome_on`.
 *
 * Deleting an organization or an endeavor leaves the rule, without it.
 */
migrate(
	function (app) {
		if (exists(app, 'rules')) return;
		const users = app.findCollectionByNameOrId('users');
		const orgs = app.findCollectionByNameOrId('organizations');
		const endeavors = app.findCollectionByNameOrId('endeavors');
		const collection = new Collection({
			name: 'rules',
			type: 'base',
			listRule: 'owner = @request.auth.id',
			viewRule: 'owner = @request.auth.id',
			createRule: "@request.auth.id != '' && owner = @request.auth.id",
			updateRule: 'owner = @request.auth.id',
			deleteRule: 'owner = @request.auth.id',
			fields: [
				{ name: 'text', type: 'text', required: true, presentable: true, max: 500 },
				{
					name: 'organizations',
					type: 'relation',
					maxSelect: 50,
					cascadeDelete: false,
					collectionId: orgs.id
				},
				{
					name: 'endeavor',
					type: 'relation',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: endeavors.id
				},
				{ name: 'watch', type: 'date' },
				{
					name: 'repeats',
					type: 'select',
					maxSelect: 1,
					values: ['Every year', 'Every month']
				},
				{ name: 'guards', type: 'text', max: 500 },
				{ name: 'outcome', type: 'select', maxSelect: 1, values: ['Kept', 'Missed'] },
				{ name: 'outcome_on', type: 'date' },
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
			indexes: ['CREATE INDEX idx_rules_owner_created ON rules (owner, created)']
		});
		app.save(collection);
	},
	function (app) {
		if (exists(app, 'rules')) app.delete(app.findCollectionByNameOrId('rules'));
	}
);

function exists(app, name) {
	try {
		return !!app.findCollectionByNameOrId(name);
	} catch (err) {
		return false;
	}
}
