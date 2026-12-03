<script>
	/**
	 * F0 Settings — privacy policy.
	 *
	 * There is no published policy to show or download yet.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Note } from '$lib/kit';
</script>

<svelte:head><title>Privacy · Chief</title></svelte:head>

<Screen back="/settings/account" nav={false}>
	<Banner title="Privacy" meta="Not built yet" />
	<Note>
		A privacy policy has not been published yet. There is no version number and no copy to
		download. This screen will hold the policy once it exists.
	</Note>
</Screen>
