<script>
	/**
	 * B8 — G3 Help.
	 *
	 * The Quick Jot article is real guidance. Search and the other
	 * articles are not built yet, so they are labelled that way and do
	 * not look like pages that exist.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Btn, Note, Row } from '$lib/kit';
</script>

<svelte:head><title>Help · Chief</title></svelte:head>

<Screen back="/settings" nav={false}>
	<Row href="/settings/help/quick-jot" title="Use Quick Jot" meta="A short walkthrough" trailing="›" />
	<Row title="What “ownership” means here" meta="Not built yet" />
	<Row title="Track an asset" meta="Not built yet" />
	<Note>Help search is not built yet. Only the Quick Jot article is written.</Note>
	<Btn primary={false} href="/settings/help/contact" label="Contact support" />
</Screen>
