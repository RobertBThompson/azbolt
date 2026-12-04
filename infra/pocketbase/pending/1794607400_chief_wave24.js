/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 24 (PocketBase 0.40 JSVM): licenses as records (plan after
 * the first round of testing, "licenses / agreements as records, shown on
 * both sides").
 *
 * A license is an asset of its own: a right granted out of another asset
 * (film rights out of a book's copyright, a franchise out of a brand).
 * Whoever holds the license owns that asset through the usual ownership
 * links; the asset it comes out of keeps its own owners.
 *
 *   assets.licensed_from   new, optional: the asset the right is granted
 *                          out of. Must be one of the owner's own assets
 *                          and not the asset itself.
 *   assets.license_terms   new, optional: the terms in a line ("Exclusive
 *                          film rights, North America").
 *   assets.license_ends    new, optional: when the right ends.
 *
 * Nothing existing changes. The rules on assets get the check for the
 * new relation; the rules as they were are kept in chief_wave24.json in
 * the data folder.
 *
 * Way back: the three fields are removed and the rules put back exactly
 * as they were.
 */

const L = {
	create: "(licensed_from = '' || (licensed_from.owner = @request.auth.id && licensed_from != id))",
	update:
		"(@request.body.licensed_from:isset = false || @request.body.licensed_from = '' || (@request.body.licensed_from.owner = @request.auth.id && @request.body.licensed_from != id))"
};

/** @param {core.App} app */
function logPath(app) {
	return $filepath.join(app.dataDir(), 'chief_wave24.json');
}

/** @param {any} raw */
function text(raw) {
	if (typeof raw === 'string') return raw;
	let s = '';
	for (let i = 0; i < raw.length; i++) s += String.fromCharCode(raw[i]);
	return s;
}

migrate(
	(app) => {
		const assets = app.findCollectionByNameOrId('assets');
		if (assets.fields.getByName('licensed_from')) return;
		$os.writeFile(
			logPath(app),
			JSON.stringify({ create: String(assets.createRule ?? ''), update: String(assets.updateRule ?? '') }),
			0o644
		);
		assets.fields.add(
			new RelationField({ name: 'licensed_from', maxSelect: 1, cascadeDelete: false, collectionId: assets.id })
		);
		assets.fields.add(new TextField({ name: 'license_terms', max: 300 }));
		assets.fields.add(new DateField({ name: 'license_ends' }));
		assets.createRule = `(${assets.createRule}) && ${L.create}`;
		assets.updateRule = `(${assets.updateRule}) && ${L.update}`;
		app.save(assets);
	},
	(app) => {
		const assets = app.findCollectionByNameOrId('assets');
		if (!assets.fields.getByName('licensed_from')) return;
		/** @type {any} */
		let was = null;
		try {
			was = JSON.parse(text($os.readFile(logPath(app))));
		} catch (e) {
			was = null;
		}
		if (was && was.create) {
			assets.createRule = was.create;
			assets.updateRule = was.update;
		} else {
			assets.createRule = String(assets.createRule).replace(` && ${L.create}`, '').replace(/^\((.*)\)$/, '$1');
			assets.updateRule = String(assets.updateRule).replace(` && ${L.update}`, '').replace(/^\((.*)\)$/, '$1');
		}
		assets.fields.removeByName('licensed_from');
		assets.fields.removeByName('license_terms');
		assets.fields.removeByName('license_ends');
		app.save(assets);
	}
);
