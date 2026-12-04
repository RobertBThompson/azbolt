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

<Screen back="/settings/account" nav={false}>
	<Banner title="Your data" meta="Load or remove the sample. Export and account deletion are not built yet." />
	<Row
		href="/settings/account/data/sample"
		title="Load sample data"
		meta="For testing: adds the sample records beside yours"
		trailing="›"
	/>
	<Row
		href="/settings/account/data/sample/remove"
		title="Remove sample data"
		meta="Takes back out only what Load sample data added"
		trailing="›"
	/>
	{#if status.source === 'live'}<ImportLink />{/if}
	<Row
		href="/settings/account/data/export"
		title="Export a copy"
		meta="Not built yet"
		trailing="›"
	/>
	<Row
		href="/settings/account/data/delete"
		title="Delete account and data"
		meta="Not built yet"
		trailing="›"
	/>
	<Note>
		Load and remove sample only touch records marked as sample data. Export and account deletion
		do not run — those screens explain what is missing.
	</Note>
	<Btn primary={false} href="/settings/account" label="Back to Account & legal" />
</Screen>
