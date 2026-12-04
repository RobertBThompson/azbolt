<script>
	/**
	 * Assets — first the total and a way in to every asset, then
	 * categories as a secondary group. Add asset sits at the top.
	 * Attention and missing values are quiet notes, not a second
	 * primary button (chief-ux-rules.md).
	 *
	 * The list of categories is the Chief's own: it can be added to
	 * and renamed, it is not a fixed set. Ones that hold something
	 * lead; the empty ones stay out of the way until asked for.
	 *
	 * Under a focus the focused sphere's own total leads, with the close
	 * spheres' totals beside it, never blended in (decision 10). Each asset
	 * counts what its owner holds (decision 6), so nothing counts twice,
	 * and is in its owners' spheres (decision 16).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { AddButton, Hero, Banner, Row, Btn, Note, SectionHead, PageHead, SourceNote, Stats, lossTone } from '$lib/kit';
	import { page } from '$app/stores';
	import { shell, status } from '$lib/state.svelte.js';
	import { focusTotals } from '$lib/focus.js';
	import { sphereOf } from '$lib/spheres.js';
	import {
		activeAssets,
		assetRow,
		currentBook,
		money,
		short,
		bookEquity,
		equityLine,
		categorySummary,
		needingAttention,
		valueText
	} from '$lib/assets.js';
	import { isMoneyCategory } from '$lib/money.js';
	import { assetView, countedShare } from '$lib/reach.js';

	const view = $derived($page.url.searchParams.get('state') ?? 'default');
	/** Money is a fixed system category (decision 32): always shown, never split into the older cash/savings slugs. */
	const { used, empty } = (() => {
		const sum = categorySummary();
		const take = (/** @type {typeof sum.used} */ list) => list.filter((c) => isMoneyCategory(c.id));
		const rest = (/** @type {typeof sum.used} */ list) => list.filter((c) => !isMoneyCategory(c.id));
		const value = { total: 0, valued: 0, unvalued: 0 };
		let count = 0;
		let attention = 0;
		for (const c of [...take(sum.used), ...take(sum.empty)]) {
			count += c.count;
			attention += c.attention ?? 0;
			value.total += c.value.total;
			value.valued += c.value.valued;
			value.unvalued += c.value.unvalued;
		}
		return { used: [{ id: 'money', name: 'Money', count, value, attention }, ...rest(sum.used)], empty: rest(sum.empty) };
	})();
	const count = activeAssets().length;
	const totals = $derived(bookEquity());
	const unvalued = $derived(totals.unvalued);
	const attn = needingAttention().length;
	let showEmpty = $state(false);

	const focus = $derived(
		shell.sphere === 'all'
			? null
			: focusTotals(
					activeAssets(),
					(a) => assetView(a.id, currentBook()),
					(a) => assetRow(a.id).counted.total * countedShare(a.id, shell.sphere, currentBook()),
					shell.sphere,
					shell.overlaps
				)
	);
	const focusLine = $derived(
		focus
			? [money(focus.focused), ...focus.beside.map((b) => `${money(b.total)} at ${b.level}%`)].join(' · ')
			: ''
	);

	/** @param {{ id: string, count: number, value: import('$lib/assets.js').ValueSum, attention: number }} c */
	const line = (c) => {
		const ids = activeAssets()
			.filter((a) => (c.id === 'money' ? isMoneyCategory(a.category) : a.category === c.id))
			.map((a) => a.id);
		const fig = bookEquity(new Date(), undefined, ids);
		return (
			`${c.count} ${c.count === 1 ? 'asset' : 'assets'} · ${equityLine(fig)}` +
			(c.attention ? ` · ${c.attention} need attention` : '')
		);
	};
</script>

<svelte:head><title>Assets · Chief</title></svelte:head>

<Screen back="/records" backLabel="Back to Records" search nav={false}>
	{#if view === 'empty'}
		<!-- "Asset" is defined by example rather than by taxonomy. Nobody's
		     first thought is "intangible, non-inventory". -->
		<Hero
			t="warm"
			title="Nothing here yet"
			meta="An asset is anything you would want proof of later — a painting, a laptop, a domain, a contract."
		/>
		<Btn t="warm" href="/records/assets/new" label="Add the first one" />
		<Btn primary={false} label="Import from a spreadsheet" />
	{:else}
		<PageHead title="Assets" meta="{count} {count === 1 ? 'asset' : 'assets'}" />
		<div class="add-row"><AddButton href="/records/assets/new" label="Add asset" /></div>
		<Stats
			items={[
				// Short figures so a seven-figure sum fits its tile; the full amounts
				// are read out to assistive tech.
				[
					totals.value.valued || !totals.value.unvalued ? short(totals.value.total) : '—',
					totals.value.unvalued ? `Asset value · ${totals.value.unvalued} without a value` : 'Total asset value (before debts)',
					'',
					valueText(totals.value)
				],
				[short(totals.owed), 'Owed against them', '', money(totals.owed)],
				[short(totals.equity), 'Equity (after debts)', lossTone(totals.equity), money(totals.equity)]
			]}
		/>
		{#if focus}
			<p class="quiet">In {sphereOf(shell.sphere).name} · {focusLine} before debts</p>
		{/if}
		<Banner
			t="warm"
			href="/records/assets/in/all"
			title="All assets"
			meta="Open the full list · {count} {count === 1 ? 'asset' : 'assets'} · {equityLine(totals)}"
		/>

		<SectionHead label="Categories" t="warm" size="large" count={used.length} />
		{#each used as c (c.id)}
			<Row t="warm" href={c.id === 'money' ? '/records/money' : `/records/assets/in/${c.id}`} title={c.name} meta={line(c)} trailing="›" />
		{/each}

		{#if showEmpty}
			<SectionHead label="Empty categories" count={empty.length} />
			{#each empty as c (c.id)}
				<Row
					href="/records/assets/in/{c.id}"
					title={c.name}
					meta="Nothing in it yet"
					trailing="›"
				/>
			{/each}
		{:else if empty.length}
			<Btn
				primary={false}
				label="Show {empty.length} empty categories"
				onclick={() => (showEmpty = true)}
			/>
		{/if}

		<Btn primary={false} href="/records/assets/categories/new" label="New category" />
		{#if attn}
			<Note>
				<a href="/records/assets/in/all?show=attention">{attn} need attention</a> — each one says why.
			</Note>
		{/if}
		{#if unvalued}
			<Note>
				<a href="/records/assets/in/all?show=unvalued">{unvalued} without a value</a> — left out of every total until valued.
			</Note>
		{/if}
		<Note>Open a category to delete it. Money cannot be deleted or renamed.</Note>
		<SourceNote source={status.source} />
	{/if}
</Screen>

<style>
	.add-row {
		display: flex;
		justify-content: flex-end;
	}
	.quiet {
		margin: 0 2px 8px;
		font-size: 14.5px;
		line-height: 1.4;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
</style>
