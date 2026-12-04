<script>
	/**
	 * Assets — the list inside a category.
	 *
	 * "all" is every category at once. Search runs over what a person
	 * would actually type: the name, who holds it, a sphere, a kind of
	 * claim. Narrowing to assets that need attention, or that have no
	 * value, arrives from a quiet link — not a filter that barely
	 * changes the list.
	 *
	 * A row that needs attention says why in place of its usual line, so
	 * the reason is read before the row is opened. Nothing is hidden or
	 * moved for being flagged.
	 *
	 * An asset with no value shows "Needs value" where its amount would
	 * be (decision 7). ?show=unvalued narrows the list to those, which is
	 * where every "N without a value" in a total leads.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { AddButton, PageHead, Field, Row, Banner, Btn, Note, Blank } from '$lib/kit';
	import { page } from '$app/stores';
	import {
		activeAssets,
		assetEquity,
		attention,
		bookEquity,
		categoryName,
		equityLine,
		ownerLine,
		sumValue,
		valueText
	} from '$lib/assets.js';
	import { assetSpheres } from '$lib/assets.js';
	import { isMoneyCategory } from '$lib/money.js';
	import { ASSET_CATEGORIES, currentBook as bookNow } from '$lib/assets.js';
	import { renameCategory } from '$lib/live.js';
	import { status } from '$lib/state.svelte.js';
	import Alert from '$lib/kit/Alert.svelte';

	const cat = $derived($page.params.category ?? 'all');
	const all = $derived(cat === 'all');
	const inCat = $derived(
		activeAssets().filter((a) => all || a.category === cat || (isMoneyCategory(cat) && isMoneyCategory(a.category)))
	);
	const moneyCat = $derived(isMoneyCategory(cat));
	// Only a category you made can be renamed (plan 7f); built-in ones keep their names.
	const ownCat = $derived(!all && !moneyCat && !ASSET_CATEGORIES.some((c) => c.id === cat) && bookNow().categories.some((c) => c.id === cat));
	let renaming = $state(false);
	let newName = $state('');
	let savingName = $state(false);
	async function rename() {
		if (!newName.trim() || savingName) return;
		savingName = true;
		if (await renameCategory(cat, newName)) renaming = false;
		savingName = false;
	}

	let q = $state('');
	/** Arriving from a total's "without a value" or "need attention" narrows the list. */
	const unvaluedOnly = $derived($page.url.searchParams.get('show') === 'unvalued');
	const attentionOnly = $derived($page.url.searchParams.get('show') === 'attention');
	const sum = $derived(sumValue(inCat));
	const fig = $derived(bookEquity(new Date(), undefined, inCat.map((a) => a.id)));
	const attnCount = $derived(inCat.filter((a) => attention(a.id).length).length);

	const list = $derived(
		inCat.filter((a) => {
			if (unvaluedOnly && a.value !== null) return false;
			if (attentionOnly && !attention(a.id).length) return false;
			const needle = q.trim().toLowerCase();
			if (!needle) return true;
			const hay = [a.name, ownerLine(a.id), ...assetSpheres(a.id), ...a.claims.map((c) => c.kind)]
				.join(' ')
				.toLowerCase();
			return hay.includes(needle);
		})
	);

	/** @param {(typeof inCat)[number]} a */
	const meta = (a) => {
		const why = attention(a.id);
		if (why.length) return why.join(' · ');
		return a.value === null ? ownerLine(a.id) : `${ownerLine(a.id)} · ${equityLine(assetEquity(a.id))}`;
	};
</script>

<svelte:head><title>{all ? 'All assets' : categoryName(cat)} · Chief</title></svelte:head>

<Screen back="/records/assets" backLabel="Back to Assets" search nav={false}>
	<PageHead
		eyebrow="{inCat.length} {inCat.length === 1 ? 'asset' : 'assets'}"
		title={all ? 'All assets' : categoryName(cat)}
		meta={equityLine(fig)}
	/>
	<div class="add-row"><AddButton href="/records/assets/new{all ? '' : `?category=${cat}`}" label="Add asset" /></div>

	{#if moneyCat && !unvaluedOnly && !attentionOnly}
		<Banner
			t="warm"
			href="/records/money"
			title="Money has its own section"
			meta="Bank accounts, savings and wallets are listed under Records → Money, with balances and the payments tied to them."
		/>
	{/if}
	{#if unvaluedOnly}
		<Banner
			t="warm"
			title="Without a value"
			meta="Left out of every total until they have one. Open one to value it."
		/>
		<Btn primary={false} href={$page.url.pathname} label="Show all" />
	{:else if attentionOnly}
		<Banner
			t="warm"
			title="Needs attention"
			meta="Each row says what is missing or stale. Nothing is marked unverified automatically — Chief says what is stale and lets you decide."
		/>
		<Btn primary={false} href={$page.url.pathname} label="Show all" />
	{/if}

	<Field label="Search assets" placeholder="Name, organization, sphere, claim" bind:value={q} />

	{#each list as a (a.id)}
		<Row
			t="warm"
			href="/records/assets/{a.id}"
			title={a.name}
			meta={meta(a)}
			flag={a.value === null ? 'Needs value' : ''}
			trailing={attention(a.id).length ? '⚠' : '›'}
		/>
	{:else}
		<Blank>
			{#if !inCat.length}Nothing in this category yet.{:else}Nothing here matches.{/if}
		</Blank>
	{/each}

	{#if !unvaluedOnly && !attentionOnly && attnCount}
		<Note>
			<a href="{$page.url.pathname}?show=attention">{attnCount} need attention</a> — each row says why.
		</Note>
	{/if}
	{#if !unvaluedOnly && !attentionOnly && sum.unvalued}
		<Note>
			<a href="{$page.url.pathname}?show=unvalued">{sum.unvalued} without a value</a> — not counted in the total above.
		</Note>
	{/if}
	{#if ownCat && status.source === 'live'}
		{#if renaming}
			<form
				class="rename"
				onsubmit={(e) => {
					e.preventDefault();
					rename();
				}}
			>
				<Field label="Category name" bind:value={newName} />
				<Btn t="warm" type="submit" label={savingName ? 'Saving…' : 'Save name'} disabled={!newName.trim() || savingName} />
				<Btn primary={false} label="Cancel" onclick={() => (renaming = false)} />
			</form>
			{#if status.error}<Alert title="Could not rename" meta={status.error} />{/if}
		{:else}
			<Btn
				primary={false}
				label="Rename this category"
				onclick={() => {
					newName = categoryName(cat);
					renaming = true;
				}}
			/>
		{/if}
	{:else if !all && !moneyCat && status.source === 'live'}
		<Note>This is one of Chief's own categories, so its name stays. You can rename the categories you make.</Note>
	{/if}
	{#if !all && moneyCat}
		<Note>Money is a fixed category. It cannot be deleted or renamed.</Note>
	{:else if !all}
		<Btn primary={false} href="/records/assets/in/{cat}/delete" label="Delete this category" />
	{/if}
</Screen>

<style>
	.add-row {
		display: flex;
		justify-content: flex-end;
	}
	.rename {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
</style>
