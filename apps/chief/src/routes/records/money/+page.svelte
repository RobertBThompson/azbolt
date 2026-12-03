<script>
	/**
	 * Money — the accounts first, then payments and liabilities.
	 *
	 * Each account card is the latest balance and how fresh it is
	 * (decision 33). Everyday transactions are not kept here. Period
	 * filters such as "this month" belong on the Dash, not on this list.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Banner, Row, SectionHead, Btn, Note, SourceNote } from '$lib/kit';
	import {
		currentBook,
		money,
		activeAssets,
		shortSigned,
		dayLabel,
		inSentence,
		liabilities,
		owedMonthly,
		owedTotal,
		upcomingPayment
	} from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import {
		accountFlow,
		isMoneyCategory,
		isPaymentTied,
		moneyFreshness,
		kindLabel,
		monthlyAmount,
		paymentKindOf
	} from '$lib/money.js';

	const book = $derived(currentBook());
	const accounts = $derived(
		activeAssets(book)
			.filter((a) => isMoneyCategory(a.category))
			.sort((a, b) => a.name.localeCompare(b.name))
	);
	const total = $derived(accounts.reduce((n, a) => n + (typeof a.value === 'number' ? a.value : 0), 0));
	const due = $derived(accounts.filter((a) => moneyFreshness(a).due).length);

	const scheduled = $derived((book.recurring ?? []).filter((r) => isPaymentTied(r)));
	const outgoing = $derived(scheduled.filter((r) => paymentKindOf(r) !== 'income'));
	const incoming = $derived(scheduled.filter((r) => paymentKindOf(r) === 'income'));
	const monthlyOut = $derived(
		outgoing.reduce((n, p) => n + monthlyAmount(p.amount, p.frequency ?? 'Monthly', p.every), 0)
	);
	const monthlyIn = $derived(
		incoming.reduce((n, p) => n + monthlyAmount(p.amount, p.frequency ?? 'Monthly', p.every), 0)
	);
	const owed = $derived(owedTotal());
	const owedMonth = $derived(owedMonthly());
	const loans = $derived(liabilities());
	const duePay = $derived(upcomingPayment());

	/** @param {string} id */
	function holder(id) {
		const link = book.assetLinks.find((l) => l.owned === id);
		return link ? (book.orgs[link.owner.id]?.name ?? '') : '';
	}

	/** @param {typeof accounts[number]} a */
	function meta(a) {
		const flow = accountFlow(a.id, book);
		const bits = [
			kindLabel(a.moneyKind),
			holder(a.id),
			moneyFreshness(a).line,
			`${shortSigned(flow.net)} a month`
		].filter(Boolean);
		return bits.join(' · ');
	}
</script>

<svelte:head><title>Money · Chief</title></svelte:head>

<Screen backLabel="Back to Records" back="/records" nav={false}>
	{#if accounts.length === 0}
		<PageHead
			title="No money accounts yet"
			meta="A bank account, a savings account, a brokerage cash balance or a crypto wallet. The balance is one you enter, and update when you review it."
		/>
		<Btn t="warm" href="/records/money/accounts/new" label="Add the first account" />
	{:else}
		<PageHead
			title={money(total)}
			meta="{accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}{due
				? ` · ${due} due for update`
				: ''}"
		/>
		<Btn t="warm" href="/records/money/accounts/new" label="Add account" />
		{#each accounts as a (a.id)}
			<Row
				t={moneyFreshness(a).due ? 'alert' : 'warm'}
				href="/records/money/accounts/{a.id}"
				title={a.name}
				meta={meta(a)}
				trailing={typeof a.value === 'number' ? money(a.value) : '—'}
			/>
		{/each}
	{/if}

	<SectionHead label="Payments" t="warm" size="large" count={scheduled.length} />
	<Banner
		t="warm"
		href="/records/money/payments"
		title="{shortSigned(monthlyIn - monthlyOut)} a month"
		meta="Coming in {money(monthlyIn)} · paid out {money(monthlyOut)}. Open the full list."
	/>
	<Btn primary={false} href="/records/money/amount?dir=out" label="Add payment" />

	<SectionHead label="Liabilities" t="warm" size="large" count={loans.length} />
	<Banner
		t="warm"
		href="/records/money/liabilities"
		title={money(owed)}
		meta="Owed · {money(owedMonth)} a month{duePay
			? ` · next: ${duePay.l.name} ${money(duePay.l.payment)} ${inSentence(dayLabel(duePay.due))}`
			: ''}"
	/>
	<Btn primary={false} href="/records/money/liabilities/new" label="Add liability" />

	<Note>
		Money is a fixed category: it cannot be deleted or renamed. Credit cards and loans stay under
		Liabilities. A payment you want to track has a source account, a kind, and something it is for
		— lunch does not belong here.
	</Note>
	<SourceNote source={status.source} />
</Screen>
