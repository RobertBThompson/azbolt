/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — foundations (decision 38; decision 37 was retired in wave 16:
 * a new sphere no longer creates a "Build <Sphere>" endeavor or puts the
 * Chief in it). Every account keeps at least one Money
 * account: deleting it or moving it to Done is refused while it is the
 * last one still held, and a "Main account" is created with the Chief
 * organization if none exists yet.
 *
 * The app does the same work on its create paths, so Chief still works
 * when PocketBase runs without this folder (--hooksDir); with it, the
 * rule holds for every client.
 */
onRecordAfterCreateSuccess((e) => {
	require(`${__hooks}/chief_foundations_lib.js`).backfillBuilds(e.app, e.record);
}, 'organizations');

onRecordAfterUpdateSuccess((e) => {
	const lib = require(`${__hooks}/chief_foundations_lib.js`);
	if (e.record.get('is_chief')) lib.backfillBuilds(e.app, e.record);
}, 'organizations');

onRecordDeleteRequest((e) => {
	require(`${__hooks}/chief_foundations_lib.js`).assertNotLastMoney(e.app, e.record, { deleting: true });
	e.next();
}, 'assets');

onRecordUpdateRequest((e) => {
	const rec = e.record;
	const original = typeof rec.original === 'function' ? rec.original() : rec;
	require(`${__hooks}/chief_foundations_lib.js`).assertNotLastMoney(e.app, original, {
		category: rec.get('category'),
		stage: rec.get('stage'),
		letGo: rec.get('let_go')
	});
	e.next();
}, 'assets');
