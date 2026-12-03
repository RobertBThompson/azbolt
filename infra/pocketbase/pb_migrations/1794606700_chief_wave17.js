/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 17 (PocketBase 0.40 JSVM): take the Chief organization
 * out of spheres it was put in automatically.
 *
 * Older versions added the Chief to every new sphere. That made the
 * Chief's own records show up in spheres they do not belong in. This
 * removes those memberships, conservatively:
 *
 *   A membership is kept when something still depends on it — an
 *   endeavor on the Chief that is still tied to that sphere, or a
 *   "Build <Sphere>" endeavor that wave 16 moved onto the Chief because
 *   the Chief was in that sphere (its tasks live with it).
 *
 * Other memberships are taken off the Chief. What was removed is stored
 * in chief_wave17_removed.json in the data directory, so the way back
 * can put each membership back.
 *
 * Only organizations marked as the Chief are touched. Nothing is deleted.
 */

/** @param {string} name */
function displayName(name) {
	const n = String(name || '').trim();
	if (n && n.toUpperCase() === n) return n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
	return n;
}

/** @param {core.App} app */
function removedPath(app) {
	return $filepath.join(app.dataDir(), 'chief_wave17_removed.json');
}

/**
 * True when an endeavor on the Chief still needs this sphere: it is
 * tied to it, or it is the "Build <Sphere>" endeavor wave 16 placed here.
 * @param {core.App} app
 * @param {core.Record} chief
 * @param {core.Record} sphere
 */
function depends(app, chief, sphere) {
	const sid = sphere.id;
	const want = ('Build ' + displayName(sphere.getString('name'))).toLowerCase();
	const rows = app.findRecordsByFilter('endeavors', 'organization = {:o}', '', 0, 0, { o: chief.id });
	for (const e of rows) {
		if (e.getString('sphere') === sid) return true;
		if (String(e.getString('name') || '').trim().toLowerCase() === want) return true;
	}
	return false;
}

migrate(
	(app) => {
		/** @type {{ org: string, sphere: string, owner: string }[]} */
		const removed = [];
		const chiefs = app.findRecordsByFilter('organizations', 'is_chief = true', 'created', 0, 0);
		for (const chief of chiefs) {
			const have = chief.get('spheres') || [];
			if (!have.length) continue;
			const owner = chief.getString('owner');
			/** @type {string[]} */
			const keep = [];
			for (let i = 0; i < have.length; i++) {
				const sid = String(have[i]);
				let sphere = null;
				try {
					sphere = app.findRecordById('spheres', sid);
				} catch (e) {
					keep.push(sid);
					continue;
				}
				if (depends(app, chief, sphere)) keep.push(sid);
				else removed.push({ org: chief.id, sphere: sid, owner: owner });
			}
			if (keep.length === have.length) continue;
			chief.set('spheres', keep);
			app.saveNoValidate(chief);
		}
		$os.writeFile(removedPath(app), JSON.stringify(removed), 0o644);
	},
	(app) => {
		const path = removedPath(app);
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
		/** @type {{ org: string, sphere: string, owner: string }[]} */
		let rows = [];
		try {
			rows = JSON.parse(raw) || [];
		} catch (e) {
			rows = [];
		}
		for (const row of rows) {
			let org = null;
			let sphere = null;
			try {
				org = app.findRecordById('organizations', row.org);
			} catch (e) {
				continue;
			}
			try {
				sphere = app.findRecordById('spheres', row.sphere);
			} catch (e) {
				continue;
			}
			const have = org.get('spheres') || [];
			/** @type {string[]} */
			const next = [];
			let already = false;
			for (let i = 0; i < have.length; i++) {
				const id = String(have[i]);
				next.push(id);
				if (id === row.sphere) already = true;
			}
			if (!already) next.push(row.sphere);
			org.set('spheres', next);
			app.saveNoValidate(org);
		}
		try {
			$os.remove(path);
		} catch (e) {}
	}
);
