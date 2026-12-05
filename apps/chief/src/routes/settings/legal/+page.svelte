<script>
	/**
	 * Legal & privacy (Robert, 5 Dec 2026): one place for the privacy
	 * notice and the terms of use. Neither is written yet, and the rows
	 * say so rather than inventing a version.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Row } from '$lib/kit';
</script>

<svelte:head><title>Legal & privacy · Chief</title></svelte:head>

<Screen back="/menu" backLabel="Back to Menu" nav={false}>
	<Row href="/settings/account/privacy" title="Privacy" meta="Not written yet" trailing="›" />
	<Row href="/settings/account/terms" title="Terms of use" meta="Not written yet" trailing="›" />
</Screen>
