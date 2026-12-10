<script>
	/**
	 * F0 Shell — SH4 App menu.
	 * The overflow owns routing, not settings content. Context switching
	 * stays in SH1; account, help and legal destinations hand off to B8 so
	 * the shell never grows a second settings model.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row, Btn } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';
</script>

<svelte:head><title>Menu · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<!-- Rows in this order (Robert, 5 Dec 2026). The Legal & privacy row is left out until the Privacy and Terms wording is written. -->
	<Banner title="Menu" />
	<Row href="/settings" title="Settings" meta="Jot placement rules, bulk edits and import, sample data" trailing="›" />
	<Row
		href="/settings/account"
		title="Account"
		meta={session.signedIn ? `${session.label} · profile` : 'Profile'}
		trailing="›"
	/>
	<Row href="/settings/help" title="Help" meta="Quick Jot" trailing="›" />
	{#if session.signedIn}
		<Btn primary={false} label="Sign out" onclick={() => session.signOut()} />
	{:else}
		<Btn t="cool" href="/signin?next=/" label="Sign in" />
	{/if}
</Screen>
