<script>
	/**
	 * B8 — G3 Help.
	 *
	 * The Quick Jot article is real guidance. Search, the other articles
	 * and Contact support are not built yet, so they are left off the
	 * page until they exist.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Row } from '$lib/kit';
</script>

<svelte:head><title>Help · Chief</title></svelte:head>

<Screen back="/menu" nav={false}>
	<Row href="/settings/help/quick-jot" title="Use Quick Jot" meta="A short walkthrough" trailing="›" />
</Screen>
