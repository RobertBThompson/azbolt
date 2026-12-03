<script>
	/**
	 * F0 Settings — export a copy of this account.
	 *
	 * Preparing and downloading an archive is not built yet. This page
	 * used to claim an export was ready; it no longer does.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note } from '$lib/kit';
</script>

<svelte:head><title>Export a copy · Chief</title></svelte:head>

<Screen back="/settings/account/data" nav={false}>
	<Banner title="Export a copy" meta="Not built yet" />
	<Note>
		Chief cannot prepare or download a copy of your records yet. Nothing has been packed, and
		nothing will be downloaded from this screen.
	</Note>
</Screen>
