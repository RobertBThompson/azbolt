<script>
	/**
	 * F0 Shell — sign in.
	 *
	 * Deliberately not a gate on every screen. Signing in is what turns
	 * People, Organizations, Money and the rest into this account's
	 * records. After sign-in, a `next` query can send you back to the
	 * screen that asked you to sign in.
	 *
	 * Sign up and sign in share one form because this is a single-user
	 * install in practice — the difference is one request, not one screen.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note, Seg } from '$lib/kit';
	import { session } from '$lib/session.svelte.js';
	import { backendUp, SIGNUP_OPEN } from '$lib/pb.js';

	/** 0 = sign in, 1 = create account. Seg speaks in indexes. */
	let mode = $state(0);
	let email = $state('');
	let password = $state('');
	let name = $state('');
	/** Edited in the signed-in panel, seeded from whatever is stored. */
	let displayName = $state('');
	let seeded = $state(false);

	const creating = $derived(SIGNUP_OPEN && mode === 1);
	const ready = $derived(email.trim().length > 0 && password.length > 0 && !session.busy);

	const reachable = backendUp();
	/** Sent here because the session ran out (BackendProblem). */
	const ended = typeof window !== 'undefined' && new URL(window.location.href).searchParams.has('ended');

	$effect(() => {
		if (session.signedIn && session.user && !seeded) {
			displayName = session.user.name ?? '';
			seeded = true;
		}
	});

	/** Only an in-app path is allowed, so `next` cannot send the browser elsewhere. */
	function nextPath() {
		if (typeof window === 'undefined') return '/';
		const next = new URL(window.location.href).searchParams.get('next');
		if (
			next &&
			next.startsWith('/') &&
			!next.startsWith('//') &&
			!next.includes('://')
		) {
			return next;
		}
		// Sign-in lands on Home unless a screen asked to come back to it.
		return '/';
	}

	async function submit() {
		if (!ready) return;
		const ok = creating
			? await session.signUp(email.trim(), password, name.trim())
			: await session.signIn(email.trim(), password);
		if (ok) goto(nextPath());
	}
</script>

<svelte:head><title>Sign in · Chief</title></svelte:head>

<Screen back="/menu" nav={false} plain={!session.signedIn}>
	{#if session.signedIn}
		<Banner title="Signed in" meta={session.label} />

		<form
			onsubmit={(e) => {
				e.preventDefault();
				session.setName(displayName.trim());
			}}
		>
			<Field
				label="Display name"
				placeholder={session.user?.name || 'How Chief should address you'}
				autocomplete="name"
				disabled={session.busy}
				bind:value={displayName}
			/>
			{#if session.user?.email}
				<Field label="Email" value={session.user.email} disabled />
			{/if}
			<Btn
				primary={false}
				type="submit"
				disabled={session.busy || displayName.trim() === ''}
				label={session.busy ? 'Saving…' : 'Save name'}
			/>
		</form>

		{#if session.error}
			<Alert title="Could not save" meta={session.error} />
		{/if}

		<Note>
			When you are signed in, People, Organizations, Money and the other record screens use this
			account. Settings that are not built yet say so instead of showing sample figures.
		</Note>
		<Btn t="cool" href={nextPath()} label="Continue" />
		<Btn href="/settings/account/profile" primary={false} label="Open profile" />
		<Btn primary={false} label="Sign out" onclick={() => session.signOut()} />
	{:else}
		{#await reachable then up}
			{#if !up}
				<Alert
					title="No backend reachable"
					meta="Chief is running on design placeholders. Signing in needs PocketBase to answer at /api."
				/>
			{/if}
		{/await}

		{#if ended}
			<Alert title="Your session ended" meta="Sign in again to pick up where you left off." />
		{/if}
		<Banner title="Chief" meta="Sign in to keep your own records." />
		{#if SIGNUP_OPEN}
			<Seg a="Sign in" b="Create account" t="cool" bind:active={mode} />
		{:else}
			<Note>This install is invite-only. Sign in with the account that was created for you.</Note>
		{/if}

		<form
			onsubmit={(e) => {
				e.preventDefault();
				submit();
			}}
		>
			{#if creating}
				<Field
					label="Name"
					placeholder="What Chief should call you"
					autocomplete="name"
					disabled={session.busy}
					bind:value={name}
				/>
			{/if}
			<Field
				label="Email"
				type="email"
				placeholder="you@example.com"
				disabled={session.busy}
				bind:value={email}
			/>
			<Field
				label="Password"
				type="password"
				autocomplete={creating ? 'new-password' : 'current-password'}
				placeholder={creating ? 'At least 8 characters' : ''}
				disabled={session.busy}
				bind:value={password}
			/>

			{#if session.error}
				<Alert title="Not signed in" meta={session.error} />
			{/if}

			<Btn
				t="cool"
				type="submit"
				disabled={!ready}
				label={session.busy ? 'Working…' : creating ? 'Create account' : 'Sign in'}
			/>
			{#if !ready && !session.busy}
				<p class="why">Enter your email and password{creating ? ', and a name,' : ''} to {creating ? 'create the account' : 'sign in'}.</p>
			{/if}
		</form>

		<Note>
			Records are scoped to the account that created them, so nothing you add here is visible to
			another sign-in.
		</Note>
	{/if}
</Screen>

<style>
	.why {
		margin: -4px 2px 0;
		font-size: 13.5px;
		color: var(--on-field-2);
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 9px;
	}
</style>
