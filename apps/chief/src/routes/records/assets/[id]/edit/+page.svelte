<script>
	/**
	 * Assets — edit the record itself.
	 *
	 * Name, category, location and the short description. Location is
	 * where the asset is, and is stored on the record (the `storage`
	 * field). Ownership is not typed here: it is a link, added from the
	 * asset page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note, PageHead, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { ASSET_STAGES, ASSET_UNITS, currentBook, stageOf } from '$lib/assets.js';
	import { REVIEW_CADENCES, isMoneyCategory } from '$lib/money.js';
	import { status } from '$lib/state.svelte.js';
	import { saveAsset } from '$lib/live.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const id = $derived($page.params.id ?? '');
	// Seeds the form once; the layout load has refused an unknown id.
	// svelte-ignore state_referenced_locally
	const a = data.asset;
	const book = $derived(currentBook());
	const locked = isMoneyCategory(a.category);
	const categories = $derived(
		book.categories
			.filter((c) => (locked ? isMoneyCategory(c.id) : !isMoneyCategory(c.id)))
			.map((c) => ({ value: c.id, label: c.name }))
	);

	let name = $state(a.name);
	let category = $state(locked ? 'money' : a.category);
	let location = $state(a.storage ?? '');
	let blurb = $state(a.blurb ?? '');
	let stage = $state(stageOf(a));
	let unit = $state(a.unit || 'usd');
	// A reminder to re-score a token asset (it is not a money account).
	let cadence = $state(a.reviewCadence || '');
	const cadences = REVIEW_CADENCES.map((c) => ({ value: c.value, label: c.label }));
	const units = ASSET_UNITS.map((u) => ({ value: u.key, label: u.label }));
	let saving = $state(false);
	let problem = $state('');
	const live = status.source === 'live';
	const stages = ASSET_STAGES.map((s) => ({ value: s.key, label: s.label }));

	async function save() {
		problem = '';
		if (!live) return void (problem = 'Sign in to save this asset.');
		if (!name.trim()) return void (problem = 'The asset needs a name.');
		saving = true;
		const ok = await saveAsset(id, {
			name: name.trim(),
			category: locked ? 'money' : category || a.category,
			blurb: blurb.trim(),
			storage: location.trim(),
			parent: a.parent ?? null,
			valueMode: a.valueMode,
			notes: a.notes,
			liquidity: a.liquidity,
			tangibility: a.tangibility,
			moneyKind: a.moneyKind,
			reviewCadence: locked ? a.reviewCadence : unit === 'usd' ? '' : cadence,
			stage,
			unit: locked ? 'usd' : unit,
			stageSet: stage !== stageOf(a) ? new Date() : undefined
		});
		saving = false;
		if (ok) goto(returnTo($page.url, `/records/assets/${id}`));
		else problem = status.error || 'Could not save.';
	}
</script>

<svelte:head><title>Edit {a.name} · Chief</title></svelte:head>

<Screen back={`/records/assets/${id}`} backLabel={crumbLabel(`/records/assets/${id}`, 'Back to the asset')} nav={false}>
	<PageHead eyebrow={a.name} title="Edit asset" meta="Name, category and where it is." />
	<Field label="Name" bind:value={name} required disabled={saving} />
	<Select label="Category" options={categories} bind:value={category} />
	<Select label="Stage" options={stages} bind:value={stage} />
	{#if !locked}
		<Select label="Counted in" options={units} bind:value={unit} />
		{#if unit !== 'usd'}
			<Note>Counted in {unit}, never added to your money totals (Value, Owed, Equity).</Note>
			<Select label="Re-score reminder" options={cadences} bind:value={cadence} placeholder="No reminder" />
			<Note>Optional. A reminder shows on the calendar when it is time to look at this asset's score again.</Note>
		{/if}
	{/if}
	{#if locked}
		<Note>Money is a fixed category and cannot be changed or renamed.</Note>
	{/if}
	<Field
		label="Location"
		placeholder="For example: In the front room"
		bind:value={location}
		disabled={saving}
	/>
	<Field label="A line about it" placeholder="Optional" bind:value={blurb} disabled={saving} />
	<Note>Who owns it is set with an ownership link, not in this form.</Note>
	{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	<Btn t="warm" label={saving ? 'Saving…' : 'Save'} onclick={save} disabled={saving || !name.trim()} />
	<Btn primary={false} href="/records/assets/{id}" label="Cancel" />
</Screen>
