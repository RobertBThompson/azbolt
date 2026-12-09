import { sveltekit } from '@sveltejs/kit/vite';
import { SvelteKitPWA } from '@vite-pwa/sveltekit';
import { manifest, runtimeCaching } from '@azbolt/pwa';

export default {
	plugins: [
		sveltekit(),
		SvelteKitPWA({
			registerType: 'autoUpdate',
			// Registered from the root layout (as Chief does), so nothing is injected.
			injectRegister: null,
			manifest: manifest({
				slug: 'lip',
				name: 'LIP',
				description: 'Lean In Public — where companies, candidates, bills and ideas lean, with the evidence.',
				themeColor: '#0E3B36',
				backgroundColor: '#F6F3EC'
			}),
			workbox: {
				// adapter-node output: client assets plus every prerendered page,
				// so the whole app shell — every view and profile — opens offline.
				// Fonts are self-hosted woff2 under client/, so they are precached too.
				globPatterns: ['client/**/*.{js,css,svg,png,woff2,webmanifest}', 'prerendered/**/*.html'],
				runtimeCaching
			},
			devOptions: { enabled: false }
		})
	],
	server: { fs: { allow: ['../../packages'] } }
};
