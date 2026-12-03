<script>
	/**
	 * B8 System & Trust.
	 * Settings left the bottom nav: it sits in the app-bar context menu, one
	 * tap from every screen instead of two taps from one.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	const live = $derived(status.source === 'live');

	const emptyLive = $derived(
		status.source === 'live' && Object.keys(currentBook().orgs).length === 0
	);
</script>

<svelte:head><title>Settings · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	{#if emptyLive}
		<Banner
			t="cool"
			title="This account is empty"
			meta="Set up your first organization, or load the sample to explore."
		/>
		<Row href="/onboarding/welcome" title="Set up this account" trailing="›" />
		<Row href="/settings/account/data/sample" title="Load sample data" trailing="›" />
	{/if}

	{#if !live}
		<Row href="/settings/integrations" title="Integrations" meta="Not built yet" trailing="›" />
	{/if}
	<Row
		t="ai"
		href="/settings/ai"
		title="AI & privacy"
		meta="What Chief may do without you"
		trailing="›"
	/>
	<Row href="/settings/help" title="Help" meta="Quick Jot, and how to reach us" trailing="›" />
	<Row
		href="/settings/account"
		title="Account & legal"
		meta="Profile, your records, your data"
		trailing="›"
	/>
	<Row
		t="ai"
		href="/jot/rules"
		title="Jot placement rules"
		meta="What Chief learned from you"
		trailing="›"
	/>
</Screen>
