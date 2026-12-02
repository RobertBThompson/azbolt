<script>
	/**
	 * Value · Owed · Equity: one read-only widget.
	 *
	 * "Value, Owed and Equity are dashboard stuff. They are reporting… a
	 * 'READ', but a read only" (Robert, UX levels, 2 Dec). Nothing here is
	 * entered. The Chief creates valuations, loans and ownership on the
	 * Asset tab; this only adds them up.
	 *
	 * It follows the sphere being looked through, the way every list does:
	 * an asset counts through the organizations that hold it, and a loan
	 * through the asset it is against, or else its borrower. An asset whose
	 * value is not known is left out of the total, never counted as zero,
	 * and the widget says how many were left out.
	 *
	 * The Dash is its home. The Asset tab shows the same widget, smaller
	 * and lower down, so the two can never disagree.
	 *
	 * Count once (stakes and sight, step 6): an asset held by an
	 * organization in view counts in full; an organization reached one
	 * step out through a share counts by that share, everything it holds
	 * included, and the widget says how much of Value that is. Kid2 counts
	 * a sixth of Household Group; Family all of Household Goodwill. Its
	 * debts come off by the same share: owners take the losses too.
	 *
	 * Value that can never be cashed (goodwill: worth something, never
	 * sold or spent) counts like any other, and the widget says how much
	 * of Value it is (stakes and sight, step 4).
	 *
	 * The book is read when the widget first shows, so Home is not kept
	 * waiting for it.
	 *
	 * @type {{ href?: string|null, small?: boolean }}
	 */
	let { href = null, small = false } = $props();
	import { onMount } from 'svelte';
	import { ASSETS, LIABILITIES, ORGS, effectiveValue, money } from '$lib/assets.js';
	import { book, openBook } from '$lib/book.svelte.js';
	import { inFocus, sphereOf, totalInFocus } from '$lib/spheres.svelte.js';
	import { reachedWorth } from '$lib/inSight.js';
	import { shell } from '$lib/state.svelte.js';

	let opened = $state(false);
	onMount(() => {
		openBook()
			.catch(() => {})
			.finally(() => (opened = true));
	});

	const figures = $derived.by(() => {
		if (!opened) return null;
		void book.source;
		/** @type {(import('$lib/assets.js').Asset & { id: string })[]} */
		const held = Object.entries(ASSETS)
			.filter(([, a]) => !a.letGo)
			.map(([id, a]) => ({ ...a, id }));
		/* A part is counted through the whole it belongs to. */
		const tops = held.filter((a) => !(a.parent && ASSETS[a.parent] && !ASSETS[a.parent].letGo));
		/** @param {{ spheres?: string[] }} a */
		const spheresOfAsset = (a) => a.spheres ?? [];
		/* What is in the focus counts; related spheres are not added in. */
		/* One step out, by share, all the reached organization holds. */
		const out = reachedWorth();
		const value =
			totalInFocus(tops, spheresOfAsset, (a) => effectiveValue(a) ?? 0).focused + out.value;
		const never =
			totalInFocus(
				tops.filter((a) => a.liquidity === 'Never cashed'),
				spheresOfAsset,
				(a) => effectiveValue(a) ?? 0
			).focused + out.never;
		const unvalued = inFocus(tops, spheresOfAsset).filter(
			(x) => !x.quiet && effectiveValue(x.item) === null
		).length;
		const loans = Object.values(LIABILITIES);
		const owed =
			totalInFocus(
				loans,
				(l) =>
					l.asset && ASSETS[l.asset]
						? (ASSETS[l.asset].spheres ?? [])
						: (ORGS[l.borrower]?.spheres ?? []),
				(l) => l.balance
			).focused + out.owed;
		return {
			value,
			owed,
			equity: value - owed,
			byShare: out.value,
			never,
			unvalued,
			any: tops.length + loans.length > 0
		};
	});

	const where = $derived(shell.sphere === 'all' ? 'All spheres' : sphereOf(shell.sphere).label);
</script>

<svelte:element
	this={href ? 'a' : 'section'}
	class="worth"
	class:small
	class:link={!!href}
	{href}
	aria-label="Value, owed and equity, {where}"
>
	<header>
		<span class="eyebrow">Value · Owed · Equity</span>
		<span class="where">{where}</span>
	</header>
	{#if figures}
		<div class="figs">
			<div class="fig" aria-label="Value: {money(figures.value)}">
				<span class="a" aria-hidden="true">{money(figures.value)}</span>
				<span class="b" aria-hidden="true">Value</span>
			</div>
			<div class="fig" aria-label="Owed: {money(figures.owed)}">
				<span class="a" aria-hidden="true">{money(figures.owed)}</span>
				<span class="b" aria-hidden="true">Owed</span>
			</div>
			<div class="fig eq" aria-label="Equity: {money(figures.equity)}">
				<span class="a" aria-hidden="true">{money(figures.equity)}</span>
				<span class="b" aria-hidden="true">Equity</span>
			</div>
		</div>
		<p class="meta">
			{#if !figures.any}
				Nothing to add up yet. Name an asset on the Asset tab and give it a value.
			{:else}
				Read only: added up from your assets and loans.{figures.byShare
					? ` ${money(figures.byShare)} of Value is a share held one step out.`
					: ''}{figures.never
					? ` ${money(figures.never)} of Value can never be cashed.`
					: ''}{figures.unvalued
					? ` ${figures.unvalued} ${figures.unvalued === 1 ? 'asset has' : 'assets have'} no value yet and ${figures.unvalued === 1 ? 'is' : 'are'} left out.`
					: ''}
			{/if}
		</p>
	{:else}
		<p class="meta">Adding up…</p>
	{/if}
	{#if href}<span class="more">See worth<span aria-hidden="true"> ›</span></span>{/if}
</svelte:element>

<style>
	.worth {
		display: flex;
		flex-direction: column;
		gap: 9px;
		padding: 14px 14px 12px;
		border: 1px solid rgba(255, 255, 255, 0.22);
		border-radius: var(--r-md);
		background: var(--gloss), var(--grad-night);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.25),
			0 12px 26px -12px rgba(16, 14, 40, 0.65);
		color: #ffffff;
		text-decoration: none;
	}
	.worth.link:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
	header {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 8px;
	}
	.eyebrow {
		color: rgba(255, 255, 255, 0.92);
	}
	.where {
		font-size: 13.5px;
		font-weight: 600;
		color: rgba(255, 255, 255, 0.85);
	}
	.figs {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
	}
	.fig {
		min-width: 0;
	}
	.a {
		display: block;
		font-family: var(--font-display);
		font-size: 20px;
		font-weight: 700;
		line-height: 1.15;
		font-variant-numeric: tabular-nums lining-nums;
		overflow-wrap: anywhere;
	}
	.eq .a {
		color: var(--pop);
	}
	.b {
		display: block;
		margin-top: 2px;
		font-size: var(--fs-xs);
		color: rgba(255, 255, 255, 0.9);
	}
	.meta {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.35;
		color: rgba(255, 255, 255, 0.86);
	}
	.more {
		align-self: flex-end;
		font-family: var(--font-display);
		font-size: 14.5px;
		font-weight: 600;
		color: #ffffff;
	}
	.small {
		padding: 11px 12px 10px;
	}
	.small .a {
		font-size: 16.5px;
	}
</style>
