/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 21 (PocketBase 0.40 JSVM): Friend | Associate (plan after
 * the first round of testing, section 6).
 *
 *   people.friendship_level          1 to 10, how close a friend. Empty
 *                                    is not set yet.
 *   organizations.associate_level    1 to 10, how strong a working tie,
 *                                    on a Person Org (the associate side).
 *   organizations.work_email         the associate side's email. The
 *                                    person's own email stays personal.
 *
 * No rows are written.
 *
 * Way back: the three fields are removed, with any values set.
 */

const ADD = [
	['people', () => new NumberField({ name: 'friendship_level', min: 1, max: 10, onlyInt: true })],
	['organizations', () => new NumberField({ name: 'associate_level', min: 1, max: 10, onlyInt: true })],
	['organizations', () => new EmailField({ name: 'work_email' })]
];

migrate(
	(app) => {
		for (const [name, make] of ADD) {
			const col = app.findCollectionByNameOrId(name);
			const field = make();
			if (col.fields.getByName(field.name)) continue;
			col.fields.add(field);
			app.save(col);
		}
	},
	(app) => {
		for (const [name, make] of ADD) {
			const col = app.findCollectionByNameOrId(name);
			const field = make();
			if (!col.fields.getByName(field.name)) continue;
			col.fields.removeByName(field.name);
			app.save(col);
		}
	}
);
