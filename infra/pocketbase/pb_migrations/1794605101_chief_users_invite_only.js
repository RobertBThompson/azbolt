/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — the users collection, for testing with friends (decision 11).
 *
 * Invite-only: sign-up through the API is closed, so only a superuser
 * creates accounts (Dashboard → users → New record). Each account still
 * sees only its own records.
 *
 * Relaxed sign-in while testing: a session lasts 30 days instead of the
 * default 7, so nobody signs in every time. Tighten both before wider use.
 */
migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users');
		users.createRule = null;
		users.authToken.duration = 30 * 24 * 60 * 60;
		app.save(users);
	},
	(app) => {
		const users = app.findCollectionByNameOrId('users');
		users.createRule = '';
		users.authToken.duration = 7 * 24 * 60 * 60;
		app.save(users);
	}
);
