<script>
	/**
	 * F0 Settings — account & legal.
	 *
	 * Profile and Your records use the signed-in account. Notifications,
	 * privacy, terms, export and account deletion are not built yet, so
	 * those rows say so instead of inventing a version or a status.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { session } from '$lib/session.svelte.js';
	import { status, work, shell } from '$lib/state.svelte.js';

	const live = $derived(status.source === 'live');
	const emptyLive = $derived(live && Object.keys(currentBook().orgs).length === 0);
	const recordMeta = $derived.by(() => {
		if (!session.signedIn) return 'Sign in to see your records';
		if (!live) return 'Loading…';
		const orgs = Object.keys(currentBook().orgs).length;
		const people = Object.keys(work.people ?? {}).length;
		const spheres = (shell.spheres ?? []).filter((k) => k && k !== 'all').length;
		if (!orgs && !people && !spheres) return 'This account is empty';
		const bits = [];
		if (spheres) bits.push(`${spheres} ${spheres === 1 ? 'sphere' : 'spheres'}`);
		if (orgs) bits.push(`${orgs} ${orgs === 1 ? 'organization' : 'organizations'}`);
		if (people) bits.push(`${people} ${people === 1 ? 'person' : 'people'}`);
		return bits.join(' · ');
	});
</script>

<svelte:head><title>Account · Chief</title></svelte:head>

<Screen back="/settings" nav={false}>
	{#if emptyLive}
		<Banner
			t="cool"
			title="This account is empty"
			meta="Set up your first organization, or load the sample to explore."
		/>
		<Row href="/onboarding/welcome" title="Set up this account" trailing="›" />
		<Row href="/settings/account/data/sample" title="Load sample data" trailing="›" />
	{/if}

	<Row
		href="/settings/account/profile"
		title="Profile"
		meta={session.signedIn ? session.label : 'Sign in to see this account'}
		trailing="›"
	/>
	<Row href="/settings/account/records" title="Your records" meta={recordMeta} trailing="›" />
	<!-- Not built yet: shown only on the sample, never on real records. -->
	{#if !live}
		<Row href="/settings/account/notifications" title="Notifications" meta="Not built yet" trailing="›" />
		<Row href="/settings/account/privacy" title="Privacy" meta="Not built yet" trailing="›" />
		<Row href="/settings/account/terms" title="Terms of use" meta="Not built yet" trailing="›" />
	{/if}
	<Row href="/settings/account/data" title="Your data" meta="Load or remove the sample" trailing="›" />
</Screen>
