<script>
	/**
	 * Money — payments.
	 *
	 * Tied payments grouped by kind, and income coming in. Older untied
	 * cash entries stay read-only at the bottom (decision 33).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { PageHead, Row, SectionHead, Btn, Note, ConfirmDelete, Alert, SourceNote } from '$lib/kit';
	import {
		currentBook,
		money,
		assetOf,
		liabilityOf,
		runway,
		shortSigned
	} from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { listCashEntries, removeCash } from '$lib/live.js';
	import { MONEY_LENSES } from '$lib/asset/money-lenses.js';
	import {
		accountIn,
		accountOut,
		isPaymentTied,
		monthlyAmount,
		paymentKindLabel,
		paymentKindOf
	} from '$lib/money.js';

	const book = $derived(currentBook());
	const live = $derived(status.source === 'live');

	/** @type {Record<string, any>[]} */
	let entries = $state([]);
	let deleting = $state('');
	let dropError = $state('');

	$effect(() => {
		status.version;
		if (live) listCashEntries().then((rows) => (entries = rows));
	});

	const scheduled = $derived((book.recurring ?? []).filter((r) => isPaymentTied(r)));
	const outgoing = $derived(scheduled.filter((r) => paymentKindOf(r) !== 'income'));
	const incoming = $derived(scheduled.filter((r) => paymentKindOf(r) === 'income'));
	const monthlyOut = $derived(outgoing.reduce((n, p) => n + monthlyAmount(p.amount, p.frequency ?? 'Monthly', p.every), 0));
	const monthlyIn = $derived(incoming.reduce((n, p) => n + monthlyAmount(p.amount, p.frequency ?? 'Monthly', p.every), 0));
	const left = $derived(runway());

	const tiedRows = $derived(entries.filter((r) => isPaymentTied(r)));
	const older = $derived(entries.filter((r) => !isPaymentTied(r)));

	/** @param {any} p */
	function tieLine(p) {
		const bits = [];
		const kind = paymentKindOf(p);
		if (kind) bits.push(paymentKindLabel(kind));
		const from = accountOut(p);
		const into = accountIn(p);
		if (kind === 'income' && into) bits.push(`into ${assetOf(into, book)?.name ?? 'account'}`);
		else if (from) bits.push(`from ${assetOf(from, book)?.name ?? 'account'}`);
		if (p.liability) bits.push(liabilityOf(p.liability, undefined, book)?.name ?? 'Liability');
		const payee = p.payeeOrg || p.payee_org;
		if (payee) bits.push(book.orgs[payee]?.name ?? 'Payee');
		if (p.asset) bits.push(assetOf(p.asset, book)?.name ?? 'Asset');
		if (p.coveredAsset) bits.push(`covers ${assetOf(p.coveredAsset, book)?.name ?? 'asset'}`);
		return bits.join(' · ') || 'Tied payment';
	}

	async function drop(/** @type {string} */ rowId) {
		if (deleting) return;
		deleting = rowId;
		dropError = '';
		const ok = await removeCash(rowId);
		deleting = '';
		if (ok) entries = entries.filter((r) => r.id !== rowId);
		else dropError = status.error || 'Could not delete this payment.';
	}
</script>

<svelte:head><title>Payments · Chief</title></svelte:head>

<Screen backLabel="Back to Money" back="/records/money" nav={false}>
	<PageHead
		title="{shortSigned(monthlyIn - monthlyOut)} a month"
		meta="Coming in {money(monthlyIn)} · paid out {money(monthlyOut)}. Runway {left.months == null
			? left.monthly != null && left.monthly <= 0
				? 'is open — income covers these payments'
				: 'needs a monthly figure'
			: `is ${left.months.toFixed(1)} months`} on {money(left.liquid)} liquid."
	/>
	<Btn t="warm" href="/records/money/amount?dir=out" label="Add payment" />
	<LensSwitch label="Money view" items={MONEY_LENSES} at="/records/money/payments" />

	<SectionHead label="Paid out" t="warm" size="large" count={outgoing.length} />
	{#if outgoing.length === 0}
		<Note>No loan, bill, insurance or upkeep payments yet. A car payment belongs here; lunch does not.</Note>
	{:else}
		{#each outgoing as p (p.id ?? p.label + p.org + (p.fromAccount ?? '') + (p.asset ?? '') + (p.liability ?? ''))}
			<Row
				t="warm"
				title="{p.label} · {money(p.amount)}"
				meta="{p.frequency ?? 'Monthly'} · {book.orgs[p.org]?.name ?? p.org} · {tieLine(p)}"
			/>
		{/each}
	{/if}
	<SectionHead label="Coming in" t="warm" size="large" count={incoming.length} />
	{#if incoming.length === 0}
		<Note>No income is recorded yet. A paycheck lands in a money account and names its source.</Note>
	{:else}
		{#each incoming as p (p.id ?? p.label + p.org + (p.toAccount ?? ''))}
			<Row
				t="warm"
				title="{p.label} · {money(p.amount)}"
				meta="{p.frequency ?? 'Monthly'} · {tieLine(p)}"
			/>
		{/each}
	{/if}
	<Btn t="warm" href="/records/money/amount?dir=in" label="Add incoming" />

	{#if live && tiedRows.length}
		<SectionHead label="Saved payment records" count={tiedRows.length} />
		{#each tiedRows as r (r.id)}
			<Row
				title="{r.label} · {money((r.amount_cents ?? 0) / 100)}"
				meta="{r.frequency ?? 'Once'} · {tieLine(r)}"
			/>
			<ConfirmDelete
				label="Delete this payment"
				title="Delete this payment?"
				meta="Only this budget item is removed. Account balances stay as they were last updated."
				busy={deleting === r.id}
				onconfirm={() => drop(r.id)}
			/>
		{/each}
	{/if}

	{#if live && older.length}
		<SectionHead label="Older entries" count={older.length} />
		<Note>These were recorded before payments had a kind and a required account. They are left as they are, and are not added to a new payment.</Note>
		{#each older as r (r.id)}
			<Row
				title="{r.label} · {money((r.amount_cents ?? 0) / 100)}"
				meta="{r.frequency ?? 'Once'} · {r.type} · not tied"
			/>
		{/each}
	{/if}

	{#if dropError}<Alert title="Could not delete" meta={dropError} />{/if}
	<SourceNote source={status.source} />
</Screen>
