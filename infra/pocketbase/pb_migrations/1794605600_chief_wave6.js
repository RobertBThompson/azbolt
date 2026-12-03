/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 6 (PocketBase 0.40 JSVM): an ended ownership link no longer
 * blocks a new one (decision 29).
 *
 *   asset_links  the unique (organization, asset, role) index now covers
 *                open links only (`ended` blank). An organization whose
 *                link has ended can be given the same role on that asset
 *                again; the ended one stays as history beside it. Two open
 *                links with the same organization, asset and role are
 *                still refused.
 *
 * Way back: the index covers every link again. Where an organization has
 * more than one link with the same role on the same asset, the newest is
 * kept — the open one if there is one — and the older ended ones are
 * deleted, because the old index cannot hold them.
 */

const OPEN_ONLY = "CREATE UNIQUE INDEX idx_asset_links_pair ON asset_links (from_org, to_asset, role) WHERE ended = ''";
const EVERY = 'CREATE UNIQUE INDEX idx_asset_links_pair ON asset_links (from_org, to_asset, role)';

/** @param {any} col @param {string} index */
function withPair(col, index) {
	const out = [];
	for (let i = 0; i < col.indexes.length; i++) {
		if (!String(col.indexes[i]).includes('idx_asset_links_pair')) out.push(String(col.indexes[i]));
	}
	out.push(index);
	col.indexes = out;
}

migrate(
	(app) => {
		const col = app.findCollectionByNameOrId('asset_links');
		withPair(col, OPEN_ONLY);
		app.save(col);
	},
	(app) => {
		/** @type {Record<string, any[]>} */
		const groups = {};
		for (const r of app.findRecordsByFilter('asset_links', "id != ''", '', 0, 0)) {
			const k = `${r.getString('from_org')}|${r.getString('to_asset')}|${r.getString('role')}`;
			(groups[k] = groups[k] || []).push(r);
		}
		for (const k of Object.keys(groups)) {
			const list = groups[k];
			if (list.length < 2) continue;
			// Open first, then newest.
			list.sort((a, b) => {
				const ao = a.getString('ended') ? 1 : 0;
				const bo = b.getString('ended') ? 1 : 0;
				if (ao !== bo) return ao - bo;
				return String(b.getString('created')).localeCompare(String(a.getString('created')));
			});
			for (const r of list.slice(1)) app.delete(r);
		}
		const col = app.findCollectionByNameOrId('asset_links');
		withPair(col, EVERY);
		app.save(col);
	}
);
