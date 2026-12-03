<script>
	/**
	 * Onboarding — first organization.
	 *
	 * Creates starter spheres if this account has none, then a real
	 * organization marked as the Chief organization. The previous screen
	 * called this a "sphere"; the record that lands is an organization,
	 * because that is what later screens attach endeavors and money to.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note, Select } from '$lib/kit';
	import { addOrganization, addStarterSpheres, makeChief } from '$lib/live.js';
	import { session } from '$lib/session.svelte.js';
	import { shell, status } from '$lib/state.svelte.js';
	import { currentBook } from '$lib/assets.js';

	const KINDS = [
		{ value: 'C', label: 'Personal' },
		{ value: 'B', label: 'Company' },
		{ value: 'DN', label: 'Nonprofit' },
		{ value: 'DO', label: 'DAO' }
	];

	/** @type {Record<string, string[]>} */
	const SPHERES_FOR = {
		C: ['family'],
		B: ['business'],
		DN: ['church'],
		DO: ['business']
	};

	let name = $state('');
	let blurb = $state('');
	let kind = $state(kindFromQuery());
	let saving = $state(false);
	let problem = $state('');
	const existing = $derived(Object.entries(currentBook().orgs));
	const existingId = $derived(currentBook().chief || existing[0]?.[0] || '');
	const existingName = $derived(
		(existingId && currentBook().orgs[existingId]?.name) || existing[0]?.[1]?.name || ''
	);

	function kindFromQuery() {
		if (typeof window === 'undefined') return 'C';
		const v = new URL(window.location.href).searchParams.get('kind');
		return v && SPHERES_FOR[v] ? v : 'C';
	}

	async function createIt() {
		if (!name.trim() || saving) return;
		if (!session.signedIn || status.source !== 'live') {
			problem = 'Sign in first so this organization is saved on your account.';
			return;
		}
		saving = true;
		problem = '';
		try {
			const existing = (shell.spheres ?? []).filter((k) => k && k !== 'all');
			if (!existing.length) {
				const seeded = await addStarterSpheres();
				if (!seeded) {
					problem = 'Could not create the starter spheres. Check that PocketBase is running and try again.';
					return;
				}
			}
			const id = await addOrganization({
				name: name.trim(),
				code: kind,
				blurb: blurb.trim(),
				spheres: SPHERES_FOR[kind] ?? ['family']
			});
			if (!id) {
				problem = 'Could not create the organization. Check that PocketBase is running and try again.';
				return;
			}
			await makeChief(id);
			try {
				sessionStorage.setItem(
					'chief.onboarding.org',
					JSON.stringify({ id, name: name.trim() })
				);
			} catch {
				/* sessionStorage can be blocked; the next step still works without it. */
			}
			goto(`/onboarding/connection?org=${encodeURIComponent(id)}`);
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head><title>First organization · Chief</title></svelte:head>

<Screen back="/onboarding/focus" nav={false}>
	<Banner
		title="Your first organization"
		meta="The group you are organizing for — a household, a company, or another body."
	/>

	{#if !session.signedIn}
		<Note>Sign in first so this is saved on your account. The button will not create a record until you do.</Note>
		<Btn t="cool" href="/signin?next=/onboarding/sphere" label="Sign in" />
	{:else if existingId}
		<Banner
			title="You already have an organization"
			meta="{existingName} is already on this account. You do not need to create a first one."
		/>
		<Btn t="cool" href="/onboarding/connection?org={encodeURIComponent(existingId)}" label="Continue" />
	{:else}
		<Field
			label="What is it called"
			placeholder="Household, a company name…"
			bind:value={name}
			disabled={saving}
		/>
		<Select label="What kind is it" options={KINDS} bind:value={kind} />
		<Field
			label="A line about it"
			placeholder="Optional"
			bind:value={blurb}
			disabled={saving}
		/>
		<Note>
			If this account has no spheres yet, Chief also adds the usual set (Family, Business, and the
			others) so this organization has a place to sit.
		</Note>
		{#if problem}
			<Alert title="Not saved" meta={problem} />
		{/if}
		<Btn
			t="cool"
			label={saving ? 'Saving…' : 'Create it'}
			disabled={saving || !name.trim()}
			onclick={createIt}
		/>
	{/if}
</Screen>
