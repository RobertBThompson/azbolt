<script>
	/**
	 * F0 Settings — notification preferences.
	 *
	 * Decision 23 covers outgoing notifications later. Nothing here is
	 * saved yet, so the screen says so instead of showing fake toggles.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note } from '$lib/kit';
</script>

<svelte:head><title>Notifications · Chief</title></svelte:head>

<Screen back="/settings/account" nav={false}>
	<Banner title="Notifications" meta="Not built yet" />
	<Note>
		Preferences for when Chief notifies you — each time, a digest, or quiet hours — are not built
		yet. Nothing on this screen is saved, and no notification is being sent from here.
	</Note>
</Screen>
