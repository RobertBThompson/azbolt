/// <reference path="../pb_data/types.d.ts" />
/**
 * Wave 12: endeavor stages match tasks and assets.
 *
 * Endeavors were Now / Next / Someday / Done. They become Now / Soon /
 * Later / Done: Next becomes Soon, Someday becomes Later, and Now and
 * Done stay as they are. The old values are allowed for a moment so the
 * rows can be moved, then dropped.
 */
migrate(
	(app) => {
		const col = app.findCollectionByNameOrId('endeavors');
		const field = col.fields.getByName('state');
		field.values = ['now', 'next', 'someday', 'soon', 'later', 'done'];
		app.save(col);

		app.db().newQuery("UPDATE endeavors SET state = 'soon' WHERE state = 'next'").execute();
		app.db().newQuery("UPDATE endeavors SET state = 'later' WHERE state = 'someday'").execute();

		const again = app.findCollectionByNameOrId('endeavors');
		again.fields.getByName('state').values = ['now', 'soon', 'later', 'done'];
		app.save(again);
	},
	(app) => {
		const col = app.findCollectionByNameOrId('endeavors');
		col.fields.getByName('state').values = ['now', 'next', 'someday', 'soon', 'later', 'done'];
		app.save(col);

		app.db().newQuery("UPDATE endeavors SET state = 'next' WHERE state = 'soon'").execute();
		app.db().newQuery("UPDATE endeavors SET state = 'someday' WHERE state = 'later'").execute();

		const again = app.findCollectionByNameOrId('endeavors');
		again.fields.getByName('state').values = ['now', 'next', 'someday', 'done'];
		app.save(again);
	}
);
