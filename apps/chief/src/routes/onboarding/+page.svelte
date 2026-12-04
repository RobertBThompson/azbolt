<script>
	/**
	 * Onboarding start.
	 *
	 * New empty accounts can create real records or load the sample.
	 * This used to animate a fake "Preparing your sphere" progress bar;
	 * it no longer does. There is no automatic redirect from Today, so
	 * a signed-in account already in use can ignore this path.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Btn, Note } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { session } from '$lib/session.svelte.js';
	import { status } from '$lib/state.svelte.js';

	const live = $derived(status.source === 'live');
	const hasOrgs = $derived(Object.keys(currentBook().orgs).length > 0);
</script>

<svelte:head><title>Set up Chief · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<Banner
		title="Set up Chief"
		meta="A few steps to create your first records, or load the sample to explore."
	/>

	{#if session.signedIn && live && hasOrgs}
		<Note>This account already has organizations. You can add more anytime.</Note>
		<Btn t="cool" href="/" label="Back to Today" />
		<Btn href="/onboarding/welcome" primary={false} label="Add another organization" />
	{:else if session.signedIn}
		<Btn t="cool" href="/onboarding/welcome" label="Set up this account" />
		<Btn href="/settings/account/data/sample" primary={false} label="Load sample data" />
	{:else}
		<Note>Sign in first so what you create is saved on this account.</Note>
		<Btn t="cool" href="/signin?next=/onboarding/welcome" label="Sign in" />
		<Btn href="/settings/account/data/sample" primary={false} label="Load sample data" />
	{/if}
</Screen>
