<script>
	/**
	 * Assets - add a claim.
	 * Stores the claim itself (kind and a short detail) on the asset, and
	 * optionally a link to where the proof is kept: a file in your cloud,
	 * a Drive link, a web page (plan 7d). Files are not uploaded to the
	 * server.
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
	let link = $state('');
	// A link, when given, has to be a web address.
	const linkOk = $derived(!link.trim() || /^https?:\/\/\S+$/i.test(link.trim()));
	let saving = $state(false);
	const live = status.source === 'live';

	async function save() {
		if (!kind || saving) return;
		saving = true;
		const row = await addClaim(id, { kind, detail: detail.trim(), link: link.trim() });
		saving = false;
		if (row) goto(`/records/assets/${id}/proof`);
	}
</script>

<svelte:head><title>Add claim - Chief</title></svelte:head>

<Screen back="/records/assets/{id}/proof" nav={false}>
	<Banner t="warm" title="Add a claim" meta="What this asset can show, in a sentence." />
	<Select label="Kind" options={kinds} bind:value={kind} />
	<Field label="Detail" placeholder="For example: latest statement on file" bind:value={detail} />
	<Field
		label="Link"
		type="url"
		placeholder="https://…"
		hint="Optional. Where the proof is kept: a Drive or Nextcloud file, a web page. Nothing is uploaded."
		bind:value={link}
	/>
	{#if !linkOk}<Note>A link starts with https:// (or http://).</Note>{/if}
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<Btn t="warm" label={saving ? 'Saving.' : 'Add claim'} onclick={save} disabled={!kind || saving || !live || !linkOk} />
	{#if !live}<Note>Sign in to store a claim.</Note>{/if}
</Screen>
