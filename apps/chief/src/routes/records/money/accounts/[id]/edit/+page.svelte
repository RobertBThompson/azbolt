<script>
	/**
	 * Money — edit an account's name, kind, cadence and notes.
	 * The balance is not edited here: a new balance is a dated update.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Field, Select, Btn, Alert, Note } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { assetOf } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { saveAsset } from '$lib/live.js';
	import { isMoneyAsset, MONEY_KINDS, REVIEW_CADENCES } from '$lib/money.js';

	const id = $derived($page.params.id ?? '');
	const a = $derived(assetOf(id));
	const back = $derived(returnTo($page.url, `/records/money/accounts/${id}`));
	const kinds = MONEY_KINDS.map((k) => ({ value: k.value, label: k.label }));
	const cadences = [
		{ value: '', label: 'No set cadence' },
		...REVIEW_CADENCES.map((c) => ({ value: c.value, label: c.label }))
	];

	let name = $state('');
	let kind = $state('bank');
	let cadence = $state('');
	let notes = $state('');
	let loaded = $state('');
	let saving = $state(false);
	let problem = $state('');

	$effect(() => {
		if (!a || loaded === id) return;
		name = a.name ?? '';
		kind = a.moneyKind || 'bank';
		cadence = a.reviewCadence || '';
		notes = a.notes ?? '';
		loaded = id;
	});

	const live = status.source === 'live';

	async function save(/** @type {SubmitEvent} */ e) {
		e.preventDefault();
		problem = '';
		if (!a) return;
		if (!name.trim()) return void (problem = 'Give the account a name.');
		if (!live) return void (problem = 'Sign in to save changes.');
		saving = true;
		const ok = await saveAsset(id, {
			name: name.trim(),
			category: a.category,
			blurb: a.blurb ?? '',
			parent: a.parent || '',
			valueMode: a.valueMode,
			moneyKind: kind || '',
			reviewCadence: cadence || '',
			notes: notes.trim(),
			liquidity: a.liquidity,
			tangibility: a.tangibility
		});
		saving = false;
		if (ok) goto(back);
	}
</script>

<svelte:head><title>Edit account · Chief</title></svelte:head>

<Screen {back} backLabel={crumbLabel(back, 'Back to the account')} nav={false}>
	{#if !a || !isMoneyAsset(a)}
		<Alert title="No such account" meta="This is not a money account, or it is no longer on file." />
		<Btn t="warm" href="/records/money" label="Back to Money" />
	{:else}
		<Banner t="warm" title="Edit {a.name}" meta="The balance is updated on the account page, as a dated entry." />
		<form onsubmit={save}>
			<Field label="Name" hint="A name you will recognize, including a few digits of the account if you like." bind:value={name} required />
			<Select label="Kind" options={kinds} bind:value={kind} />
			<Select label="Review cadence" options={cadences} bind:value={cadence} />
			<Field label="Notes" hint="Optional. Anything you want to remember about this account." bind:value={notes} />
			{#if problem}<Alert title="Check the account" meta={problem} />{/if}
			{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
			<Btn t="warm" type="submit" label={saving ? 'Saving…' : 'Save'} disabled={saving || !name.trim()} />
		</form>
		{#if !live}<Note>Not signed in: nothing is stored.</Note>{/if}
	{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
