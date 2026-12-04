<script>
	/**
	 * New asset group (wave 22, plan 7a). A name and, if you like, a kind
	 * (Book, Application, Property). Assets are put in it from its page or
	 * from each asset's own page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { returnTo } from '$lib/nav.js';
	import { status } from '$lib/state.svelte.js';
	import { addGroup } from '$lib/live.js';

	let name = $state('');
	let kind = $state('');
	let saving = $state(false);
	const live = $derived(status.source === 'live');

	async function create() {
		if (!name.trim() || saving) return;
		saving = true;
		const id = await addGroup({ name, kind });
		saving = false;
		// Back where it was opened from (an asset's page), else the new group.
		if (id) goto(returnTo($page.url, `/records/groups/${id}`));
	}
</script>

<svelte:head><title>New group · Chief</title></svelte:head>

<Screen back="/records" backLabel="Back to Asset" nav={false}>
	<Banner t="warm" title="New group" meta="A whole your assets belong to, across categories. It adds no value and passes on no ownership." />
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			create();
		}}
	>
		<Field label="Name" placeholder="For example: a book, an app, a rental property" bind:value={name} required />
		<Field label="Kind" placeholder="For example: Book, Application, Property" hint="Optional." bind:value={kind} />
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn t="warm" type="submit" label={saving ? 'Saving…' : 'Create group'} disabled={!name.trim() || saving || !live} />
	</form>
	{#if !live}<Note>Sign in to make a group.</Note>{/if}
</Screen>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
