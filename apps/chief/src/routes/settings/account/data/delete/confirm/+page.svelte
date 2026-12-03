<script>
	/**
	 * F0 Settings — confirm account deletion.
	 *
	 * The confirm button does not delete anything. Live deletion is
	 * deferred so a mis-tap cannot wipe an account that is in use.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';
</script>

<svelte:head><title>Delete this account · Chief</title></svelte:head>

<Screen back="/settings/account/data/delete" nav={false}>
	<Banner
		t="alert"
		title="Delete this account?"
		meta={session.signedIn ? session.label : 'Not signed in'}
	/>
	<Alert
		title="Not built yet"
		meta="Pressing delete will not remove this account or any of its records."
	/>
	<Note>
		When this is built, it will ask for a confirmation and then remove the account. That work
		has not started, so the button below does nothing.
	</Note>
	<Btn t="alert" label="Delete this account" disabled />
	<Btn href="/settings/account/data" primary={false} label="Cancel" />
</Screen>
