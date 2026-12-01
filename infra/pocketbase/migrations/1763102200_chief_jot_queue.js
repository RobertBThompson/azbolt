// PocketBase runs these in its own JS runtime, where `migrate`,
// `Collection`, `Record` and `app` are globals. They are not Node modules.

/**
 * Every person is an organization, and a sphered jot waits in a queue
 * (Robert, 1 Dec 2026).
 *
 * A person is a type C organization (decision 3); until now only the
 * Chief's own was made. Robert: "I added a person, and that should have
 * automatically added an organization." Each person without one gets a
 * type C organization of their own here, in the same spheres, and
 * `people.organization` points at it. The app makes one with every new
 * person from now on.
 *
 * Sphering a jot is two choices: the person or organization it is for,
 * then which of its spheres ("if I choose my wife, it will have church
 * and family next"). `jots.sphere` is that one sphere, always one the
 * organization is in. A sphered jot then waits under Task it, "in a
 * queue for action next", until it becomes a task (`task`) or is set
 * aside as needing none; `cleared` is when it left the queue either way.
 * Before this, a sphered jot was read by no screen at all.
 *
 * Organization names are unique per account, so a person whose name an
 * organization already has gets a number after it.
 */
migrate(
	function (app) {
		const spheres = app.findCollectionByNameOrId('spheres');
		const tasks = app.findCollectionByNameOrId('tasks');
		const jots = app.findCollectionByNameOrId('jots');
		if (!jots.fields.getByName('sphere')) {
			jots.fields.add(
				new RelationField({
					name: 'sphere',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: spheres.id
				})
			);
		}
		if (!jots.fields.getByName('cleared')) {
			jots.fields.add(new DateField({ name: 'cleared' }));
		}
		if (!jots.fields.getByName('task')) {
			jots.fields.add(
				new RelationField({
					name: 'task',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: tasks.id
				})
			);
		}
		app.save(jots);

		// Jots sphered before today were filed and then read by nothing.
		// With no `cleared` they come back into the Task it queue, where
		// they can be seen, tasked or set aside. (One tasked before today
		// was marked the same way, so it comes back too, once.)
		const orgs = app.findCollectionByNameOrId('organizations');
		for (const p of app.findAllRecords('people')) {
			if (p.getString('organization')) continue;
			const owner = p.getString('owner');
			const full = [p.getString('first_name'), p.getString('last_name')]
				.filter((s) => s.trim() !== '')
				.join(' ');
			const org = new Record(orgs);
			org.set('name', freeName(app, owner, full || 'Unnamed'));
			org.set('code', 'C');
			org.set('spheres', p.get('spheres'));
			org.set('owner', owner);
			app.save(org);
			p.set('organization', org.id);
			app.save(p);
		}
	},
	function (app) {
		const jots = app.findCollectionByNameOrId('jots');
		for (const name of ['sphere', 'cleared', 'task']) {
			if (jots.fields.getByName(name)) jots.fields.removeByName(name);
		}
		app.save(jots);
		// The organizations made for people are left in place: by now they
		// may own things, and deleting them would take that with them.
	}
);

/**
 * A name no organization of this owner has yet: the name itself, or the
 * name with the first free number after it.
 * @param {any} app
 * @param {string} owner
 * @param {string} name
 */
function freeName(app, owner, name) {
	for (let n = 1; n < 100; n++) {
		const tryName = n === 1 ? name : `${name} ${n}`;
		try {
			app.findFirstRecordByFilter('organizations', 'owner = {:o} && name = {:n}', {
				o: owner,
				n: tryName
			});
		} catch (_) {
			return tryName;
		}
	}
	return `${name} ${Date.now()}`;
}
