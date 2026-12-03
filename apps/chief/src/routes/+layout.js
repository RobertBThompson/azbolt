import { ready } from '$lib/live.js';

// Chief is a static SPA: no SSR, no prerender. Caddy falls back to 200.html.
export const ssr = false;
export const prerender = false;

/**
 * Every screen waits for the records it reads: the signed-in account's
 * own, or the sample. Loaded once and shared; `refresh()` loads again.
 * @type {import('./$types').LayoutLoad}
 */
export async function load() {
	return await ready();
}
