<script>
	/**
	 * Assets — add, step one.
	 *
	 * Create the useful record first: a name, a category, who holds it
	 * and what it is worth. Only the name is required to save. An asset
	 * with no owner or no value is still saved — it shows up flagged,
	 * because a record you can find beats a record that is complete.
	 *
	 * The technical attributes are the second step, after the draft
	 * exists, so abandoning there loses nothing.
	 *
	 * Signed in, it is stored: the asset, its first valuation (dated today,
	 * in cents) and the owner's whole share (10,000 units). It can sit
	 * inside another asset, valued as a whole or as the sum of its parts
	 * (decision 6). Not signed in, nothing is stored and the screen says so.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Field, Select, Btn, Note, Expander } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { holdingOrgId } from '$lib/foundations.js';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { ASSET_STAGES, activeAssets, parseAmount } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { addAsset } from '$lib/live.js';
	import { Alert } from '$lib/kit';
	import { isMoneyCategory } from '$lib/money.js';

	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	let name = $state('');
	let category = $state($page.url.searchParams.get('category') ?? '');
	// The Chief's own organization unless another is picked.
	let owner = $state(holdingOrgId(currentBook()));
	let value = $state('');
	// "Add a part" on an asset, and "New asset" on a group, arrive with these.
	let parent = $state($page.url.searchParams.get('parent') ?? '');
	const group = $page.url.searchParams.get('group') ?? '';
	let mode = $state('whole');
	/** @type {import('$lib/assets.js').AssetStage} */
	let stage = $state('now');
	let saving = $state(false);
	let problem = $state('');

	const book = currentBook();
	const categories = book.categories
		.filter((c) => c.id === 'money' || !isMoneyCategory(c.id))
		.map((c) => ({ value: c.id, label: c.name }));
	const parents = activeAssets().map((a) => ({ value: a.id, label: a.name }));
	const stages = ASSET_STAGES.map((s) => ({ value: s.key, label: s.label }));
	const modes = [
		{ value: 'whole', label: 'Valued as a whole' },
		{ value: 'parts', label: 'The sum of its parts' }
	];
	const live = status.source === 'live';
	const owners = Object.entries(ORGS).map(([id, o]) => ({ value: id, label: o.name }));
	const fallback = $derived(category ? `/records/assets/in/${category}` : '/records/assets');
	const back = $derived(returnTo($page.url, fallback));

	/** @param {SubmitEvent} e */
	async function create(e) {
		e.preventDefault();
		if (!name.trim() || saving) return;
		problem = '';
		const amount = value.trim() ? parseAmount(value) : null;
		if (amount && !amount.ok) {
			problem = amount.reason;
			return;
		}
		if (!live) {
			goto('/records/assets/new/attributes');
			return;
		}
		saving = true;
		const money = isMoneyCategory(category);
		const id = await addAsset({
			name: name.trim(),
			category: money ? 'money' : category || 'other',
			org: owner || holdingOrgId(currentBook()) || undefined,
			value: amount && amount.ok ? amount.value : null,
			parent: parent || null,
			...(group ? { group } : {}),
			valueMode: mode === 'parts' ? 'parts' : 'whole',
			stage,
			...(money ? { liquidity: 'Liquid', tangibility: 'Intangible' } : {})
		});
		saving = false;
		if (id) goto(returnTo($page.url, money ? `/records/money/accounts/${id}` : `/records/assets/${id}`));
	}
</script>

<svelte:head><title>Add asset · Chief</title></svelte:head>

<Screen {back} backLabel={crumbLabel(back, 'Back to Assets')} nav={false}>
	<p class="step">Step 1 of 2</p>
	<form onsubmit={create}>
		<Field label="Asset name (required)" placeholder="For example: Family home" bind:value={name} required />
		<Expander label="Build it out" t="warm" lede="Category, owner, value and stage can wait. It will be held by the Chief organization until you place it.">
			<Select
				label="Category"
				options={categories}
				bind:value={category}
				placeholder="Choose category"
			/>
			<Select label="Owner" options={owners} bind:value={owner} placeholder="Organization" />
			<Field label="Current value" type="money" placeholder="485,000" hint="Optional. What it is worth today, like 485000." bind:value />
			<Select label="Part of" options={parents} bind:value={parent} placeholder="Not part of anything" />
			<Select label="Value" options={modes} bind:value={mode} />
			<Select label="Stage" options={stages} bind:value={stage} />
		</Expander>
		{#if problem}<Alert title="Check the value" meta={problem} />{/if}
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn
			t="warm"
			type="submit"
			label={saving ? 'Saving…' : 'Create asset draft'}
			disabled={!name.trim() || saving}
		/>
	</form>
	{#if !live}
		<Note>Not signed in: this walks through the steps without storing anything.</Note>
	{/if}
	<Note>
		A name is enough. If you do not pick an owner, it is held by the Chief organization. A missing
		value is flagged rather than hidden.
	</Note>
</Screen>

<style>
	.step {
		margin: 0 4px;
		font-size: 14px;
		font-weight: 700;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
