<script>
	/**
	 * Money — a new account.
	 * A Money asset: a name, a kind, who holds it, an opening balance
	 * and how often the Chief means to review it (decision 32).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Field, Select, Btn, Alert, Note } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { status } from '$lib/state.svelte.js';
	import { addAsset } from '$lib/live.js';
	import { MONEY_CATEGORY, MONEY_KINDS, REVIEW_CADENCES } from '$lib/money.js';

	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	const owners = Object.entries(ORGS).map(([id, o]) => ({ value: id, label: o.name }));
	const kinds = MONEY_KINDS.map((k) => ({ value: k.value, label: k.label }));
	const cadences = [
		{ value: '', label: 'No set cadence' },
		...REVIEW_CADENCES.map((c) => ({ value: c.value, label: c.label }))
	];

	let name = $state('');
	let kind = $state('bank');
	let owner = $state(Object.hasOwn(ORGS, 'tn') ? 'tn' : book.chief || owners[0]?.value || '');
	let balance = $state('');
	let cadence = $state('weekly');
	let notes = $state('');
	let saving = $state(false);
	let problem = $state('');

	const live = status.source === 'live';

	async function save(/** @type {SubmitEvent} */ e) {
		e.preventDefault();
		problem = '';
		if (!name.trim()) return void (problem = 'Give the account a name.');
		if (!live) return void (problem = 'Sign in to save an account.');
		const raw = balance.trim();
		const value = raw === '' ? undefined : Number(raw.replace(/[$,]/g, ''));
		if (raw !== '' && !Number.isFinite(value)) return void (problem = 'Opening balance must be a number.');
		saving = true;
		const id = await addAsset({
			name: name.trim(),
			category: MONEY_CATEGORY,
			moneyKind: kind || '',
			reviewCadence: cadence || '',
			notes: notes.trim(),
			value: value,
			org: owner || undefined,
			liquidity: 'Liquid',
			tangibility: 'Intangible'
		});
		saving = false;
		if (id) goto(returnTo($page.url, `/records/money/accounts/${id}`));
	}
</script>

<svelte:head><title>New account · Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/records/money')} backLabel={crumbLabel(returnTo($page.url, '/records/money'), 'Back to Money')} nav={false}>
	<Banner
		t="warm"
		title="A money account"
		meta="The opening balance is a dated valuation. After that, update the balance when you review the account — don't record everyday spending here."
	/>
	<form onsubmit={save}>
		<Field label="Name" placeholder="For example: Capital One 5246" hint="A name you will recognize, including a few digits of the account if you like." bind:value={name} required />
		<Select label="Kind" options={kinds} bind:value={kind} />
		<Select label="Held by" options={owners} bind:value={owner} placeholder="Organization" />
		<Field label="Opening balance" type="money" placeholder="0" hint="What is in the account today, like 42300. Zero is fine." bind:value={balance} />
		<Select label="Review cadence" options={cadences} bind:value={cadence} />
		<Field label="Notes" bind:value={notes} />
		{#if problem}<Alert title="Check the account" meta={problem} />{/if}
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn t="warm" type="submit" label={saving ? 'Saving…' : 'Save account'} disabled={saving || !name.trim()} />
	</form>
	{#if !live}<Note>Not signed in: nothing is stored.</Note>{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
