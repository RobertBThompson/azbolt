<script>
	/**
	 * Money — one account.
	 *
	 * Balance at the top, then payments paid from here grouped by kind,
	 * then money coming in, each with a monthly total, and the net
	 * monthly flow (decision 33).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import {
		Facts,
		PageHead,
		Row,
		SectionHead,
		Btn,
		Field,
		Alert,
		Note,
		ConfirmDelete,
		SourceNote
	} from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { returnTo, withNext } from '$lib/nav.js';
	import {
		currentBook,
		assetOf,
		money,
		shortSigned,
		dayLabel,
		inSentence
	} from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { addValuation, listFor, removeAsset, removeCash, listCashEntries } from '$lib/live.js';
	import { isLastMoneyAccount, LAST_MONEY_MESSAGE } from '$lib/foundations.js';
	import { formatDay } from '$lib/dates.js';
	import {
		accountFlow,
		accountIn,
		accountOut,
		isMoneyAsset,
		isPaymentTied,
		moneyFreshness,
		kindLabel,
		monthlyAmount,
		paymentKindLabel,
		paymentKindOf
	} from '$lib/money.js';

	/** @type {{ kind: 'loan'|'bill'|'insurance'|'upkeep', label: string, key: 'loan'|'bill'|'insurance'|'upkeep' }[]} */
	const GROUPS = [
		{ kind: 'loan', label: 'Loans', key: 'loan' },
		{ kind: 'bill', label: 'Bills', key: 'bill' },
		{ kind: 'insurance', label: 'Insurance', key: 'insurance' },
		{ kind: 'upkeep', label: 'Upkeep', key: 'upkeep' }
	];

	const id = $derived($page.params.id ?? '');
	const book = $derived(currentBook());
	const a = $derived(assetOf(id, book));
	const fresh = $derived(a ? moneyFreshness(a) : null);
	const live = $derived(status.source === 'live');
	const flow = $derived(id ? accountFlow(id, book) : null);

	/** @type {{ id: string, amount?: number, as_of?: string, amount_cents?: number }[]} */
	let valuations = $state([]);
	/** @type {Record<string, any>[]} */
	let entries = $state([]);
	let balance = $state('');
	let saving = $state(false);
	let problem = $state('');
	let deleting = $state('');
	let dropError = $state('');

	$effect(() => {
		status.version;
		if (!id) return;
		if (live) {
			listFor('valuations', 'asset', id).then((rows) => {
				valuations = [...rows].sort((x, y) => String(y.as_of ?? '').localeCompare(String(x.as_of ?? '')));
			});
			listCashEntries().then(
				(rows) => (entries = rows.filter((r) => accountOut(r) === id || accountIn(r) === id))
			);
		}
	});

	const paid = $derived((book.recurring ?? []).filter((r) => isPaymentTied(r) && paymentKindOf(r) !== 'income' && accountOut(r) === id));
	const incoming = $derived((book.recurring ?? []).filter((r) => isPaymentTied(r) && paymentKindOf(r) === 'income' && accountIn(r) === id));

	/** @param {string} kind */
	const paidOf = (kind) => paid.filter((r) => paymentKindOf(r) === kind);
	const otherPaid = $derived(paid.filter((r) => !['loan', 'bill', 'insurance', 'upkeep'].includes(paymentKindOf(r))));

	/** @param {any} r */
	/** @param {any} r */
	function rowHref(r) {
		const here = `/records/money/accounts/${id}`;
		if (r.liability) return withNext(`/records/money/liabilities/${r.liability}`, here);
		if (r.asset) return withNext(`/records/assets/${r.asset}`, here);
		if (r.coveredAsset) return withNext(`/records/assets/${r.coveredAsset}`, here);
		return undefined;
	}

	/** @param {any} r */
	function rowMeta(r) {
		const bits = [r.frequency ?? 'Monthly', paymentKindLabel(paymentKindOf(r))].filter(Boolean);
		if (r.liability) bits.push(book.liabilities?.[r.liability]?.name ?? 'Loan');
		if (r.payeeOrg) bits.push(book.orgs[r.payeeOrg]?.name ?? 'Payee');
		else if (r.payee_org) bits.push(book.orgs[r.payee_org]?.name ?? 'Payee');
		if (r.asset) bits.push(assetOf(r.asset, book)?.name ?? 'Asset');
		if (r.coveredAsset) bits.push(`covers ${assetOf(r.coveredAsset, book)?.name ?? 'asset'}`);
		return bits.join(' · ');
	}

	async function updateBalance() {
		problem = '';
		dropError = '';
		if (!live) return void (problem = 'Sign in to update a balance.');
		const value = Number(String(balance).replace(/[$,]/g, ''));
		if (!Number.isFinite(value)) return void (problem = 'Enter the balance as a number.');
		saving = true;
		const ok = await addValuation(id, value);
		saving = false;
		if (ok) {
			balance = '';
			valuations = await listFor('valuations', 'asset', id);
			valuations = [...valuations].sort((x, y) => String(y.as_of ?? '').localeCompare(String(x.as_of ?? '')));
		}
	}

	async function dropAccount() {
		dropError = '';
		const ok = await removeAsset(id);
		if (ok) goto(returnTo($page.url, `/records/money/accounts/${id}`));
		else dropError = status.error || 'Could not delete this account.';
	}

	async function dropPayment(/** @type {string} */ rowId) {
		if (deleting) return;
		deleting = rowId;
		dropError = '';
		const ok = await removeCash(rowId);
		deleting = '';
		if (ok) entries = entries.filter((r) => r.id !== rowId);
		else dropError = status.error || 'Could not delete this payment.';
	}

	/** @param {{ amount?: number, amount_cents?: number, as_of?: string }} v */
	function valLine(v) {
		const n = typeof v.amount === 'number' ? v.amount : (v.amount_cents ?? 0) / 100;
		const day = v.as_of ? formatDay(String(v.as_of).slice(0, 10)) : '';
		return `${money(n)}${day ? ` · ${day}` : ''}`;
	}
</script>

<svelte:head><title>{a?.name ?? 'Account'} · Chief</title></svelte:head>

<Screen back="/records/money" backLabel="Back to Money" nav={false}>
	{#if !a || !isMoneyAsset(a)}
		<Alert title="No such account" meta="This is not a money account, or it is no longer on file." />
		<Btn t="warm" href="/records/money" label="Back to Money" />
	{:else}
		<PageHead plain eyebrow={kindLabel(a.moneyKind) || 'Money account'} title={a.name} />
		<Facts
			items={[
				{ label: 'Balance', value: typeof a.value === 'number' ? money(a.value) : 'No balance yet' },
				{ label: 'Net monthly flow', value: flow ? `${shortSigned(flow.net)} a month` : '—' },
				{ label: 'Balance update', value: fresh?.line ?? '—' }
			]}
		/>
		{#if a.blurb}<Note>{a.blurb}</Note>{/if}
		{#if a.notes}<Note>{a.notes}</Note>{/if}
		{#if fresh?.due}
			<Note>{fresh.line}. Update the balance when you next review this account — this is a reminder, not an emergency.</Note>
		{/if}

		<SectionHead label="Update balance" t="warm" size="large" />
		<Field label="Current balance" type="money" placeholder={typeof a.value === 'number' ? String(a.value) : '0'} hint="What is in the account today. This becomes a dated update, not a transaction list." bind:value={balance} />
		{#if problem}<Alert title="Check the balance" meta={problem} />{/if}
		{#if status.error && !dropError}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn
			t="warm"
			label={saving ? 'Saving…' : 'Update balance'}
			onclick={updateBalance}
			disabled={saving || !balance.trim()}
		/>
		<Note>This records a dated valuation. It does not add or subtract individual transactions.</Note>

		{#if valuations.length}
			<SectionHead label="Balance history" t="warm" size="large" count={valuations.length} />
			{#each valuations as v (v.id)}
				<Row title={valLine(v)} meta="Valuation" />
			{/each}
		{:else if typeof a.value === 'number'}
			<SectionHead label="Balance history" t="warm" size="large" />
			<Row
				title={money(a.value)}
				meta={a.valuedDaysAgo != null
					? `Reviewed ${inSentence(dayLabel(new Date(Date.now() - a.valuedDaysAgo * 86400000)))}`
					: 'Latest balance'}
			/>
		{/if}

		<SectionHead label="Paid from here" t="warm" size="large" count={paid.length} />
		{#if flow}
			<Note>Outgoing {money(flow.out.total)} a month.</Note>
		{/if}
		{#each GROUPS as g (g.kind)}
			{@const list = paidOf(g.kind)}
			{#if list.length}
				<SectionHead label={g.label} count={list.length} />
				{#each list as r (r.id ?? r.label)}
					<Row t="warm" href={rowHref(r)} title="{r.label} · {money(r.amount)}" meta={rowMeta(r)} trailing="{money(monthlyAmount(r.amount, r.frequency ?? 'Monthly', r.every))}/mo" />
				{/each}
				{#if flow}
					<Note>{g.label}: {money(flow.out[g.key])} a month.</Note>
				{/if}
			{/if}
		{/each}
		{#if otherPaid.length}
			<SectionHead label="Other" count={otherPaid.length} />
			{#each otherPaid as r (r.id ?? r.label)}
				<Row t="warm" href={rowHref(r)} title="{r.label} · {money(r.amount)}" meta={rowMeta(r)} />
			{/each}
		{/if}
		{#if paid.length === 0}
			<Note>No loan, bill, insurance or upkeep payments are marked as paid from this account yet.</Note>
		{/if}
		<Btn t="warm" href={withNext(`/records/money/amount?dir=out&account=${id}`, `/records/money/accounts/${id}`)} label="Add payment" />

		<SectionHead label="Coming in" t="warm" size="large" count={incoming.length} />
		{#if incoming.length}
			{#each incoming as r (r.id ?? r.label)}
				<Row t="warm" href={rowHref(r)} title="{r.label} · {money(r.amount)}" meta={rowMeta(r)} trailing="{money(monthlyAmount(r.amount, r.frequency ?? 'Monthly', r.every))}/mo" />
			{/each}
			{#if flow}
				<Note>Coming in: {money(flow.incoming)} a month.</Note>
			{/if}
		{:else}
			<Note>No income is marked as landing in this account yet. A paycheck belongs here.</Note>
		{/if}
		<Btn t="warm" href={withNext(`/records/money/amount?dir=in&account=${id}`, `/records/money/accounts/${id}`)} label="Add incoming" />

		{#if live && entries.length}
			<SectionHead label="Saved payment records" t="warm" size="large" count={entries.length} />
			{#each entries as r (r.id)}
				<Row title={r.label} meta="{r.frequency ?? 'Once'} · {paymentKindLabel(paymentKindOf(r)) || r.type}" trailing={money((r.amount_cents ?? 0) / 100)} />
				<ConfirmDelete
					label="Delete this payment"
					title="Delete this payment?"
					meta="The account's balance is not changed. Only this payment is removed from the budget."
					busy={deleting === r.id}
					onconfirm={() => dropPayment(r.id)}
				/>
			{/each}
		{/if}

		<Btn primary={false} href={withNext(`/records/money/accounts/${id}/edit`, `/records/money/accounts/${id}`)} label="Edit account" />
		{#if isLastMoneyAccount(id, currentBook())}
			<Note>{LAST_MONEY_MESSAGE}</Note>
		{:else}
			<ConfirmDelete
				label="Delete account"
				title="Delete {a.name}?"
				meta="Valuations and ownership links go with it. Payments that are paid from it, land in it, or are tied to it, will block this until they are moved or removed."
				onconfirm={dropAccount}
			/>
		{/if}
		{#if dropError}<Alert title="Could not delete" meta={dropError} />{/if}
		<SourceNote source={status.source} />
	{/if}
</Screen>
