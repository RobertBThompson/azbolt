/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — the Owner shares recorded on one asset (asset_links) or one
 * organization (org_links) can't add up to more than 10,000 units, which
 * is 100% (decisions 5, 25 and 31). An organization also cannot close a
 * loop of Owner links (A holds B, B holds A, or a longer chain) or hold
 * itself (decision 35). This is checked on every create and update through
 * the API, whoever sends it, so another client can't get round the app's
 * own check.
 *
 * Only Owner links that still hold count: no `ended` date, or one still to
 * come (decision 31). From its end date on, a link holds nothing. Manager,
 * Guarantor and Member links hold no units and do not form a loop. Holding
 * itself is refused for any role.
 *
 * PocketBase runs each handler in its own runtime, so the shared check
 * lives in chief_shares_lib.js and each handler loads it. The forms run
 * the same loop check in cycles.js; keep the two in step.
 */
onRecordCreateRequest((e) => {
	require(`${__hooks}/chief_shares_lib.js`).check(e, 'asset_links', 'to_asset', false);
	e.next();
}, 'asset_links');

onRecordUpdateRequest((e) => {
	require(`${__hooks}/chief_shares_lib.js`).check(e, 'asset_links', 'to_asset', true);
	e.next();
}, 'asset_links');

onRecordCreateRequest((e) => {
	require(`${__hooks}/chief_shares_lib.js`).check(e, 'org_links', 'to_org', false);
	e.next();
}, 'org_links');

onRecordUpdateRequest((e) => {
	require(`${__hooks}/chief_shares_lib.js`).check(e, 'org_links', 'to_org', true);
	e.next();
}, 'org_links');
