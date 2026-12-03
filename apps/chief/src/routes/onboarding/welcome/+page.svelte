<script>
	/**
	 * Onboarding — welcome.
	 *
	 * Apple and Google sign-in were never wired, so they are gone. Sign
	 * in uses the same account as the rest of Chief. Load sample is the
	 * same action as Settings → Your data.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';
</script>

<svelte:head><title>Welcome · Chief</title></svelte:head>

<Screen back="/onboarding" nav={false}>
	<Banner title="Welcome" meta="Your records stay on this account, and only this account can see them." />
	<Note>
		Chief is invite-only in this install: an account already has to exist, or a superuser has to
		create one. Continue with Apple or Google is not offered because it is not built.
	</Note>

	{#if session.signedIn}
		<Btn t="cool" href="/onboarding/focus" label="Continue" />
		<Btn href="/settings/account/data/sample" primary={false} label="Load sample data instead" />
	{:else}
		<Btn t="cool" href="/signin?next=/onboarding/focus" label="Sign in to continue" />
		<Btn href="/settings/account/data/sample" primary={false} label="Load sample data" />
	{/if}
</Screen>
