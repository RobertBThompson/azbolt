<script>
	/**
	 * Assets — a new category.
	 * The list of categories is the Chief's to edit, except Money, which
	 * is a fixed category and cannot be created, deleted or renamed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Field, Btn, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { currentBook, slug } from '$lib/assets.js';
	import { isMoneyCategory } from '$lib/money.js';
	import { status } from '$lib/state.svelte.js';
	import { addAssetCategory } from '$lib/live.js';

	let name = $state('');
	let saving = $state(false);
	let problem = $state('');
	const book = $derived(currentBook());
	const clash = $derived(
		isMoneyCategory(slug(name)) || book.categories.some((c) => c.id === slug(name) || c.name.toLowerCase() === name.trim().toLowerCase())
	);
	const live = $derived(status.source === 'live');

	/** @param {SubmitEvent} e */
	async function save(e) {
		e.preventDefault();
		problem = '';
		if (!name.trim() || clash) return;
		if (!live) {
			problem = 'Sign in to save a category so it is still here next time.';
			return;
		}
		saving = true;
		const id = await addAssetCategory(name.trim());
		saving = false;
		if (id) goto(`/records/assets/in/${id}`);
		else problem = status.error || 'Could not save this category.';
	}
</script>

<svelte:head><title>New category · Chief</title></svelte:head>

<Screen back="/records/assets" nav={false}>
	<Banner
		t="warm"
		title="Your own grouping"
		meta="Most categories are a list you edit. Money is a fixed category and cannot be deleted or renamed."
	/>
	<form onsubmit={save}>
		<Field label="Category name" placeholder="For example: Livestock" bind:value={name} required disabled={saving} />
		<Btn t="warm" type="submit" label={saving ? 'Saving…' : 'Save category'} disabled={!name.trim() || clash || saving} />
	</form>
	{#if clash}
		<Note>{isMoneyCategory(slug(name)) ? 'Money is a fixed category and cannot be added again.' : 'There is already a category with that name.'}</Note>
	{/if}
	{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	{#if !live}<Note>Sign in to save a category on this account.</Note>{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
