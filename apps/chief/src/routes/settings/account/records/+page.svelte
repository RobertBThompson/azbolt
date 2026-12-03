<script>
	/**
	 * F0 Settings — the spheres, organizations and people on this account.
	 *
	 * A directory of real records, not a second place to edit them. Each
	 * row opens the same screen the rest of the app already uses.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Blank, Btn, Note, Row, SectionHead } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { sphereOf } from '$lib/spheres.js';
	import { session } from '$lib/session.svelte.js';
	import { shell, status, work } from '$lib/state.svelte.js';

	const live = $derived(status.source === 'live');
	const orgs = $derived(Object.entries(currentBook().orgs));
	const people = $derived(Object.entries(work.people ?? {}));
	const spheres = $derived((shell.spheres ?? []).filter((k) => k && k !== 'all'));
	const empty = $derived(live && !orgs.length && !people.length && !spheres.length);
</script>

<svelte:head><title>Your records · Chief</title></svelte:head>

<Screen back="/settings/account" nav={false}>
	{#if !session.signedIn}
		<Banner title="Not signed in" meta="Sign in to see the records on this account." />
		<Note>Until you sign in, other screens may still show the sample.</Note>
		<Btn t="cool" href="/signin?next=/settings/account/records" label="Sign in" />
	{:else if empty}
		<Banner title="This account is empty" meta="Nothing has been created on this account yet." />
		<Btn t="cool" href="/onboarding/welcome" label="Set up this account" />
		<Btn href="/settings/account/data/sample" primary={false} label="Load sample data" />
	{:else if live}
		<SectionHead label="Spheres" count={spheres.length} />
		{#if spheres.length}
			{#each spheres as key (key)}
				<Row href="/sphere/switch" title={sphereOf(key).name} trailing="›" />
			{/each}
		{:else}
			<Blank>No spheres yet.</Blank>
		{/if}
		<Btn href="/sphere/switch" primary={false} label="Open sphere switcher" />

		<SectionHead label="Organizations" count={orgs.length} />
		{#if orgs.length}
			{#each orgs as [id, org] (id)}
				<Row href="/organizations/{id}" title={org.name} trailing="›" />
			{/each}
		{:else}
			<Blank>No organizations yet.</Blank>
		{/if}
		<Btn href="/organizations" primary={false} label="Open Organizations" />

		<SectionHead label="People" count={people.length} />
		{#if people.length}
			{#each people as [id, person] (id)}
				<Row href="/people/{id}" title={person.name} trailing="›" />
			{/each}
		{:else}
			<Blank>No people yet.</Blank>
		{/if}
		<Btn href="/people" primary={false} label="Open People" />
	{:else}
		<Note>Loading your records…</Note>
	{/if}
</Screen>
