<script>
	/**
	 * Shown in place of every screen when someone signed in cannot be shown
	 * their own records (status.problem). Their records are never swapped
	 * for the sample: they see what happened and a way on.
	 */
	import { onMount } from 'svelte';
	import Screen from './Screen.svelte';
	import { Alert, Btn, Note } from '$lib/kit';
	import { retryLoad } from '$lib/live.js';
	import { session } from '$lib/session.svelte.js';
	import { page } from '$app/stores';
	// Signing in again brings you back to the screen you were on.
	const again = $derived(
		`/signin?ended=1&next=${encodeURIComponent($page.url.pathname + $page.url.search)}`
	);

	/** @type {{ problem: 'unreachable'|'expired' }} */
	let { problem } = $props();
	let trying = $state(false);

	// Coming back online tries again by itself.
	onMount(() => {
		if (problem !== 'unreachable') return;
		const again = () => retry();
		window.addEventListener('online', again);
		return () => window.removeEventListener('online', again);
	});

	async function retry() {
		if (trying) return;
		trying = true;
		try {
			await retryLoad();
		} finally {
			trying = false;
		}
	}
</script>

<svelte:head><title>{problem === 'expired' ? 'Signed out' : 'Can’t reach your records'} · Chief</title></svelte:head>

<Screen nav={false}>
	{#if problem === 'expired'}
		<h1 class="head">Your session ended</h1>
		<Alert title="Sign in again to see your records" meta="For your security the sign-in ran out or was ended on another device. Nothing you saved is lost." />
		<Btn t="cool" href={again} label="Sign in again" />
	{:else}
		<h1 class="head">Can’t reach your records</h1>
		<Alert title="Chief could not reach your records" meta="The server did not answer in time or refused the request. Check the connection, then try again." />
		<Btn t="cool" label={trying ? 'Trying…' : 'Try again'} disabled={trying} onclick={retry} />
		<Note>Nothing is shown in their place, so you never mistake placeholders for your own records.</Note>
		<Btn primary={false} label="Sign out" onclick={() => session.signOut()} />
	{/if}
</Screen>

<style>
	.head {
		margin: 8px 0 4px;
		font-size: 26px;
		line-height: 1.2;
		color: var(--on-field);
	}
</style>
