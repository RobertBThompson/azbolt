import { sveltekit } from '@sveltejs/kit/vite';
import { SvelteKitPWA } from '@vite-pwa/sveltekit';
import { manifest, runtimeCaching } from '@azbolt/pwa';

export default {
	plugins: [
		sveltekit(),
		SvelteKitPWA({
			registerType: 'autoUpdate',
			// Same reason as the manifest link in app.html: with a single
			// 200.html fallback there is no page to inject into, so the
			// registration is imported from the root layout instead.
			injectRegister: null,
			manifest: manifest({
				slug: 'chief',
				name: 'Chief',
				description: 'AZBOLT Chief',
				themeColor: '#2c2580',
				// The splash is this colour until the first paint. Paper before
				// an indigo app is a white flash on every launch.
				backgroundColor: '#2c2580'
			}),
			// Chief is a single-page app: the adapter writes one 200.html and
			// the server answers every path with it. Without this the service
			// worker precaches the scripts but no page to run them in, so an
			// offline reload showed the browser's no-connection page.
			kit: { spa: true, adapterFallback: '200.html' },
			workbox: {
				globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
				// The Game's pictures (static/game, about 2 MB) are left out of the
				// offline precache, so installing Chief does not download them. They
				// load when the Game is opened, and the runtime image cache keeps
				// them afterwards (audit, 9 Dec 2026).
				globIgnores: ['**/game/**'],
				// PocketBase's API and its admin are never the app shell.
				navigateFallbackDenylist: [/^\/api\//, /^\/_\//],
				// Chief talks to PocketBase, not Supabase: the shared Supabase
				// read cache would never match, so it is left out here only.
				runtimeCaching: runtimeCaching.filter((r) => r.options?.cacheName !== 'supabase-rest')
			},
			devOptions: { enabled: false }
		})
	],
	server: {
		fs: { allow: ['../../packages'] },
		// Local PocketBase for azbolt_B (C:\dev\pocketbase\chief7171, port 8091).
		// Chief talks to it same-origin at /api and /_/, like the VPS proxy.
		proxy: {
			'/api': { target: 'http://127.0.0.1:8091', changeOrigin: true },
			'/_/': { target: 'http://127.0.0.1:8091', changeOrigin: true }
		}
	}
};
