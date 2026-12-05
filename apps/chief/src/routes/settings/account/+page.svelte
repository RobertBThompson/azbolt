<script>
	/**
	 * F0 Settings — Account: the profile, and deleting the account
	 * (Robert, 5 Dec 2026). Data tools live under Settings; legal under
	 * Legal & privacy.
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
	<Row
		href="/settings/account/data/delete"
		title="Delete account"
		meta="Not built yet"
		trailing="›"
	/>
</Screen>
