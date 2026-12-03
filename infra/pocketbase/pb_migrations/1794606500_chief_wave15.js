/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 15 (PocketBase 0.40 JSVM): leaving a task's effect out.
 *
 * When a done task carries an expected effect on its asset, Chief offers
 * to record it in the asset's value log. "Leave it out" now dismisses
 * only that offer: the task keeps its expected effect, and it can still
 * be recorded later.
 *   tasks.effect_skipped   new: the offer was left out, nothing written
 *
 * Way back: the field is removed.
 */

migrate(
	(app) => {
		const tasks = app.findCollectionByNameOrId('tasks');
		if (!tasks.fields.getByName('effect_skipped')) {
			tasks.fields.add(new BoolField({ name: 'effect_skipped' }));
			app.save(tasks);
		}
	},
	(app) => {
		const tasks = app.findCollectionByNameOrId('tasks');
		if (tasks.fields.getByName('effect_skipped')) {
			tasks.fields.removeByName('effect_skipped');
			app.save(tasks);
		}
	}
);
