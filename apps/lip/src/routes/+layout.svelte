<script>
	// Self-hosted fonts: the installed app never calls Google Fonts.
	import '@fontsource-variable/lora/wght.css';
	import '@fontsource-variable/lora/wght-italic.css';
	import '@fontsource-variable/public-sans/wght.css';
	import '../app.css';
	import { onMount } from 'svelte';
	import { dev } from '$app/environment';
	import { afterNavigate } from '$app/navigation';
	import { InstallPrompt } from '@azbolt/ui';
	import TopBar from '$lib/components/TopBar.svelte';
	import BottomNav from '$lib/components/BottomNav.svelte';
	import SiteFooter from '$lib/components/SiteFooter.svelte';
	import EvidenceSheet from '$lib/components/EvidenceSheet.svelte';
	import Toast from '$lib/components/Toast.svelte';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';

	let { children } = $props();

	onMount(() => {
		// Persisted state is read after hydration, so the server-rendered
		// first paint (no user, no dot) and the hydrated DOM always match.
		app.hydrate();
		// Registered against the emitted file directly, as Chief does, rather
		// than through virtual:pwa-register (which pulls in workbox-window).
		if (!dev && 'serviceWorker' in navigator) {
			navigator.serviceWorker.register('/sw.js').catch(() => {
				// An app that fails to register is still a working app.
			});
		}
	});

	afterNavigate(() => {
		ui.closeEvidence();
		// main is the scroll container (see app.css .app-shell), so a page
		// change has to reset it the way SvelteKit resets the window.
		document.querySelector('main.wrap')?.scrollTo({ top: 0 });
	});
</script>

<div class="app-shell">
	<TopBar />

	<main class="wrap">
		<div class="installbar"><InstallPrompt /></div>
		{@render children()}
		<SiteFooter />
	</main>

	<BottomNav />
</div>

<EvidenceSheet />
<Toast />
