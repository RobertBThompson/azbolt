/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 20 (PocketBase 0.40 JSVM): the People / Organizations
 * model (plan after the first round of testing, section 5).
 *
 *   organizations.outside   new: a people-less organization from outside
 *                           your world (a lender, a payee). Kept out of the
 *                           front views by default.
 *   organizations.is_me     new: "This is me". Shows as Us.
 *
 *   Every person gets a Person Org (5b): an individual (C) organization
 *   with the same name, pointing at the person, in the person's spheres.
 *   Only people who have none get one. If the name is already taken by
 *   another organization of the same account, " (Person)" is added.
 *
 *   A task's person moves to that person's Person Org (5c):
 *     · a task with no organization and no endeavor gets the Person Org
 *       as its organization;
 *     · otherwise, a task with nobody in "Done by" gets the Person Org
 *       there;
 *     · otherwise the task keeps its person, unchanged, and is listed in
 *       the log for you to look at.
 *   A moved task's person is cleared.
 *
 * Everything created or moved is written to chief_wave20.json in the
 * data folder. Nothing is deleted.
 *
 * Way back: moved tasks get their person back and the field set on them
 * is cleared again; the Person Orgs this wave made are deleted when
 * nothing else points at them yet; the two fields are removed.
 *
 * Reporting lines (reporting.who, reports_to) still point at people.
 * Moving them to organizations is a later wave.
 */

/** @param {core.App} app */
function logPath(app) {
	return $filepath.join(app.dataDir(), 'chief_wave20.json');
}

/** @param {core.App} app @param {string} name @param {string} owner */
function nameTaken(app, name, owner) {
	try {
		const hit = app.findRecordsByFilter(
			'organizations',
			'owner = {:o} && name = {:n}',
			'',
			1,
			0,
			{ o: owner, n: name }
		);
		return hit.length > 0;
	} catch (e) {
		return false;
	}
}

/** Fields that can point at an organization, by collection. */
const ORG_REFS = {
	tasks: ['organization', 'done_by'],
	endeavors: ['organization'],
	asset_links: ['from_org'],
	org_links: ['from_org', 'to_org'],
	liabilities: ['lender', 'borrower'],
	cash_entries: ['payee_org'],
	plans: ['organization']
};

/** True when any record still points at this organization. @param {core.App} app @param {string} id */
function inUse(app, id) {
	for (const col of Object.keys(ORG_REFS)) {
		for (const f of ORG_REFS[col]) {
			try {
				if (app.findRecordsByFilter(col, f + ' = {:id}', '', 1, 0, { id: id }).length) return true;
			} catch (e) {
				// That collection or field does not exist here.
			}
		}
	}
	return false;
}

/** @param {core.Record} p */
function fullName(p) {
	const n = [p.getString('first_name'), p.getString('last_name')]
		.map((s) => String(s || '').trim())
		.filter((s) => s)
		.join(' ');
	return n || 'Someone';
}

migrate(
	(app) => {
		const orgs = app.findCollectionByNameOrId('organizations');
		let changed = false;
		if (!orgs.fields.getByName('outside')) {
			orgs.fields.add(new BoolField({ name: 'outside' }));
			changed = true;
		}
		if (!orgs.fields.getByName('is_me')) {
			orgs.fields.add(new BoolField({ name: 'is_me' }));
			changed = true;
		}
		if (changed) app.save(orgs);

		/** @type {{ personOrgs: { org: string, person: string, owner: string }[], tasks: { task: string, who: string, set: string, org: string }[], kept: { task: string, who: string }[] }} */
		const log = { personOrgs: [], tasks: [], kept: [] };

		/* 5b: a Person Org for every person who has none. */
		/** @type {Record<string, string>} person id → Person Org id */
		const orgOf = {};
		for (const o of app.findRecordsByFilter('organizations', "person != ''", 'created', 0, 0)) {
			const pid = o.getString('person');
			if (pid && !orgOf[pid]) orgOf[pid] = o.id;
		}
		for (const p of app.findRecordsByFilter('people', '', 'created', 0, 0)) {
			if (orgOf[p.id]) continue;
			const owner = p.getString('owner');
			let name = fullName(p).slice(0, 110);
			if (nameTaken(app, name, owner)) name = name + ' (Person)';
			if (nameTaken(app, name, owner)) name = name + ' ' + p.id.slice(0, 4);
			const rec = new Record(orgs);
			rec.set('name', name);
			rec.set('kind', 'individual');
			rec.set('code', 'C');
			rec.set('person', p.id);
			rec.set('spheres', p.get('spheres') || []);
			rec.set('owner', owner);
			app.saveNoValidate(rec);
			orgOf[p.id] = rec.id;
			log.personOrgs.push({ org: rec.id, person: p.id, owner: owner });
		}

		/* 5c: a task's person moves to their Person Org. */
		for (const t of app.findRecordsByFilter('tasks', "who != ''", 'created', 0, 0)) {
			const who = t.getString('who');
			const porg = orgOf[who];
			if (!porg) {
				log.kept.push({ task: t.id, who: who });
				continue;
			}
			let set = '';
			if (!t.getString('organization') && !t.getString('endeavor')) {
				t.set('organization', porg);
				set = 'organization';
			} else if (!t.getString('done_by')) {
				t.set('done_by', porg);
				set = 'done_by';
			} else {
				log.kept.push({ task: t.id, who: who });
				continue;
			}
			t.set('who', '');
			app.saveNoValidate(t);
			log.tasks.push({ task: t.id, who: who, set: set, org: porg });
		}

		$os.writeFile(logPath(app), JSON.stringify(log), 0o644);
		console.log(
			'[chief wave 20] Person Orgs made: ' + log.personOrgs.length +
				', tasks moved: ' + log.tasks.length +
				', tasks kept on their person: ' + log.kept.length
		);
	},
	(app) => {
		const path = logPath(app);
		let raw = '{}';
		try {
			raw = $os.readFile(path);
		} catch (e) {
			raw = '{}';
		}
		if (typeof raw !== 'string') {
			const bytes = raw;
			raw = '';
			for (let i = 0; i < bytes.length; i++) raw += String.fromCharCode(bytes[i]);
		}
		/** @type {any} */
		let log = {};
		try {
			log = JSON.parse(raw) || {};
		} catch (e) {
			log = {};
		}

		for (const row of log.tasks || []) {
			let t = null;
			try {
				t = app.findRecordById('tasks', row.task);
			} catch (e) {
				continue;
			}
			if (t.getString(row.set) === row.org) t.set(row.set, '');
			if (!t.getString('who')) t.set('who', row.who);
			app.saveNoValidate(t);
		}

		for (const row of log.personOrgs || []) {
			let o = null;
			try {
				o = app.findRecordById('organizations', row.org);
			} catch (e) {
				continue;
			}
			// Something points at it now (a task, an asset, a link): it stays.
			if (inUse(app, o.id)) continue;
			try {
				app.delete(o);
			} catch (e) {}
		}

		const orgs = app.findCollectionByNameOrId('organizations');
		let changed = false;
		for (const f of ['outside', 'is_me']) {
			if (orgs.fields.getByName(f)) {
				orgs.fields.removeByName(f);
				changed = true;
			}
		}
		if (changed) app.save(orgs);
		try {
			$os.remove(path);
		} catch (e) {}
	}
);
