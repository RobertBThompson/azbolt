<script>
	/**
	 * License (wave 24): this asset is a right granted out of another one —
	 * film rights out of a book's copyright, a franchise out of a brand.
	 * Who holds the license is this asset's owner, as with any asset; the
	 * asset it comes out of keeps its own owners and shows the license on
	 * its page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { activeAssets } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { saveLicense } from '$lib/live.js';

	/** @type {{ data: { asset: import('$lib/assets.js').Asset } }} */
	let { data } = $props();
	const id = $page.params.id ?? '';
	const a = $derived(data.asset);
	const live = $derived(status.source === 'live');
	// Any other asset of yours, by name.
	const options = $derived(
		activeAssets()
			.filter((x) => x.id !== id)
			.map((x) => ({ value: x.id, label: x.name }))
			.sort((p, q) => p.label.localeCompare(q.label))
	);

	/** @param {Date|null|undefined} d */
	const iso = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '');
	// Seeds the fields once.
	// svelte-ignore state_referenced_locally
	let from = $state(data.asset.licensedFrom ?? '');
	// svelte-ignore state_referenced_locally
	let terms = $state(data.asset.licenseTerms ?? '');
	// svelte-ignore state_referenced_locally
	let ends = $state(iso(data.asset.licenseEnds));
	let saving = $state(false);

	/** @param {string|null} pick */
	async function save(pick) {
		if (saving) return;
		saving = true;
		const ok = await saveLicense(id, { from: pick, terms, ends: ends ? new Date(`${ends}T12:00:00`) : null });
		saving = false;
		if (ok) goto(`/records/assets/${id}`);
	}
</script>

<svelte:head><title>License · Chief</title></svelte:head>

<Screen back="/records/assets/{id}" backLabel="Back to {a.name}" nav={false}>
	<Banner
		t="warm"
		title="Licensed out of another asset"
		meta="A right granted out of something else: film rights out of a book, a franchise out of a brand. Whoever owns this asset holds the license."
	/>
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			save(from || null);
		}}
	>
		<Select label="Granted out of" options={options} placeholder="Choose an asset" bind:value={from} />
		<Field label="Terms" placeholder="For example: exclusive film rights, North America" hint="Optional. One line." bind:value={terms} />
		<Field label="Ends" type="date" hint="Optional." bind:value={ends} />
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn t="warm" type="submit" label={saving ? 'Saving…' : 'Save license'} disabled={!from || saving || !live} />
	</form>
	{#if a.licensedFrom && live}
		<Btn primary={false} label="This is not a license" onclick={() => save(null)} disabled={saving} />
	{/if}
	{#if !live}<Note>Sign in to record a license.</Note>{/if}
</Screen>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
