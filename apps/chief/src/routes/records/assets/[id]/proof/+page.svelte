<script>
	/**
	 * Assets — claims and files.
	 * What is on file to show the asset is what it is said to be, held
	 * where it is said to be, by whom. A tick is a claim that has been
	 * checked; a dash is one that has not, and says so.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Row, Btn, Blank, ConfirmDelete, Note } from '$lib/kit';
	import { page } from '$app/stores';
	import { status } from '$lib/state.svelte.js';
	import { listFor, removeClaim } from '$lib/live.js';

	const id = $derived($page.params.id ?? '');
	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const a = $derived(data.asset);
	const verified = $derived(a.claims.filter((c) => c.verified).length);
	/** @type {Record<string, any>[]} */
	let rows = $state([]);
	let deleting = $state('');
	$effect(() => {
		status.version;
		if (status.source === 'live' && id) listFor('claims', 'asset', id).then((list) => (rows = list));
	});
	async function drop(/** @type {string} */ rowId) {
		if (deleting) return;
		deleting = rowId;
		const ok = await removeClaim(rowId);
		deleting = '';
		if (ok) rows = rows.filter((r) => r.id !== rowId);
	}
</script>

<svelte:head><title>Claims & files · Chief</title></svelte:head>

<Screen back="/records/assets/{id}" nav={false}>
	<PageHead
		eyebrow={a.name}
		title="Claims & files"
		meta="{verified} of {a.claims.length} verified"
	/>
	{#if status.source === 'live'}
		{#each rows as c (c.id)}
			<div class="claim">
				<Row t="warm" title={c.kind} meta={c.detail || 'No detail'} trailing={c.verified ? 'Verified' : 'Unchecked'} />
				{#if c.storage_type === 'url' && c.locator}
					<a class="open-link" href={c.locator} target="_blank" rel="noopener noreferrer">Open the proof ↗</a>
				{/if}
				<ConfirmDelete
					label="Delete this claim"
					title="Delete this claim?"
					meta="This cannot be undone."
					busy={deleting === c.id}
					onconfirm={() => drop(c.id)}
				/>
			</div>
		{:else}
			<Blank>No claims on file yet.</Blank>
		{/each}
	{:else}
		{#each a.claims as c, i (c.kind + i)}
			<Row t="warm" title={c.kind} meta={c.detail} trailing={c.verified ? 'Verified' : 'Unchecked'} />
		{:else}
			<Blank>No proof on file yet.</Blank>
		{/each}
		<Note>Sign in to add or delete claims.</Note>
	{/if}
	<Btn t="warm" href="/records/assets/{id}/proof/new" label="Add claim" />
</Screen>

<style>
	.claim { display: flex; flex-direction: column; gap: 8px; }
	.open-link {
		align-self: flex-start;
		padding: 4px;
		font-size: 14px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
