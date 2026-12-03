<script>
	/**
	 * B8 — contact support.
	 *
	 * Messaging support is not wired up yet, so there is no form and no
	 * Send button: a button that looks like it works and does not is worse
	 * than none.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
</script>

<svelte:head><title>Contact support · Chief</title></svelte:head>

<Screen back="/settings/help" nav={false}>
	<Banner title="Contact support" meta="Not built yet" />
	<Note>
		Sending a message to support is not built yet, so there is nothing to type or send here.
	</Note>
	<Btn t="cool" href="/settings/help" label="Back to Help" />
</Screen>
