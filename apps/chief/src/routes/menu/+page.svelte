<script>
	/**
	 * F0 Shell — SH4 App menu.
	 * The overflow owns routing, not settings content. Context switching
	 * stays in SH1; account, help and legal destinations hand off to B8 so
	 * the shell never grows a second settings model.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row, Btn } from '$lib/kit';
	import { SPHERES, sphereOf } from '$lib/spheres.js';
	import { shell } from '$lib/state.svelte.js';
	import { session } from '$lib/session.svelte.js';

	const sphere = $derived(shell.sphere === 'all' ? SPHERES.all : sphereOf(shell.sphere));
</script>

<svelte:head><title>Menu · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<Banner title={sphere.name} meta="Sphere controls and account actions." />
	<Row href="/settings" title="Settings" meta="Account, AI and help" trailing="›" />
	<Row href="/settings/help" title="Help" meta="Quick Jot and how to reach us" trailing="›" />
	<Row
		href="/settings/account"
		title="Account & legal"
		meta="Profile, your records, your data"
		trailing="›"
	/>
	<Row
		href="/sphere/switch"
		title="Switch sphere"
		meta="Family, Business, Church — the area you are in"
		trailing="›"
	/>
	{#if session.signedIn}
		<Row href="/settings/account/profile" title="Account" meta={session.label} trailing="›" />
		<Btn primary={false} label="Sign out" onclick={() => session.signOut()} />
	{:else}
		<Btn t="cool" href="/signin?next=/settings/account/profile" label="Sign in" />
	{/if}
</Screen>
