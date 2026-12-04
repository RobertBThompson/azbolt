<script>
	/**
	 * Money — one liability.
	 * Who it is owed to and what it is secured on come first, as links to
	 * those records, because a debt is a relationship between an asset
	 * and an organization before it is a row of terms.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Stats, Row, Facts, SectionHead, Alert, Btn, ConfirmDelete } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo, withNext } from '$lib/nav.js';
	import { goto } from '$app/navigation';
	import { assetOf, dayLabel, liabilityGaps, money, nextDue, short } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { removeLiability } from '$lib/live.js';

	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();

	// The layout load has already refused an id that is not in the book.
	const id = $derived($page.params.id ?? '');
	const l = $derived(data.liability);
	const gaps = $derived(liabilityGaps(l));
	// Null once the term has run out; there is no next payment to invent.
	const due = $derived(nextDue(l));
	const back = $derived(returnTo($page.url, '/records/money/liabilities'));
	const editHref = $derived(withNext(`/records/money/liabilities/${id}/edit`, `${$page.url.pathname}${$page.url.search}`));
	let deleting = $state(false);
	async function remove() {
		if (deleting) return;
		deleting = true;
		const ok = await removeLiability(id);
		deleting = false;
		if (ok) goto(back);
	}

	const terms = $derived([
		{ label: 'Loan type', value: l.type },
		{ label: 'Started', value: l.started },
		{ label: 'Start amount', value: money(l.startAmount) },
		{ label: 'Interest rate', value: l.rate ? `${l.rate}%` : 'None' },
		{ label: 'Payment', value: `${money(l.payment)} ${l.frequency.toLowerCase()}` },
		{ label: 'Term', value: `${l.months} months` },
		// The balance is worked out from these terms, taking each payment as made when due.
		{
			label: 'Payments made',
			value: `${l.paid} of ${Math.ceil(l.months / (l.frequency === 'Quarterly' ? 3 : 1))}`
		}
	]);
</script>

<svelte:head><title>{l.name} · Chief</title></svelte:head>

<Screen {back} backLabel={crumbLabel(back, 'Back to Liabilities')} nav={false}>
	<PageHead plain
		eyebrow={l.type}
		title={l.name}
		meta="{ORGS[l.borrower]?.name ?? l.borrower} owes this"
	/>
	{#if gaps.length}
		<Alert title="Not fully tied in" meta={gaps.join(' · ')} />
	{/if}
	<Stats
		items={[
			[short(l.balance), 'Balance'],
			[money(l.payment), l.frequency],
			[due ? dayLabel(due) : 'Term over', 'Next due']
		]}
	/>

	{#if l.lender}
		<Row
			t="warm"
			href="/organizations/{l.lender}"
			title="Lender"
			meta={ORGS[l.lender]?.name ?? l.lender}
			trailing="↗"
		/>
	{:else}
		<Row
			t="alert"
			href={editHref}
			title="Lender"
			meta="Not linked to an organization"
			trailing="⚠"
		/>
	{/if}
	{#if l.asset}
		<Row
			t="warm"
			href="/records/assets/{l.asset}"
			title="Secured against"
			meta={assetOf(l.asset)?.name ?? l.asset}
			trailing="↗"
		/>
	{:else}
		<Row
			t="alert"
			href={editHref}
			title="Secured against"
			meta="Not tied to an asset"
			trailing="⚠"
		/>
	{/if}

	<SectionHead label="Terms" t="warm" size="large" />
	<Facts items={terms} />

	{#if status.source === 'live'}
		<ConfirmDelete
			label="Delete liability"
			title="Delete {l.name}?"
			meta="If cash entries still point at it, Chief will say so."
			busy={deleting}
			error={status.error}
			onconfirm={remove}
		/>
	{/if}
	<Btn t="warm" href={withNext(`/records/money/amount?dir=out&liability=${id}`, `${$page.url.pathname}${$page.url.search}`)} label="Add a payment on this" />
	<Btn primary={false} href={editHref} label="Edit liability" />
</Screen>
