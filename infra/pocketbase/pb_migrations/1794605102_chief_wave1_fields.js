/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — the wave 1 fields the screens write that 1794605100 left out.
 * A new file rather than an edit, because 1794605100 has already run.
 *
 *   organizations.code   the exact Build type code (C, B, CO, CC, DO, DB,
 *                        P, DN, CN). `kind` stays the coarse class that
 *                        net worth and runway read; apps/chief derives it
 *                        from the code (src/lib/orgtypes.js), so the nine
 *                        codes round-trip instead of folding into "other".
 *   people.spheres       sphere keys as JSON. A Chief can invent a sphere
 *                        for one contact ("Australian Rugby") without
 *                        making a sphere record first.
 *   people.cadence       how often to be in touch ("Weekly").
 *
 * Deliberately not added: an organization's swatch or hue (how it looks
 * follows from its spheres and type), and a person's organization (the
 * organization points at its person, decision 3).
 */
migrate(
	(app) => {
		const orgs = app.findCollectionByNameOrId('organizations');
		orgs.fields.add(
			new SelectField({
				name: 'code',
				maxSelect: 1,
				values: ['C', 'B', 'CO', 'CC', 'DO', 'DB', 'P', 'DN', 'CN']
			})
		);
		app.save(orgs);

		const people = app.findCollectionByNameOrId('people');
		people.fields.add(new JSONField({ name: 'spheres', maxSize: 4000 }));
		people.fields.add(new TextField({ name: 'cadence', max: 40 }));
		app.save(people);
	},
	(app) => {
		const orgs = app.findCollectionByNameOrId('organizations');
		orgs.fields.removeByName('code');
		app.save(orgs);

		const people = app.findCollectionByNameOrId('people');
		people.fields.removeByName('spheres');
		people.fields.removeByName('cadence');
		app.save(people);
	}
);
