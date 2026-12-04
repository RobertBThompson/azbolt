/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 23 (PocketBase 0.40 JSVM): reporting lines run between
 * organizations (plan after the first round of testing, section 5:
 * "move reporting to Person Orgs so reporting lines are org to org").
 *
 *   reporting.from_org   new: the organization that reports (for a
 *                        person, their Person Org). Deleting it deletes
 *                        the link, as deleting the person always did.
 *   reporting.to_org     new: the organization it reports to.
 *   reporting.who        no longer required: a link can now start at any
 *                        organization, not only a person.
 *
 *   Every existing link is filled in from its people: from_org is the
 *   Person Org of `who`, to_org the Person Org of `reports_to`. The
 *   person fields are left as they were, so nothing is lost. A link whose
 *   person has no Person Org is left alone and listed in the log.
 *
 *   The rules gain the same checks for the new fields: both must be the
 *   account's own, an organization cannot report to itself, and the one
 *   a link starts from is fixed (a different one is a different link).
 *
 * Everything filled is written to chief_wave23.json in the data folder.
 * Nothing is deleted.
 *
 * Way back: links made after this wave with no person get their person
 * back from their Person Org; any that still have none (they start at an
 * organization that is not a person) are deleted and listed in
 * chief_wave23_down.json. Then the two fields are removed, `who` is
 * required again and the rules are put back as they were.
 */

/** @param {core.App} app @param {string} name */
function logPath(app, name) {
	return $filepath.join(app.dataDir(), name);
}

const AUTH = '@request.auth.id';
const WHO_OWN = 'who.owner = ' + AUTH;
const WHO_OR_ORG =
	"(who = '' || who.owner = " + AUTH + ") && (from_org = '' || from_org.owner = " + AUTH + ") && (who != '' || from_org != '')";
const CREATE_ADD =
	" && (to_org = '' || to_org.owner = " + AUTH + ") && (to_org = '' || to_org != from_org)";
const UPDATE_ADD =
	' && @request.body.from_org:isset = false' +
	" && (@request.body.to_org:isset = false || @request.body.to_org = '' || @request.body.to_org.owner = " + AUTH + ')' +
	' && (@request.body.to_org:isset = false || @request.body.to_org != from_org)';

/** @param {any} raw */
function text(raw) {
	if (typeof raw === 'string') return raw;
	let s = '';
	for (let i = 0; i < raw.length; i++) s += String.fromCharCode(raw[i]);
	return s;
}

migrate(
	(app) => {
		const reporting = app.findCollectionByNameOrId('reporting');
		const orgsId = app.findCollectionByNameOrId('organizations').id;

		/** @type {{ rules: { create: string, update: string }, filled: { link: string, from_org: string, to_org: string }[], kept: { link: string, who: string }[] }} */
		const log = {
			rules: { create: String(reporting.createRule ?? ''), update: String(reporting.updateRule ?? '') },
			filled: [],
			kept: []
		};

		if (!reporting.fields.getByName('from_org')) {
			reporting.fields.add(
				new RelationField({ name: 'from_org', maxSelect: 1, cascadeDelete: true, collectionId: orgsId })
			);
		}
		if (!reporting.fields.getByName('to_org')) {
			reporting.fields.add(
				new RelationField({ name: 'to_org', maxSelect: 1, cascadeDelete: false, collectionId: orgsId })
			);
		}
		const who = reporting.fields.getByName('who');
		if (who) who.required = false;

		if (String(reporting.createRule).indexOf('from_org') < 0) {
			reporting.createRule = String(reporting.createRule).replace(WHO_OWN, WHO_OR_ORG) + CREATE_ADD;
		}
		if (String(reporting.updateRule).indexOf('from_org') < 0) {
			reporting.updateRule = String(reporting.updateRule) + UPDATE_ADD;
		}
		reporting.addIndex('idx_reporting_from_org', false, 'from_org', '');
		app.save(reporting);

		/** @type {Record<string, string>} person id → Person Org id */
		const orgOf = {};
		for (const o of app.findRecordsByFilter('organizations', "person != ''", 'created', 0, 0)) {
			const pid = o.getString('person');
			if (pid && !orgOf[pid]) orgOf[pid] = o.id;
		}

		for (const r of app.findRecordsByFilter('reporting', "from_org = ''", 'created', 0, 0)) {
			const whoId = r.getString('who');
			const from = orgOf[whoId];
			if (!from) {
				log.kept.push({ link: r.id, who: whoId });
				continue;
			}
			const toPerson = r.getString('reports_to');
			const to = toPerson ? orgOf[toPerson] || '' : '';
			r.set('from_org', from);
			if (to && to !== from) r.set('to_org', to);
			app.saveNoValidate(r);
			log.filled.push({ link: r.id, from_org: from, to_org: to });
		}

		$os.writeFile(logPath(app, 'chief_wave23.json'), JSON.stringify(log), 0o644);
		console.log(
			'[chief wave 23] reporting links filled: ' + log.filled.length +
				', left on their person only: ' + log.kept.length
		);
	},
	(app) => {
		/** @type {any} */
		let log = {};
		try {
			log = JSON.parse(text($os.readFile(logPath(app, 'chief_wave23.json')))) || {};
		} catch (e) {
			log = {};
		}

		/** @type {{ deleted: { link: string, from_org: string, to_org: string, as: string }[] }} */
		const down = { deleted: [] };
		for (const r of app.findRecordsByFilter('reporting', "who = ''", 'created', 0, 0)) {
			const from = r.getString('from_org');
			let person = '';
			try {
				person = app.findRecordById('organizations', from).getString('person');
			} catch (e) {
				person = '';
			}
			if (!person) {
				down.deleted.push({ link: r.id, from_org: from, to_org: r.getString('to_org'), as: r.getString('as') });
				app.delete(r);
				continue;
			}
			r.set('who', person);
			const to = r.getString('to_org');
			if (to && !r.getString('reports_to')) {
				try {
					const tp = app.findRecordById('organizations', to).getString('person');
					if (tp && tp !== person) r.set('reports_to', tp);
				} catch (e) {
					// The organization it reported to is gone.
				}
			}
			app.saveNoValidate(r);
		}
		$os.writeFile(logPath(app, 'chief_wave23_down.json'), JSON.stringify(down), 0o644);

		const reporting = app.findCollectionByNameOrId('reporting');
		reporting.removeIndex('idx_reporting_from_org');
		reporting.fields.removeByName('from_org');
		reporting.fields.removeByName('to_org');
		const who = reporting.fields.getByName('who');
		if (who) who.required = true;
		if (log.rules && log.rules.create) {
			reporting.createRule = log.rules.create;
			reporting.updateRule = log.rules.update;
		} else {
			reporting.createRule = String(reporting.createRule).replace(WHO_OR_ORG, WHO_OWN).replace(CREATE_ADD, '');
			reporting.updateRule = String(reporting.updateRule).replace(UPDATE_ADD, '');
		}
		app.save(reporting);
	}
);
