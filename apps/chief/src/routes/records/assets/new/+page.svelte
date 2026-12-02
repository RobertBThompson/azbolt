<script>
	/**
	 * Assets — add.
	 *
	 * UX Level 1 (Robert, "UX Levels", 2 Dec): "Name the asset ('the
	 * truck,' 'the house,' 'furniture'). No owner, loan, endeavor, or
	 * liability is asked for." So the name is the whole form. It is held
	 * by your own organization, wholly, so it is in your figures and your
	 * spheres from the start ("If there are floating assets then they need
	 * to go to the Chief"); who holds it, its category and its value are
	 * changed on its own page. It starts as Now.
	 *
	 * Arriving from a category, Money among them, it is put in that
	 * category without asking. An asset with no value is kept, flagged as
	 * needing one and left out of every total until it has it.
	 *
	 * Signed out, this walks through the sample flow and keeps nothing,
	 * and says so.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Prog, Field, Btn, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { ASSET_CATEGORIES, ORGS, SHARE_UNITS, isMoneyCategory, ownBook } from '$lib/assets.js';
	import { reopenBook } from '$lib/book.svelte.js';
	import { createAsset, createOwnership, selfOrganization } from '$lib/pb.js';
	import { today } from '$lib/today.js';

	const own = ownBook();

	let name = $state('');
	const asked = $page.url.searchParams.get('category') ?? '';
	const category = ASSET_CATEGORIES.some((c) => c.id === asked) ? asked : '';
	/* Your own organization holds it until it is moved (UX levels, Level
	   2: "If an asset is added without an organization, it goes to the
	   Chief organization"). */
	const mine = Object.entries(ORGS).find(([, o]) => o.self)?.[0] ?? '';
	let busy = $state(false);
	let fault = $state('');

	const back = asked && category ? `/records/assets/in/${category}` : '/records';

	/* A money account: a bank account, cash, a wallet. Its value is its
	   balance. */
	const isMoney = $derived(isMoneyCategory(category));

	const ready = $derived(name.trim() !== '');

	/** @param {SubmitEvent} e */
	async function create(e) {
		e.preventDefault();
		if (!ready || busy) return;
		if (!own) return goto('/records/assets/new/attributes');
		busy = true;
		fault = '';
		try {
			const id = await createAsset({ name, category, money: isMoney, state: 'Now' });
			/* Wholly yours, so it counts in your figures from the start.
			   Shares are changed under Ownership. */
			const holder = mine || (await selfOrganization())?.id;
			if (holder) {
				await createOwnership(
					{ cls: 'organization', id: holder },
					{ cls: 'asset', id },
					'Owner',
					SHARE_UNITS,
					today()
				);
			}
			await reopenBook();
			/* Back to your assets, on Now, with it ringed. The rest of its
			   record is filled in from its own page. */
			await goto(`/records?added=${id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>{isMoney ? 'Add account' : 'Add asset'} · Chief</title></svelte:head>

<Screen {back}>
	{#if !own}
		<Prog t="warm" title="The record" value={0.5} meta="Step 1 of 2 · only the name is required" />
	{/if}
	<form onsubmit={create}>
		<Field
			label={isMoney ? 'Account name' : 'Asset name'}
			placeholder={isMoney ? 'For example: Capital One 5246' : 'Required'}
			bind:value={name}
			required
		/>
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		<Btn
			t="warm"
			type="submit"
			label={own
				? busy
					? 'Saving…'
					: isMoney
						? 'Save account'
						: 'Save asset'
				: 'Create asset draft'}
			disabled={!ready || busy}
		/>
	</form>
	<Note>
		{#if own && isMoney}
			Name it the way you would say it: the bank and the last four digits, or the wallet. Never the
			full account number. Its balance is set on its own page, as often as suits you; the readings
			make the trend.
		{:else if own}
			A name is enough. It is held by you; its category, its value and who holds it are on its own
			page, whenever you want them. Without a value it is left out of totals.
		{:else}
			This is the sample flow: nothing typed here is kept. Sign in to add your own.
		{/if}
	</Note>
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
