<script>
	/**
	 * B8 System & Trust.
	 * Settings left the bottom nav: it sits in the app-bar context menu, one
	 * tap from every screen instead of two taps from one.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row, SectionHead } from '$lib/kit';
	import ImportLink from '$lib/ImportLink.svelte';
	import { currentBook } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	const live = $derived(status.source === 'live');

	const emptyLive = $derived(
		status.source === 'live' && Object.keys(currentBook().orgs).length === 0
	);
</script>

<svelte:head><title>Settings · Chief</title></svelte:head>

<Screen back="/menu" backLabel="Back to Menu" nav={false}>
	{#if emptyLive}
		<Banner t="cool" title="This account is empty" meta="Set up your first organization to begin." />
		<Row href="/onboarding/welcome" title="Set up this account" trailing="›" />
	{/if}
	<Row
		t="ai"
		href="/jot/rules"
		title="Jot placement rules"
		meta="What Chief learned from you"
		trailing="›"
	/>
	<SectionHead label="Data management" />
	<Row href="/settings/data/edit" title="Bulk edits" meta="Change existing records" trailing="›" />
	<Row href="/settings/data/import" title="Bulk import" meta="Create new records" trailing="›" />
	<Row href="/settings/data/history" title="Operation history" meta="What each bulk change did, and undo" trailing="›" />
	{#if live}<ImportLink />{/if}
	<Row href="/settings/account/data/export" title="Export Chief map" meta="Not built yet" trailing="›" />
	<Row
		href="/settings/account/data/sample/remove"
		title="Remove sample data"
		meta="Takes out only the sample records, never yours"
		trailing="›"
	/>
</Screen>
