import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/**
 * Chief ships as a static SPA: Caddy serves the build directory directly,
 * with index.html as the fallback for client-side routing.
 * If this app ever needs server routes or secrets, swap to
 * @sveltejs/adapter-node (see apps/lip for that pattern).
 */
export default {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter({
			pages: 'build',
			assets: 'build',
			fallback: '200.html',
			precompress: true,
			strict: false
		}),
		// The one inline script SvelteKit writes into 200.html (it starts the app) is
		// allowed by its hash, worked out at build time and written into the page as
		// a <meta> policy. That keeps script-src at 'self' plus that one hash, with
		// no 'unsafe-inline'. Every other directive is sent by Caddy as a header
		// (infra/caddy/chief.extra.caddy), where frame-ancestors also works.
		csp: {
			mode: 'hash',
			directives: {
				'script-src': ['self']
			}
		}
	}
};
