<script>
	import '../app.css';
	import { onMount } from 'svelte';
	import { page } from '$app/stores';
	import { beforeNavigate } from '$app/navigation';
	import { retryLoad, syncOutbox } from '$lib/live.js';
	import BackendProblem from '$lib/shell/BackendProblem.svelte';
	import NotBuilt from '$lib/kit/NotBuilt.svelte';
	import Toast from '$lib/shell/Toast.svelte';
	import ThrowAnywhere from '$lib/shell/ThrowAnywhere.svelte';
	import { isPrototypeRoute } from '$lib/prototype.js';
	import { status } from '$lib/state.svelte.js';

	let { children, data } = $props();

	/**
	 * Register the service worker.
	 *
	 * The PWA plugin normally injects this into generated HTML, but this
	 * app builds to a single 200.html fallback with prerendering off, so
	 * there is no page for it to inject into. Without this the worker
	 * never registered: the app was served over HTTPS with a manifest and
	 * icons sitting unused in the build, and still was not installable.
	 *
	 * Registered against the emitted file directly rather than through
	 * virtual:pwa-register, which drags in workbox-window — a dependency
	 * this app does not otherwise need. registerType is autoUpdate, so
	 * the worker takes over and refreshes itself without help from here.
	 */
	// The first screen is up: take away the loading cover from app.html.
	onMount(() => document.getElementById('boot')?.remove());

	onMount(() => {
		if (!('serviceWorker' in navigator)) return;
		// Did a worker already control this page? Then a change of
		// controller later means a new release took over.
		const hadController = Boolean(navigator.serviceWorker.controller);
		navigator.serviceWorker.addEventListener('controllerchange', () => {
			if (hadController) updateReady = true;
		});
		navigator.serviceWorker.register('/sw.js').catch((e) => {
			// An app that fails to register is still a working app, just
			// not an installable one: not worth breaking the page over, but
			// worth a line in the console so it can be found.
			console.warn('[chief] service worker not registered:', e);
		});
	});

	/**
	 * A new release has taken over (the worker updates itself). The code
	 * this page is running is the old one, and its files are gone from the
	 * server. Rather than reload under someone mid-typing, the next move
	 * to another screen is made as a full page load, which picks up the
	 * new release at the screen asked for.
	 */
	let updateReady = $state(false);
	beforeNavigate((nav) => {
		if (!updateReady || !nav.to || nav.willUnload) return;
		nav.cancel();
		location.href = nav.to.url.href;
	});

	// Throws saved on this device while offline go up once the records are
	// in, and again whenever the connection comes back (outbox.js).
	$effect(() => {
		if (data.version && status.source === 'live') syncOutbox();
	});

	// Back online after a failed reload: try again by itself.
	onMount(() => {
		const again = () => {
			if (status.stale) retryLoad();
			syncOutbox();
		};
		window.addEventListener('online', again);
		return () => window.removeEventListener('online', again);
	});
</script>

<!-- Redrawn whenever the records are loaded again (sign-in, a save), so
     no screen keeps figures worked out from the book it had before. -->
{#key data.version}
	{#if status.problem && !$page.url.pathname.startsWith('/signin')}
		<BackendProblem problem={status.problem} />
	{:else if status.source === 'live' && isPrototypeRoute($page.url.pathname)}
		<NotBuilt />
	{:else}
		{@render children()}
	{/if}
{/key}

<!-- One quiet line (Captured., or a change with Undo), outside the redraw
     above so it survives the reload that follows a save. -->
<Toast />
<!-- Throw it from any screen: the round button and Ctrl+Shift+J. -->
<ThrowAnywhere />
