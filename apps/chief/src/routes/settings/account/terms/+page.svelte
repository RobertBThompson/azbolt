<script>
	/**
	 * F0 Settings — terms of use.
	 *
	 * There is no published terms document to show or download yet.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note } from '$lib/kit';
</script>

<svelte:head><title>Terms of use · Chief</title></svelte:head>

<Screen back="/settings/account" nav={false}>
	<Banner title="Terms of use" meta="Not built yet" />
	<Note>
		Terms of use have not been published yet. There is no version number and no copy to download.
		This screen will hold the terms once they exist.
	</Note>
</Screen>
