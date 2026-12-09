<script>
	/**
	 * F0 Settings — export ready (placeholder).
	 *
	 * Kept so old links do not break. There is no file to download.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
</script>

<svelte:head><title>Export a copy · Chief</title></svelte:head>

<Screen back="/settings/account/data/export" nav={false}>
	<Banner title="Export a copy" meta="Not built yet" />
	<Note>
		An export is not ready, and there is no file to download. Exporting a copy of this account
		has not been built yet.
	</Note>
	<Btn href="/settings/account/data/export" primary={false} label="Back to export" />
</Screen>
