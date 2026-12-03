<script>
	/**
	 * Assets - add a claim.
	 * Stores the claim itself (kind and a short detail) on the asset.
	 * Attaching a file or URL is not built yet, and is not faked.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { status } from '$lib/state.svelte.js';
	import { addClaim } from '$lib/live.js';
	import { CLAIM_KINDS } from '$lib/assets.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const a = $derived(data.asset);
	const id = $derived($page.params.id ?? '');
	const kinds = CLAIM_KINDS.map((value) => ({ value, label: value }));

	let kind = $state('Statement');
	let detail = $state('');
	let saving = $state(false);
	const live = status.source === 'live';

	async function save() {
		if (!kind || saving) return;
		saving = true;
		const row = await addClaim(id, { kind, detail: detail.trim() });
		saving = false;
		if (row) goto(`/records/assets/${id}/proof`);
	}
</script>

<svelte:head><title>Add claim - Chief</title></svelte:head>

<Screen back="/records/assets/{id}/proof" nav={false}>
	<Banner t="warm" title="Add a claim" meta="What this asset can show, in a sentence." />
	<Select label="Kind" options={kinds} bind:value={kind} />
	<Field label="Detail" placeholder="For example: latest statement on file" bind:value={detail} />
	<Note>Attaching a file or a link is not built yet. The claim itself is stored.</Note>
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<Btn t="warm" label={saving ? 'Saving.' : 'Add claim'} onclick={save} disabled={!kind || saving || !live} />
	{#if !live}<Note>Sign in to store a claim.</Note>{/if}
</Screen>
