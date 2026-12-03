<script>
	/**
	 * F0 Settings — account profile.
	 *
	 * Reads and saves the signed-in user's PocketBase record. Email is
	 * shown, not edited here. There is no timezone field on the account,
	 * so that is not offered. Sign out is the same session the rest of
	 * the app uses.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';

	let displayName = $state('');
	let seeded = $state(false);

	$effect(() => {
		if (session.signedIn && session.user && !seeded) {
			displayName = session.user.name ?? '';
			seeded = true;
		}
	});

	function signOut() {
		session.signOut();
		goto('/signin');
	}
</script>

<svelte:head><title>Profile · Chief</title></svelte:head>

<Screen back="/settings/account">
	{#if session.signedIn && session.user}
		<Banner title={session.label} meta={session.user.email} />

		<form
			onsubmit={(e) => {
				e.preventDefault();
				session.setName(displayName.trim());
			}}
		>
			<Field
				label="Name"
				placeholder="How Chief should address you"
				autocomplete="name"
				disabled={session.busy}
				bind:value={displayName}
			/>
			<Field label="Email" value={session.user.email ?? ''} disabled />
			<Note>Email is the sign-in for this account. Changing it is not built yet.</Note>
			<Btn
				t="cool"
				type="submit"
				disabled={session.busy || displayName.trim() === ''}
				label={session.busy ? 'Saving…' : 'Save name'}
			/>
		</form>

		{#if session.error}
			<Alert title="Could not save" meta={session.error} />
		{/if}

		<Btn primary={false} label="Sign out" onclick={signOut} />
	{:else}
		<Banner title="Not signed in" meta="Sign in to see and edit this account." />
		<Note>
			Profile, email and sign out need a signed-in account. The sample book does not have one.
		</Note>
		<Btn t="cool" href="/signin?next=/settings/account/profile" label="Sign in" />
	{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
</style>
