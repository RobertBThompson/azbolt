// PocketBase runs these in its own JS runtime, where `migrate`,
// `NumberField`, `RelationField` and `app` are globals. They are not
// Node modules.

/**
 * Owners and managers between organizations (stakes and sight, step 3).
 *
 * Robert, 2 Dec: "Shares doesn't mean control. Neither does Stake.
 * Neither does affiliation. Managers control endeavors and task, owners
 * get the benefits from assets." Ownership links already join one
 * organization to another, with roles Owner (a share) and Manager
 * (control). This adds:
 *
 * - `organizations.units`: how many shares the organization is split
 *   into. Household Group has six partners, so 6, one each: exactly a
 *   sixth, not 16.6%. Empty means the usual 10,000.
 * - `ownerships.endeavor`: a Manager link narrowed to one endeavor of
 *   the organization it manages ("Child2 leads Down Stairs"). Empty is
 *   the whole organization.
 *
 * The rules (no loops, never past the whole, control ends in a person)
 * are kept by the app, which says why when it refuses.
 */
migrate(
	function (app) {
		const orgs = app.findCollectionByNameOrId('organizations');
		if (!orgs.fields.getByName('units')) {
			orgs.fields.add(new NumberField({ name: 'units', onlyInt: true, min: 1 }));
			app.save(orgs);
		}
		const links = app.findCollectionByNameOrId('ownerships');
		if (!links.fields.getByName('endeavor')) {
			const endeavors = app.findCollectionByNameOrId('endeavors');
			links.fields.add(
				new RelationField({
					name: 'endeavor',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: endeavors.id
				})
			);
			app.save(links);
		}
	},
	function (app) {
		const orgs = app.findCollectionByNameOrId('organizations');
		if (orgs.fields.getByName('units')) {
			orgs.fields.removeByName('units');
			app.save(orgs);
		}
		const links = app.findCollectionByNameOrId('ownerships');
		if (links.fields.getByName('endeavor')) {
			links.fields.removeByName('endeavor');
			app.save(links);
		}
	}
);
