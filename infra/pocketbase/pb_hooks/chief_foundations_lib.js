/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief foundations (decision 38): at least one Money account that
 * cannot be deleted or moved to Done while it is the last one held.
 * (Decision 37, a "Build <Sphere>" endeavor for each sphere, was retired
 * in wave 16: an endeavor belongs to an organization, and a task that
 * needs one gets a default on its organization.)
 *
 * PocketBase runs each handler in its own runtime, so the shared work
 * lives here and each handler loads it.
 */

const LAST_MONEY = 'You need to keep at least one Money account.';
const MAIN_MONEY = 'Main account';

/**
 * @param {string} name
 */
function displaySphereName(name) {
	const n = String(name || '').trim();
	if (!n) return 'Sphere';
	if (n.toUpperCase() === n) {
		return n
			.toLowerCase()
			.replace(/\b\w/g, (c) => c.toUpperCase());
	}
	return n;
}

/**
 * @param {string} name
 */
function buildEndeavorName(name) {
	return 'Build ' + displaySphereName(name);
}

/**
 * @param {core.App} app
 * @param {string} owner
 * @returns {core.Record|null}
 */
function chiefOrgOf(app, owner) {
	const chief = app.findRecordsByFilter(
		'organizations',
		'owner = {:owner} && is_chief = true',
		'',
		1,
		0,
		{ owner: owner }
	);
	if (chief.length) return chief[0];
	const any = app.findRecordsByFilter('organizations', 'owner = {:owner}', 'created', 1, 0, {
		owner: owner
	});
	return any.length ? any[0] : null;
}

/**
 * @param {core.App} app
 * @param {core.Record} org
 */
function backfillBuilds(app, org) {
	// A new sphere no longer gets a "Build <Sphere>" endeavor, and the Chief
	// is no longer put into it (wave 16). Only the Main account is kept.
	const owner = org.getString('owner');
	if (!owner) return;
	const chief = chiefOrgOf(app, owner);
	if (!chief || chief.id !== org.id) {
		// Only the Chief (or first) organization carries the defaults.
		if (chief) return;
	}
	ensureMainMoney(app, owner, org.id);
}

/**
 * @param {core.App} app
 * @param {string} owner
 * @param {string} orgId
 */
function ensureMainMoney(app, owner, orgId) {
	if (heldMoney(app, owner).length) return;
	const col = app.findCollectionByNameOrId('assets');
	const rec = new Record(col);
	rec.set('name', MAIN_MONEY);
	rec.set('category', 'money');
	rec.set('stage', 'now');
	rec.set('blurb', '');
	rec.set('notes', '');
	rec.set('storage', '');
	rec.set('liquidity', 'Liquid');
	rec.set('tangibility', 'Intangible');
	rec.set('inventory', false);
	rec.set('value_mode', 'whole');
	rec.set('owner', owner);
	app.save(rec);
	if (!orgId) return;
	try {
		const links = app.findCollectionByNameOrId('asset_links');
		const link = new Record(links);
		link.set('from_org', orgId);
		link.set('to_asset', rec.id);
		link.set('role', 'Owner');
		link.set('units', 10000);
		link.set('owner', owner);
		app.save(link);
	} catch (err) {
		// The account still exists if the ownership link cannot be written.
	}
}

/**
 * @param {core.Record} rec
 */
function isHeldMoney(rec) {
	if (String(rec.get('category') || '') !== 'money') return false;
	if (rec.get('let_go')) return false;
	const stage = String(rec.get('stage') || 'now');
	return stage !== 'done';
}

/**
 * @param {core.App} app
 * @param {string} owner
 * @param {string} [exceptId]
 */
function heldMoney(app, owner, exceptId) {
	const rows = app.findRecordsByFilter(
		'assets',
		'owner = {:owner} && category = {:cat}',
		'',
		0,
		0,
		{ owner: owner, cat: 'money' }
	);
	const out = [];
	for (const r of rows) {
		if (exceptId && r.id === exceptId) continue;
		if (isHeldMoney(r)) out.push(r);
	}
	return out;
}

/**
 * @param {core.App} app
 * @param {core.Record} rec
 * @param {{ deleting?: boolean, category?: string, stage?: string, letGo?: boolean }} next
 */
function assertNotLastMoney(app, rec, next) {
	if (String(rec.get('category') || '') !== 'money') return;
	const owner = rec.getString('owner');
	if (!owner) return;
	const category = next.category != null ? next.category : rec.get('category');
	const stage = next.stage != null ? next.stage : rec.get('stage') || 'now';
	const letGo = next.letGo != null ? next.letGo : rec.get('let_go');
	const stillHeld =
		!next.deleting && String(category || '') === 'money' && !letGo && String(stage || 'now') !== 'done';
	if (stillHeld) return;
	if (heldMoney(app, owner, rec.id).length) return;
	if (!isHeldMoney(rec) && !next.deleting) return;
	throw new BadRequestError(LAST_MONEY);
}

module.exports = {
	LAST_MONEY: LAST_MONEY,
	MAIN_MONEY: MAIN_MONEY,
	displaySphereName: displaySphereName,
	chiefOrgOf: chiefOrgOf,
	backfillBuilds: backfillBuilds,
	ensureMainMoney: ensureMainMoney,
	isHeldMoney: isHeldMoney,
	heldMoney: heldMoney,
	assertNotLastMoney: assertNotLastMoney
};
