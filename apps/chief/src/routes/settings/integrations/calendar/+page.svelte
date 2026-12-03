<script>
	/**
	 * B8 — calendar connection.
	 *
	 * Connecting a calendar and importing events is not built yet. Fake
	 * "synced" and import counts have been removed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note } from '$lib/kit';
</script>

<svelte:head><title>Calendar · Chief</title></svelte:head>

<Screen back="/settings/integrations" nav={false}>
	<Banner title="Calendar" meta="Not built yet" />
	<Note>
		A calendar connection is not built yet. Nothing is synced, and no events have been imported.
	</Note>
</Screen>
