/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 30 (PocketBase 0.40 JSVM): a shorter sign-in, and limits on
 * how fast one address can hammer the API (server hardening, 9 Dec 2026).
 *
 *   users sign-in   A session lasts 7 days, not 30. Chief renews it
 *                   (authRefresh) every time it opens and again when the
 *                   app comes back to the front after a few hours, so
 *                   anyone who uses it at least once a week stays signed
 *                   in. Someone away longer signs in again. (The 30 days
 *                   were a relaxation while testing; the invite-only
 *                   migration, 1794605101, says to tighten them.)
 *
 *   rate limits     PocketBase's own limiter is switched on (it is off by
 *                   default). Per address:
 *                     sign-in and token renewal  10 a minute for a guest
 *                                                (password guessing),
 *                                                30 a minute once signed in
 *                     creating records           30 every 10 seconds
 *                     everything else under /api 600 every 10 seconds
 *                   These are well above what one person does: opening
 *                   Chief loads about forty collections once.
 *
 *   trusted proxy   Caddy sits in front of PocketBase and passes the
 *                   visitor's address in X-Forwarded-For. Without telling
 *                   PocketBase to read it, every visitor would look like
 *                   127.0.0.1 and share one bucket. This is only safe
 *                   while PocketBase listens on 127.0.0.1 behind Caddy
 *                   (the VPS does); on a machine where it is reachable
 *                   directly, a caller could invent that header, which
 *                   only lets them dodge their own limit.
 *
 * Way back: the session returns to 30 days, the limiter is switched off
 * with PocketBase's own default rules, and the proxy header is forgotten.
 */
const DEFAULT_RULES = [
	{ label: '*:auth', audience: '', duration: 3, maxRequests: 2 },
	{ label: '*:create', audience: '', duration: 5, maxRequests: 20 },
	{ label: '/api/batch', audience: '', duration: 1, maxRequests: 3 },
	{ label: '/api/', audience: '', duration: 10, maxRequests: 300 }
];

migrate(
	(app) => {
		const users = app.findCollectionByNameOrId('users');
		users.authToken.duration = 7 * 24 * 60 * 60;
		app.save(users);

		const settings = app.settings();
		settings.trustedProxy.headers = ['X-Forwarded-For'];
		settings.trustedProxy.useLeftmostIP = false;
		settings.rateLimits.enabled = true;
		settings.rateLimits.rules = [
			{ label: '*:auth', audience: '@guest', duration: 60, maxRequests: 10 },
			{ label: '*:auth', audience: '@auth', duration: 60, maxRequests: 30 },
			{ label: '*:create', audience: '', duration: 10, maxRequests: 30 },
			{ label: '/api/batch', audience: '', duration: 1, maxRequests: 3 },
			{ label: '/api/', audience: '', duration: 10, maxRequests: 600 }
		];
		app.save(settings);
	},
	(app) => {
		const users = app.findCollectionByNameOrId('users');
		users.authToken.duration = 30 * 24 * 60 * 60;
		app.save(users);

		const settings = app.settings();
		settings.trustedProxy.headers = [];
		settings.rateLimits.enabled = false;
		settings.rateLimits.rules = DEFAULT_RULES;
		app.save(settings);
	}
);
