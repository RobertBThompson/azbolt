/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 3 (PocketBase 0.40 JSVM): only people and organizations
 * touch spheres (decision 16).
 *
 *   organizations.spheres  the spheres an organization works in. Everything
 *                          else finds its sphere through an organization:
 *                          an asset through the organizations that own it,
 *                          a task through its organization.
 *   endeavors              new, small: a name, the organization it belongs
 *                          to (required, fixed once made), an outcome, a
 *                          state. Tasks go up to endeavors, endeavors to
 *                          organizations.
 *   tasks                  `organization` (required on new tasks; older ones
 *                          may be empty) and `endeavor`, now a relation to
 *                          an endeavor instead of a text key. When a task has
 *                          an endeavor, its organization is the endeavor's:
 *                          the API rules refuse any other. `sphere` is gone.
 *   assets                 `spheres` is gone.
 *   jots                   `organization`: Sphere it now picks the
 *                          organization a jot belongs in, and the jot carries
 *                          it into the task it becomes. Older jots keep their
 *                          `spheres` (legacy, no longer written), because no
 *                          organization can be worked out from a sphere.
 *   users.chief_seeded     set once an account has been given the sample
 *                          records, so emptying an account later does not
 *                          bring them back.
 *
 * Nothing is lost on the way. A task's old endeavor key becomes an endeavor
 * record when the task's organization can be found (the account's Chief
 * organization, or its only one); otherwise the key, and every old sphere
 * link, is kept in the row's notes as a tag like "[sphere: Family]", which
 * the down migration reads back.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

/** @param {string} f @param {boolean} [multi] */
function ownRel(f, multi = false) {
	const empty = multi ? `${f}:length = 0` : `${f} = ''`;
	const bodyEmpty = multi ? `@request.body.${f}:length = 0` : `@request.body.${f} = ''`;
	return {
		create: `(${empty} || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || ${bodyEmpty} || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** "australian rugby" → "Australian Rugby" */
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

/* The wave 2 rules, for the way back. */
const W2_ASSET_CREATE = `${CREATE_OWN} && ${ownRel('parent').create} && ${ownRel('spheres', true).create}`;
const W2_ASSET_UPDATE = `${UPDATE_OWN} && ${ownRel('parent').update} && ${ownRel('spheres', true).update} && (@request.body.parent:isset = false || @request.body.parent != id)`;
const W2_TASK_CREATE = `${CREATE_OWN} && ${ownRel('who').create} && ${ownRel('sphere').create}`;
const W2_TASK_UPDATE = `${UPDATE_OWN} && ${ownRel('who').update} && ${ownRel('sphere').update}`;

/* Wave 3 rules. */
const W3_ASSET_CREATE = `${CREATE_OWN} && ${ownRel('parent').create}`;
const W3_ASSET_UPDATE = `${UPDATE_OWN} && ${ownRel('parent').update} && (@request.body.parent:isset = false || @request.body.parent != id)`;
const TASK_WHO_CREATE = `${CREATE_OWN} && ${ownRel('who').create}`;
const TASK_WHO_UPDATE = `${UPDATE_OWN} && ${ownRel('who').update}`;
// A new task has an organization of this account's; an endeavor, when set,
// is this account's and belongs to that same organization.
const W3_TASK_CREATE =
	`${TASK_WHO_CREATE} && organization != '' && organization.owner = @request.auth.id` +
	` && (endeavor = '' || (endeavor.owner = @request.auth.id && endeavor.organization = organization))`;
// Organization and endeavor change together or not at all, so the pair
// is always checked as a pair. An older task with no organization can
// still change everything else.
const W3_TASK_UPDATE =
	`${TASK_WHO_UPDATE} && ((@request.body.organization:isset = false && @request.body.endeavor:isset = false)` +
	` || (@request.body.organization:isset = true && @request.body.endeavor:isset = true` +
	` && @request.body.organization != '' && @request.body.organization.owner = @request.auth.id` +
	` && (@request.body.endeavor = '' || (@request.body.endeavor.owner = @request.auth.id` +
	` && @request.body.endeavor.organization = @request.body.organization))))`;

const ORG_SPHERES = ownRel('spheres', true);
const JOT_ORG = ownRel('organization');

/** Appends a tag line to a row's notes. */
function tag(rec, label, value) {
	const notes = rec.getString('notes');
	rec.set('notes', `${notes}${notes ? '\n' : ''}[${label}: ${value}]`);
}

/** Reads and removes this migration's tags from a row's notes. */
function untag(rec) {
	/** @type {Record<string, string>} */
	const found = {};
	const notes = rec.getString('notes').replace(/\n?\[(sphere|spheres|endeavor): ([^\]]*)\]/g, (_, k, v) => {
		found[k] = v;
		return '';
	});
	rec.set('notes', notes);
	return found;
}

/** @param {any} app @param {string} id */
function sphereName(app, id) {
	try {
		return app.findRecordById('spheres', id).getString('name');
	} catch (e) {
		return '';
	}
}

/** @param {any} app @param {string} owner @param {string} name */
function sphereIdByName(app, owner, name) {
	const key = name.trim().toLowerCase();
	if (!key) return '';
	const hit = app
		.findRecordsByFilter('spheres', 'owner = {:o}', '', 0, 0, { o: owner })
		.find((s) => s.getString('name').toLowerCase() === key);
	return hit ? hit.id : '';
}

migrate(
	(app) => {
		const spheresId = app.findCollectionByNameOrId('spheres').id;

		/* ── users.chief_seeded ──────────────────────────────────────── */
		const users = app.findCollectionByNameOrId('users');
		users.fields.add(new BoolField({ name: 'chief_seeded' }));
		app.save(users);

		/* ── organizations.spheres ───────────────────────────────────── */
		const orgs = app.findCollectionByNameOrId('organizations');
		orgs.fields.add(new RelationField({ name: 'spheres', maxSelect: 999, cascadeDelete: false, collectionId: spheresId }));
		orgs.createRule = `${orgs.createRule} && ${ORG_SPHERES.create}`;
		orgs.updateRule = `${orgs.updateRule} && ${ORG_SPHERES.update}`;
		app.save(orgs);

		/* ── endeavors ───────────────────────────────────────────────── */
		const usersId = users.id;
		const endeavors = new Collection({
			type: 'base',
			name: 'endeavors',
			listRule: OWNER_ONLY,
			viewRule: OWNER_ONLY,
			createRule: `${CREATE_OWN} && organization.owner = @request.auth.id`,
			// The organization is fixed: its tasks are that organization's.
			updateRule: `${UPDATE_OWN} && @request.body.organization:isset = false`,
			deleteRule: OWNER_ONLY,
			fields: [
				{ name: 'name', type: 'text', required: true, presentable: true, max: 160 },
				{ name: 'organization', type: 'relation', required: true, maxSelect: 1, cascadeDelete: false, collectionId: orgs.id },
				// "What will be true when this succeeds", one sentence.
				{ name: 'outcome', type: 'text', max: 240 },
				{ name: 'state', type: 'select', maxSelect: 1, values: ['now', 'next', 'someday', 'done'] },
				{ name: 'notes', type: 'text', max: 5000 },
				{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
				{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
				{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
			],
			indexes: [
				'CREATE INDEX idx_endeavors_owner ON endeavors (owner)',
				'CREATE INDEX idx_endeavors_org ON endeavors (organization)'
			]
		});
		app.save(endeavors);

		/* ── tasks: organization + endeavor relation, no sphere ──────── */
		const tasks = app.findCollectionByNameOrId('tasks');
		const taskData = app.findAllRecords('tasks').map((r) => ({
			id: r.id,
			owner: r.getString('owner'),
			endeavor: r.getString('endeavor').trim(),
			sphere: r.getString('sphere')
		}));
		tasks.fields.removeByName('sphere');
		tasks.fields.removeByName('endeavor');
		tasks.createRule = TASK_WHO_CREATE;
		tasks.updateRule = TASK_WHO_UPDATE;
		app.save(tasks);
		tasks.fields.add(new RelationField({ name: 'organization', maxSelect: 1, cascadeDelete: false, collectionId: orgs.id }));
		tasks.fields.add(new RelationField({ name: 'endeavor', maxSelect: 1, cascadeDelete: false, collectionId: endeavors.id }));
		tasks.addIndex('idx_tasks_org', false, 'organization', '');
		tasks.addIndex('idx_tasks_endeavor', false, 'endeavor', '');
		tasks.createRule = W3_TASK_CREATE;
		tasks.updateRule = W3_TASK_UPDATE;
		app.save(tasks);

		/** @type {Record<string, string>} owner → organization a task falls back to */
		const home = {};
		const homeOf = (owner) => {
			if (Object.hasOwn(home, owner)) return home[owner];
			const mine = app.findRecordsByFilter('organizations', 'owner = {:o}', '', 0, 0, { o: owner });
			const chief = mine.find((o) => o.getBool('is_chief'));
			home[owner] = chief ? chief.id : mine.length === 1 ? mine[0].id : '';
			return home[owner];
		};
		for (const t of taskData) {
			const rec = app.findRecordById('tasks', t.id);
			const org = homeOf(t.owner);
			if (org) rec.set('organization', org);
			if (t.endeavor) {
				if (org) {
					const name = title(t.endeavor.replace(/-/g, ' '));
					let e = app
						.findRecordsByFilter('endeavors', 'owner = {:o} && organization = {:g}', '', 0, 0, { o: t.owner, g: org })
						.find((x) => x.getString('name').toLowerCase() === name.toLowerCase());
					if (!e) {
						e = new Record(endeavors);
						e.set('name', name);
						e.set('organization', org);
						e.set('state', 'now');
						e.set('owner', t.owner);
						app.save(e);
					}
					rec.set('endeavor', e.id);
				} else {
					tag(rec, 'endeavor', t.endeavor);
				}
			}
			if (t.sphere) {
				const n = sphereName(app, t.sphere);
				if (n) tag(rec, 'sphere', n);
			}
			app.save(rec);
		}

		/* ── assets: no spheres ──────────────────────────────────────── */
		const assets = app.findCollectionByNameOrId('assets');
		const assetSpheres = app
			.findAllRecords('assets')
			.map((r) => ({ id: r.id, names: r.getStringSlice('spheres').map((s) => sphereName(app, s)).filter(Boolean) }))
			.filter((a) => a.names.length);
		assets.fields.removeByName('spheres');
		assets.createRule = W3_ASSET_CREATE;
		assets.updateRule = W3_ASSET_UPDATE;
		app.save(assets);
		for (const a of assetSpheres) {
			const rec = app.findRecordById('assets', a.id);
			tag(rec, 'spheres', a.names.join(', '));
			app.save(rec);
		}

		/* ── jots.organization ───────────────────────────────────────── */
		const jots = app.findCollectionByNameOrId('jots');
		jots.fields.add(new RelationField({ name: 'organization', maxSelect: 1, cascadeDelete: false, collectionId: orgs.id }));
		jots.createRule = `${jots.createRule} && ${JOT_ORG.create}`;
		jots.updateRule = `${jots.updateRule} && ${JOT_ORG.update}`;
		app.save(jots);
	},
	(app) => {
		const spheresId = app.findCollectionByNameOrId('spheres').id;
		const strip = (rule, part) => String(rule ?? '').replace(` && ${part}`, '');

		/* ── jots ────────────────────────────────────────────────────── */
		const jots = app.findCollectionByNameOrId('jots');
		jots.createRule = strip(jots.createRule, JOT_ORG.create);
		jots.updateRule = strip(jots.updateRule, JOT_ORG.update);
		jots.fields.removeByName('organization');
		app.save(jots);

		/* ── assets: spheres back, from the tags ─────────────────────── */
		const assets = app.findCollectionByNameOrId('assets');
		assets.fields.add(new RelationField({ name: 'spheres', maxSelect: 999, cascadeDelete: false, collectionId: spheresId }));
		assets.createRule = W2_ASSET_CREATE;
		assets.updateRule = W2_ASSET_UPDATE;
		app.save(assets);
		for (const rec of app.findAllRecords('assets')) {
			const found = untag(rec);
			if (!found.spheres) continue;
			const owner = rec.getString('owner');
			rec.set(
				'spheres',
				found.spheres
					.split(',')
					.map((n) => sphereIdByName(app, owner, n))
					.filter(Boolean)
			);
			app.save(rec);
		}

		/* ── tasks: endeavor key and sphere back ─────────────────────── */
		const tasks = app.findCollectionByNameOrId('tasks');
		const taskData = app.findAllRecords('tasks').map((r) => {
			let key = '';
			const eid = r.getString('endeavor');
			if (eid) {
				try {
					key = app.findRecordById('endeavors', eid).getString('name').toLowerCase().replace(/\s+/g, '-');
				} catch (e) {
					key = '';
				}
			}
			return { id: r.id, key };
		});
		tasks.createRule = TASK_WHO_CREATE;
		tasks.updateRule = TASK_WHO_UPDATE;
		tasks.removeIndex('idx_tasks_org');
		tasks.removeIndex('idx_tasks_endeavor');
		tasks.fields.removeByName('organization');
		tasks.fields.removeByName('endeavor');
		app.save(tasks);
		tasks.fields.add(new TextField({ name: 'endeavor', max: 60 }));
		tasks.fields.add(new RelationField({ name: 'sphere', maxSelect: 1, cascadeDelete: false, collectionId: spheresId }));
		tasks.createRule = W2_TASK_CREATE;
		tasks.updateRule = W2_TASK_UPDATE;
		app.save(tasks);
		for (const t of taskData) {
			const rec = app.findRecordById('tasks', t.id);
			const found = untag(rec);
			rec.set('endeavor', (t.key || found.endeavor || '').slice(0, 60));
			if (found.sphere) rec.set('sphere', sphereIdByName(app, rec.getString('owner'), found.sphere));
			app.save(rec);
		}

		/* ── endeavors, organizations.spheres, users.chief_seeded ────── */
		try {
			app.delete(app.findCollectionByNameOrId('endeavors'));
		} catch (e) {
			// already gone
		}
		const orgs = app.findCollectionByNameOrId('organizations');
		orgs.createRule = strip(orgs.createRule, ORG_SPHERES.create);
		orgs.updateRule = strip(orgs.updateRule, ORG_SPHERES.update);
		orgs.fields.removeByName('spheres');
		app.save(orgs);
		const users = app.findCollectionByNameOrId('users');
		users.fields.removeByName('chief_seeded');
		app.save(users);
	}
);
