/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 4 (PocketBase 0.40 JSVM): the rest of the screens go live
 * (decisions 17–20).
 *
 *   endeavors.organization  may now change, to another organization of the
 *                           account's. Its tasks follow: the app moves them,
 *                           and pb_hooks/chief_endeavors.pb.js moves them on
 *                           the server too when PocketBase runs with it.
 *   milestones              new: the steps of an endeavor, done or not.
 *                           Progress is worked out from these, or from the
 *                           endeavor's tasks when it has none.
 *   reporting               new: who reports to whom, as what, since when
 *                           (the Structure screens). Both ends are People;
 *                           "reports to" may instead be words ("The board").
 *   jots                    `spheres` is gone (Sphere it picks an
 *                           organization, decision 16). `people` and `assets`
 *                           hold what Sphere it attaches.
 *   cash_entries.frequency  adds Quarterly and Yearly.
 *   users.chief_sample      what "Load sample data" wrote, so it is done once
 *                           and can be told apart later.
 *
 * Way back: jots get an empty `spheres` again (jots were sample-only before
 * this wave, so there is nothing to restore), and a Quarterly or Yearly cash
 * line becomes Monthly with its frequency kept in its notes as
 * "[frequency: Yearly]".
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

const ENDEAVOR_ORG_FIXED = '@request.body.organization:isset = false';
const ENDEAVOR_ORG_OWN = "(@request.body.organization:isset = false || (@request.body.organization != '' && @request.body.organization.owner = @request.auth.id))";

const JOT_SPHERES = ownRel('spheres', true);
const JOT_PEOPLE = ownRel('people', true);
const JOT_ASSETS = ownRel('assets', true);

/** Removes one " && part" from a rule. */
const strip = (rule, part) => String(rule ?? '').replace(` && ${part}`, '');

/** @param {string} name @param {any[]} fields @param {string[]} indexes @param {string} create @param {string} update */
function owned(app, name, fields, indexes, create, update) {
	const usersId = app.findCollectionByNameOrId('users').id;
	return new Collection({
		type: 'base',
		name,
		listRule: OWNER_ONLY,
		viewRule: OWNER_ONLY,
		createRule: `${CREATE_OWN} && ${create}`,
		updateRule: `${UPDATE_OWN} && ${update}`,
		deleteRule: OWNER_ONLY,
		fields: [
			...fields,
			{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
			{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
			{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
		],
		indexes: [`CREATE INDEX idx_${name}_owner ON ${name} (owner)`, ...indexes]
	});
}

migrate(
	(app) => {
		/* ── users.chief_sample ──────────────────────────────────────── */
		const users = app.findCollectionByNameOrId('users');
		users.fields.add(new JSONField({ name: 'chief_sample', maxSize: 200000 }));
		app.save(users);

		/* ── endeavors may move ──────────────────────────────────────── */
		const endeavors = app.findCollectionByNameOrId('endeavors');
		endeavors.updateRule = String(endeavors.updateRule).replace(ENDEAVOR_ORG_FIXED, ENDEAVOR_ORG_OWN);
		app.save(endeavors);

		/* ── milestones ──────────────────────────────────────────────── */
		app.save(
			owned(
				app,
				'milestones',
				[
					{ name: 'endeavor', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: endeavors.id },
					{ name: 'title', type: 'text', required: true, presentable: true, max: 160 },
					{ name: 'done', type: 'bool' },
					{ name: 'due', type: 'date' },
					{ name: 'sort', type: 'number', onlyInt: true }
				],
				['CREATE INDEX idx_milestones_endeavor ON milestones (endeavor)'],
				'endeavor.owner = @request.auth.id',
				// A milestone stays in its endeavor.
				'@request.body.endeavor:isset = false'
			)
		);

		/* ── reporting ───────────────────────────────────────────────── */
		const peopleId = app.findCollectionByNameOrId('people').id;
		const orgsId = app.findCollectionByNameOrId('organizations').id;
		const TO = ownRel('reports_to');
		const ORG = ownRel('organization');
		app.save(
			owned(
				app,
				'reporting',
				[
					{ name: 'who', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: peopleId },
					{ name: 'reports_to', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: peopleId },
					// When the one reported to is not a person in the Directory.
					{ name: 'reports_to_text', type: 'text', max: 120 },
					{ name: 'as', type: 'text', max: 120 },
					{ name: 'organization', type: 'relation', maxSelect: 1, cascadeDelete: false, collectionId: orgsId },
					{ name: 'since', type: 'date' },
					{ name: 'ended', type: 'date' },
					{ name: 'notes', type: 'text', max: 2000 }
				],
				['CREATE INDEX idx_reporting_who ON reporting (who)'],
				`who.owner = @request.auth.id && ${TO.create} && ${ORG.create} && (reports_to = '' || reports_to != who)`,
				// Who it is about is fixed; a different person is a different link.
				`@request.body.who:isset = false && ${TO.update} && ${ORG.update} && (@request.body.reports_to:isset = false || @request.body.reports_to != who)`
			)
		);

		/* ── jots: no spheres; people and assets ─────────────────────── */
		const jots = app.findCollectionByNameOrId('jots');
		jots.createRule = strip(jots.createRule, JOT_SPHERES.create);
		jots.updateRule = strip(jots.updateRule, JOT_SPHERES.update);
		jots.fields.removeByName('spheres');
		app.save(jots);
		const assetsId = app.findCollectionByNameOrId('assets').id;
		jots.fields.add(new RelationField({ name: 'people', maxSelect: 999, cascadeDelete: false, collectionId: peopleId }));
		jots.fields.add(new RelationField({ name: 'assets', maxSelect: 999, cascadeDelete: false, collectionId: assetsId }));
		jots.createRule = `${jots.createRule} && ${JOT_PEOPLE.create} && ${JOT_ASSETS.create}`;
		jots.updateRule = `${jots.updateRule} && ${JOT_PEOPLE.update} && ${JOT_ASSETS.update}`;
		app.save(jots);

		/* ── cash_entries.frequency ──────────────────────────────────── */
		const cash = app.findCollectionByNameOrId('cash_entries');
		cash.fields.getByName('frequency').values = ['Once', 'Monthly', 'Quarterly', 'Yearly'];
		app.save(cash);
	},
	(app) => {
		/* ── cash: Quarterly and Yearly back to Monthly, kept in notes ─ */
		for (const rec of app.findRecordsByFilter('cash_entries', "frequency = 'Quarterly' || frequency = 'Yearly'", '', 0, 0)) {
			const notes = rec.getString('notes');
			rec.set('notes', `${notes}${notes ? '\n' : ''}[frequency: ${rec.getString('frequency')}]`);
			rec.set('frequency', 'Monthly');
			app.save(rec);
		}
		const cash = app.findCollectionByNameOrId('cash_entries');
		cash.fields.getByName('frequency').values = ['Once', 'Monthly'];
		app.save(cash);

		/* ── jots: spheres back (empty), no people or assets ─────────── */
		const jots = app.findCollectionByNameOrId('jots');
		jots.createRule = strip(strip(jots.createRule, JOT_PEOPLE.create), JOT_ASSETS.create);
		jots.updateRule = strip(strip(jots.updateRule, JOT_PEOPLE.update), JOT_ASSETS.update);
		jots.fields.removeByName('people');
		jots.fields.removeByName('assets');
		app.save(jots);
		const spheresId = app.findCollectionByNameOrId('spheres').id;
		jots.fields.add(new RelationField({ name: 'spheres', maxSelect: 999, cascadeDelete: false, collectionId: spheresId }));
		// Back where wave 1 had it: straight after the owner rule.
		jots.createRule = String(jots.createRule).replace(CREATE_OWN, `${CREATE_OWN} && ${JOT_SPHERES.create}`);
		jots.updateRule = String(jots.updateRule).replace(UPDATE_OWN, `${UPDATE_OWN} && ${JOT_SPHERES.update}`);
		app.save(jots);

		/* ── reporting, milestones ───────────────────────────────────── */
		for (const name of ['reporting', 'milestones']) {
			try {
				app.delete(app.findCollectionByNameOrId(name));
			} catch (e) {
				// already gone
			}
		}

		/* ── endeavors: organization fixed again ─────────────────────── */
		// One that moved stays where it is now; its tasks are already there.
		const endeavors = app.findCollectionByNameOrId('endeavors');
		endeavors.updateRule = String(endeavors.updateRule).replace(ENDEAVOR_ORG_OWN, ENDEAVOR_ORG_FIXED);
		app.save(endeavors);

		const users = app.findCollectionByNameOrId('users');
		users.fields.removeByName('chief_sample');
		app.save(users);
	}
);
