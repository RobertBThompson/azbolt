<script>
	/**
	 * Money — liabilities.
	 *
	 * What is owed, what it costs a month, and what is due next. Each
	 * liability is debt against a particular asset, owed to a particular
	 * organization, and its row names both — a loan that is not tied to
	 * either is flagged, because that is the half of the record that makes
	 * it mean something.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { Stats, Row, Btn, SectionHead, SourceNote, Blank, Note } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { MONEY_LENSES } from '$lib/asset/money-lenses.js';
	import {
		assetOf,
		dayLabel,
		inSentence,
		liabilities,
		liabilityGaps,
		money,
		owedMonthly,
		owedTotal,
		short,
		upcomingPayment
	} from '$lib/assets.js';

	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	const list = liabilities();
	const due = upcomingPayment();

	/** @param {(typeof list)[number]} l */
	const line = (l) =>
		[
			`${money(l.balance)} left`,
			l.asset ? `on ${assetOf(l.asset)?.name ?? l.asset}` : 'not tied to an asset',
			l.lender ? ORGS[l.lender]?.name : 'lender not linked'
		].join(' · ');
</script>

<svelte:head><title>Liabilities · Chief</title></svelte:head>

<Screen backLabel="Back to Money" back="/records/money" nav={false}>
	<Stats
		items={[
			[short(owedTotal()), 'Balance'],
			[money(owedMonthly()), 'Monthly'],
			[String(list.length), 'Active']
		]}
	/>
	<Btn t="warm" href="/records/money/liabilities/new" label="Add liability" />
	<LensSwitch label="Money view" items={MONEY_LENSES} at="/records/money/liabilities" />

	<SectionHead label="Owed" t="warm" size="large" count={list.length} />
	{#each list as l (l.id)}
		<Row
			t="warm"
			href="/records/money/liabilities/{l.id}"
			title={l.name}
			meta={line(l)}
			trailing={liabilityGaps(l).length ? '⚠' : '›'}
		/>
	{:else}
		<Blank>Nothing is owed.</Blank>
	{/each}

	{#if due}
		<Note>
			Next payment:
			<a href="/records/money/liabilities/{due.l.id}">{due.l.name} · {money(due.l.payment)} due {inSentence(dayLabel(due.due))}</a>
		</Note>
	{/if}
	<SourceNote source={status.source} />
</Screen>
