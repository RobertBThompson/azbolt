/**
 * Chief — wave 18 (PocketBase 0.40 JSVM): a jot keeps its sphere, and an
 * organization has at most one default (General) endeavor.
 *
 *   jots.sphere   new, optional: the sphere picked in Sphere It. It used to
 *                 live only in the browser tab, so it was gone after a
 *                 reload or on another device. Must be one of the owner's
 *                 own spheres. Nothing is deleted when the sphere is; the
 *                 jot goes back to the queue.
 *
 *   endeavors     a unique index on (owner, organization) where
 *                 is_default is true: two quick taps, or two tabs, can no
 *                 longer each make a General endeavor for one organization.
 *                 The app checks first as well.
 *
 * Existing duplicates do not stop the migration. Where an organization
 * already has more than one default endeavor, the one with the most tasks
 * (the oldest on a tie) stays the default and the others only lose the
 * default mark: their tasks, names and milestones are untouched and
 * nothing is deleted. Which ones changed is written to the PocketBase log
 * and to chief_wave18_undefaulted.json in the data directory.
 *
 * Way back: the index and jots.sphere are removed, and the endeavors that
 * lost their default mark get it back.
 */

const INDEX_NAME = 'idx_endeavors_one_default';
const ONE_DEFAULT = `CREATE UNIQUE INDEX ${INDEX_NAME} ON endeavors (owner, organization) WHERE is_default = TRUE AND organization != ''`;

/** @param {string} f */
function ownRel(f) {
	return {
		create: `(${f} = '' || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || @request.body.${f} = '' || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** @param {string} rule @param {string} part */
function strip(rule, part) {
	const bits = String(rule || '')
		.split(' && ')
		.map((s) => s.trim())
		.filter((s) => s && s !== part);
	return bits.join(' && ');
}

const SPHERE = ownRel('sphere');

/** @param {core.App} app */
function undefaultedPath(app) {
	return $filepath.join(app.dataDir(), 'chief_wave18_undefaulted.json');
}

/** @param {any} col */
function withoutIndex(col) {
	const out = [];
	for (let i = 0; i < col.indexes.length; i++) {
		if (!String(col.indexes[i]).includes(INDEX_NAME)) out.push(String(col.indexes[i]));
	}
	return out;
}

migrate(
	(app) => {
		/* ── jots.sphere ─────────────────────────────────────────────── */
		const spheres = app.findCollectionByNameOrId('spheres');
		const jots = app.findCollectionByNameOrId('jots');
		if (!jots.fields.getByName('sphere')) {
			jots.fields.add(new RelationField({ name: 'sphere', maxSelect: 1, cascadeDelete: false, collectionId: spheres.id }));
			jots.createRule = `${jots.createRule} && ${SPHERE.create}`;
			jots.updateRule = `${jots.updateRule} && ${SPHERE.update}`;
			app.save(jots);
		}

		/* ── one default endeavor per organization ───────────────────── */
		/** @type {Record<string, core.Record[]>} */
		const groups = {};
		for (const e of app.findRecordsByFilter('endeavors', 'is_default = true', 'created', 0, 0)) {
			const org = e.getString('organization');
			if (!org) continue;
			const k = `${e.getString('owner')}|${org}`;
			(groups[k] = groups[k] || []).push(e);
		}
		/** @type {{ id: string, owner: string, organization: string, kept: string }[]} */
		const undefaulted = [];
		for (const k of Object.keys(groups)) {
			const list = groups[k];
			if (list.length < 2) continue;
			/** @type {Record<string, number>} */
			const tasks = {};
			for (const e of list) {
				tasks[e.id] = app.findRecordsByFilter('tasks', 'endeavor = {:e}', '', 0, 0, { e: e.id }).length;
			}
			// Most tasks first; the list is already oldest first for ties.
			const ranked = list.slice().sort((a, b) => tasks[b.id] - tasks[a.id]);
			const kept = ranked[0];
			for (const e of ranked.slice(1)) {
				e.set('is_default', false);
				app.saveNoValidate(e);
				undefaulted.push({ id: e.id, owner: e.getString('owner'), organization: e.getString('organization'), kept: kept.id });
			}
		}
		if (undefaulted.length) {
			console.log(`chief wave18: ${undefaulted.length} extra default endeavor(s) lost the default mark: ${JSON.stringify(undefaulted)}`);
		}
		$os.writeFile(undefaultedPath(app), JSON.stringify(undefaulted), 0o644);

		const endeavors = app.findCollectionByNameOrId('endeavors');
		const indexes = withoutIndex(endeavors);
		indexes.push(ONE_DEFAULT);
		endeavors.indexes = indexes;
		app.save(endeavors);
	},
	(app) => {
		const endeavors = app.findCollectionByNameOrId('endeavors');
		endeavors.indexes = withoutIndex(endeavors);
		app.save(endeavors);

		const path = undefaultedPath(app);
		let raw = '[]';
		try {
			raw = $os.readFile(path);
		} catch (e) {
			raw = '[]';
		}
		if (typeof raw !== 'string') {
			const bytes = raw;
			raw = '';
			for (let i = 0; i < bytes.length; i++) raw += String.fromCharCode(bytes[i]);
		}
		/** @type {{ id: string }[]} */
		let rows = [];
		try {
			rows = JSON.parse(raw) || [];
		} catch (e) {
			rows = [];
		}
		for (const row of rows) {
			try {
				const e = app.findRecordById('endeavors', row.id);
				e.set('is_default', true);
				app.saveNoValidate(e);
			} catch (e) {}
		}
		try {
			$os.remove(path);
		} catch (e) {}

		const jots = app.findCollectionByNameOrId('jots');
		if (jots.fields.getByName('sphere')) {
			jots.createRule = strip(jots.createRule, SPHERE.create);
			jots.updateRule = strip(jots.updateRule, SPHERE.update);
			jots.fields.removeByName('sphere');
			app.save(jots);
		}
	}
);
