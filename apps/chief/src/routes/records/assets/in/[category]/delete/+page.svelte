<script>
	/**
	 * Assets — delete a category.
	 *
	 * Money cannot be deleted. If assets still use the category, they have
	 * to be moved first. A built-in category is retired so it does not
	 * come back on reload; a category the Chief added is removed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, ConfirmDelete, Note, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { activeAssets, categoryName, currentBook } from '$lib/assets.js';
	import { isMoneyCategory } from '$lib/money.js';
	import { status } from '$lib/state.svelte.js';
	import { deleteAssetCategory } from '$lib/live.js';

	const slug = $derived($page.params.category ?? '');
	const money = $derived(isMoneyCategory(slug));
	const book = $derived(currentBook());
	const inIt = $derived(activeAssets(book).filter((a) => a.category === slug || (money && isMoneyCategory(a.category))));
	const others = $derived(
		book.categories.filter((c) => c.id !== slug && !isMoneyCategory(c.id) && !(money && isMoneyCategory(c.id)))
	);
	const destOpts = $derived(others.map((c) => ({ value: c.id, label: c.name })));

	let moveTo = $state('');
	let busy = $state(false);
	let problem = $state('');

	async function confirm() {
		problem = '';
		if (money) return;
		if (inIt.length && !moveTo) {
			problem = 'Choose the category to move them to first.';
			return;
		}
		if (inIt.length && moveTo === slug) {
			problem = 'Pick a different category to move them to.';
			return;
		}
		busy = true;
		const result = await deleteAssetCategory(slug, inIt.length ? moveTo : '');
		busy = false;
		if (result?.ok) goto('/records/assets');
		else problem = result?.reason || status.error || 'Could not delete this category.';
	}
</script>

<svelte:head><title>Delete {categoryName(slug)} · Chief</title></svelte:head>

<Screen back="/records/assets/in/{slug}" nav={false}>
	{#if money}
		<Banner t="warm" title="Money cannot be deleted" meta="Money is a fixed category in the system. It cannot be deleted or renamed." />
		<Note>Bank accounts, savings and wallets stay under Records → Money.</Note>
		<Btn t="warm" href="/records/money" label="Open Money" />
		<Btn primary={false} href="/records/assets" label="Back to Assets" />
	{:else}
		<Banner
			t="alert"
			title="Delete {categoryName(slug)}?"
			meta={inIt.length
				? `${inIt.length} ${inIt.length === 1 ? 'asset is' : 'assets are'} in this category.`
				: 'Nothing is in this category.'}
		/>
		{#if inIt.length}
			<Note>
				Move {inIt.length === 1 ? 'it' : 'them'} to another category, then this category will be deleted. The
				assets themselves are not deleted.
			</Note>
			<Select label="Move {inIt.length} {inIt.length === 1 ? 'asset' : 'assets'} to" options={destOpts} bind:value={moveTo} placeholder="Choose a category" required />
			{#if destOpts.length && !moveTo}
				<Note>Choose where they go. Delete stays off until you do.</Note>
			{/if}
			{#if !destOpts.length}
				<Alert title="No other category" meta="Add another category first, then move these assets into it." />
			{/if}
		{/if}
		{#if problem}<Alert title="Could not delete" meta={problem} />{/if}
		{#if status.source !== 'live'}
			<Note>Sign in to delete a category. The built-in list is otherwise only on this device.</Note>
		{/if}
		<ConfirmDelete
			label="Delete this category"
			title="Delete {categoryName(slug)}?"
			meta={inIt.length
				? `The ${inIt.length} ${inIt.length === 1 ? 'asset moves' : 'assets move'} to ${categoryName(moveTo) || 'the category you pick'}, then this category is removed.`
				: 'This cannot be undone. Money is never removed this way.'}
			busy={busy}
			disabled={inIt.length > 0 && !moveTo}
			error={status.error}
			onconfirm={confirm}
		/>
		<Btn primary={false} href="/records/assets/in/{slug}" label="Cancel" />
	{/if}
</Screen>
