/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — an endeavor that moves to another organization takes its tasks
 * with it (decision 17), in the same save, so a task is never left in an
 * organization its endeavor has left.
 *
 * The app moves them too, so Chief still works when PocketBase runs
 * without this folder (--hooksDir); with it, the move is one transaction.
 */
onRecordUpdate((e) => {
	const before = e.record.original().getString('organization');
	e.next();
	const org = e.record.getString('organization');
	if (!org || org === before) return;
	const tasks = e.app.findRecordsByFilter('tasks', 'endeavor = {:id} && organization != {:org}', '', 0, 0, {
		id: e.record.id,
		org: org
	});
	for (const t of tasks) {
		t.set('organization', org);
		e.app.save(t);
	}
}, 'endeavors');
