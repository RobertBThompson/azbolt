<script>
	/**
	 * F0 Settings — delete this account.
	 *
	 * Account deletion is not built yet. The real account name is shown
	 * so this is clearly about the signed-in user, but nothing is removed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';
</script>

<svelte:head><title>Delete this account · Chief</title></svelte:head>

<Screen back="/settings/account/data" nav={false}>
	<Banner
		t="alert"
		title="Delete this account"
		meta={session.signedIn ? session.label : 'Not signed in'}
	/>
	<Note>
		Account deletion is not built yet. Nothing on this account will be removed from this screen.
	</Note>
	<Btn href="/settings/account/data/delete/confirm" t="alert" label="Continue" />
</Screen>
