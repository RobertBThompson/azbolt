<script>
	/**
	 * F0 Settings — Account: the profile (Robert, 5 Dec 2026). Deleting the
	 * account is left off the list until it is built (its pages are under
	 * data/delete). Data tools live under Settings.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Row } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';
</script>

<svelte:head><title>Account · Chief</title></svelte:head>

<Screen back="/menu" backLabel="Back to Menu" nav={false}>
	<Row
		href="/settings/account/profile"
		title="Profile"
		meta={session.signedIn ? session.label : 'Sign in to see this account'}
		trailing="›"
	/>
</Screen>
