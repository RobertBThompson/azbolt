// PocketBase runs these in its own JS runtime, where `migrate`,
// `RelationField` and `app` are globals. They are not Node modules.

/**
 * Spheres branch (Robert, 2 Dec 2026): "Sub Spheres just become Spheres
 * and you can branch these if you want." Family can hold Kid1–Kid4, and
 * looking through Family includes them.
 *
 * `parent` is the sphere a branch sits inside, or empty for a sphere at
 * the top. A sphere is never its own parent, nor inside one of its own
 * branches: the app refuses those, so the tree has no loops.
 *
 * The 50% / 25% overlaps between spheres are retired with this change:
 * overlap happens on its own when an organization is in two spheres.
 * Their records are left where they are and no longer read.
 */
migrate(
	function (app) {
		const spheres = app.findCollectionByNameOrId('spheres');
		if (spheres.fields.getByName('parent')) return;
		spheres.fields.add(
			new RelationField({
				name: 'parent',
				maxSelect: 1,
				cascadeDelete: false,
				collectionId: spheres.id
			})
		);
		app.save(spheres);
	},
	function (app) {
		const spheres = app.findCollectionByNameOrId('spheres');
		if (!spheres.fields.getByName('parent')) return;
		spheres.fields.removeByName('parent');
		app.save(spheres);
	}
);
