<script>
	/**
	 * B8 — G12 Data controls.
	 *
	 * Load and remove sample already write real records. Export and
	 * account deletion are listed honestly as not built yet.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row, Note, Btn } from '$lib/kit';
	import ImportLink from '$lib/ImportLink.svelte';
	import { status } from '$lib/state.svelte.js';
</script>

<svelte:head><title>Your data · Chief</title></svelte:head>

<Screen back="/settings" nav={false}>
	<!-- Moved (Robert, 5 Dec 2026): import, export and removing the sample
	     are under Settings; deleting the account is under Account. -->
	<Banner title="Moved" meta="Your data tools are under Settings now. Deleting the account is under Account." />
	<Btn t="cool" href="/settings" label="Go to Settings" />
	<Btn primary={false} href="/settings/account" label="Go to Account" />
</Screen>
