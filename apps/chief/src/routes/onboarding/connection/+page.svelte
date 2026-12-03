<script>
	/**
	 * Onboarding — first person.
	 *
	 * Saves a real person on this account, optionally tied to the
	 * organization created in the previous step. Skip leaves the person
	 * out and goes to Today; it does not invent a record.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { addPerson } from '$lib/live.js';
	import { session } from '$lib/session.svelte.js';
	import { status } from '$lib/state.svelte.js';

	const stored = readStored();
	const orgId = orgFromQuery() || stored.id;
	const orgName = $derived(currentBook().orgs[orgId]?.name ?? stored.name);
	const orgSpheres = $derived(currentBook().orgs[orgId]?.spheres ?? []);

	let fullName = $state('');
	let relationship = $state('');
	let saving = $state(false);
	let problem = $state('');

	function orgFromQuery() {
		if (typeof window === 'undefined') return '';
		return new URL(window.location.href).searchParams.get('org') ?? '';
	}

	function readStored() {
		if (typeof window === 'undefined') return { id: '', name: '' };
		try {
			const raw = sessionStorage.getItem('chief.onboarding.org');
			if (!raw) return { id: '', name: '' };
			const parsed = JSON.parse(raw);
			return { id: parsed.id ?? '', name: parsed.name ?? '' };
		} catch {
			return { id: '', name: '' };
		}
	}

	/** @param {string} value */
	function splitName(value) {
		const parts = value.trim().split(/\s+/);
		return { first_name: parts[0] ?? '', last_name: parts.slice(1).join(' ') };
	}

	async function finish() {
		if (!fullName.trim() || saving) return;
		if (!session.signedIn || status.source !== 'live') {
			problem = 'Sign in first so this person is saved on your account.';
			return;
		}
		saving = true;
		problem = '';
		try {
			const { first_name, last_name } = splitName(fullName);
			const id = await addPerson({
				first_name,
				last_name,
				relationship: relationship.trim(),
				spheres: orgSpheres
			});
			if (!id) {
				problem = 'Could not create the person. Check that PocketBase is running and try again.';
				return;
			}
			goto('/');
		} finally {
			saving = false;
		}
	}

	function skip() {
		goto('/');
	}
</script>

<svelte:head><title>A first person · Chief</title></svelte:head>

<Screen back="/onboarding/sphere" nav={false}>
	<Banner
		title="Add a person"
		meta={orgName ? `Someone connected to ${orgName}. You can skip this and add people later.` : 'Someone you organize with. You can skip this and add people later.'}
	/>

	{#if !session.signedIn}
		<Note>Sign in first so this is saved on your account.</Note>
		<Btn t="cool" href="/signin?next=/onboarding/connection" label="Sign in" />
		<Btn primary={false} label="Skip for now" onclick={skip} />
	{:else}
		<Field
			label="Their name"
			placeholder="First and last name"
			bind:value={fullName}
			disabled={saving}
		/>
		<Field
			label="How they relate to you"
			placeholder="Partner, colleague, attorney…"
			bind:value={relationship}
			disabled={saving}
		/>
		{#if problem}
			<Alert title="Not saved" meta={problem} />
		{/if}
		<Btn
			t="cool"
			label={saving ? 'Saving…' : 'Save and finish'}
			disabled={saving || !fullName.trim()}
			onclick={finish}
		/>
		<Btn primary={false} label="Skip for now" disabled={saving} onclick={skip} />
	{/if}
</Screen>
