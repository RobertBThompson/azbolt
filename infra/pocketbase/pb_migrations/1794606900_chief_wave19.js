/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 19 (PocketBase 0.40 JSVM): Now / Soon / Later for people
 * and organizations (plan after the first round of testing, section 2).
 *
 *   people.stage          now, soon, later, or done. Empty reads as now.
 *   organizations.stage   the same.
 *
 * Tasks (tasks.state) and assets (assets.stage, wave 9) already have
 * theirs. No rows are written: an empty stage is shown as Now, so every
 * existing person and organization starts at the top of its list.
 *
 * Way back: the two fields are removed, and any stages set are lost
 * with them.
 */

const STAGES = ['now', 'soon', 'later', 'done'];
const COLLECTIONS = ['people', 'organizations'];

migrate(
	(app) => {
		for (const name of COLLECTIONS) {
			const col = app.findCollectionByNameOrId(name);
			if (col.fields.getByName('stage')) continue;
			col.fields.add(new SelectField({ name: 'stage', values: STAGES, maxSelect: 1 }));
			app.save(col);
		}
	},
	(app) => {
		for (const name of COLLECTIONS) {
			const col = app.findCollectionByNameOrId(name);
			if (!col.fields.getByName('stage')) continue;
			col.fields.removeByName('stage');
			app.save(col);
		}
	}
);
