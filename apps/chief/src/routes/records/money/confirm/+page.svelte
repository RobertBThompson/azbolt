<script>
	/**
	 * Money — add a payment, the rest.
	 *
	 * Every payment answers three questions: which money account, what
	 * kind, and what it is for (decision 33). Income lands in an account
	 * and names its source. Cash type still separates money that has
	 * moved from money that is only expected (decision 9).
	 */
	import { orgChoices } from '$lib/org-options.js';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Select, Field, Btn, Note } from '$lib/kit';
	import { currentBook, activeAssets, liabilities as liabilityRows } from '$lib/assets.js';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { todayISO } from '$lib/input.js';
	import { formatDay } from '$lib/dates.js';
	import { status } from '$lib/state.svelte.js';
	import { addCash } from '$lib/live.js';
	import {
		CASH_TYPES,
		FREQUENCIES,
		direction,
		money,
		parseAmount
	} from '$lib/assets.js';
	import { PAYMENT_KINDS, isMoneyCategory, paymentKindLabel } from '$lib/money.js';

	import OutsideQuickAdd from '$lib/OutsideQuickAdd.svelte';
	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	const q = $page.url.searchParams;
	const inward = q.get('dir') === 'in';
	const checked = parseAmount(q.get('amount'));
	const amount = checked.ok ? checked.value : null;
	const presetAccount = q.get('account') ?? '';
	const presetAsset = q.get('asset') ?? '';
	const presetLiability = q.get('liability') ?? '';
	const keep = [
		presetAccount ? `account=${encodeURIComponent(presetAccount)}` : '',
		presetAsset ? `asset=${encodeURIComponent(presetAsset)}` : '',
		presetLiability ? `liability=${encodeURIComponent(presetLiability)}` : '',
		q.get('next') ? `next=${encodeURIComponent(q.get('next') ?? '')}` : ''
	]
		.filter(Boolean)
		.join('&');
	const amountHref = `/records/money/amount?dir=${inward ? 'in' : 'out'}${
		amount !== null ? `&amount=${encodeURIComponent(amount)}` : ''
	}${keep ? `&${keep}` : ''}`;

	const types = CASH_TYPES.filter((t) => direction(t) === (inward ? 'in' : 'out'));
	const kindOpts = PAYMENT_KINDS.filter((k) => (inward ? k.dir === 'in' : k.dir === 'out')).map((k) => ({
		value: k.value,
		label: k.label
	}));
	// Read live from the book, so an outside organization added here shows at once.
	const orgs = $derived(orgChoices(currentBook().orgs));
	const accounts = activeAssets(book)
		.filter((a) => isMoneyCategory(a.category))
		.map((a) => ({ value: a.id, label: a.name }));
	const allAssets = activeAssets(book).filter((a) => !isMoneyCategory(a.category));
	const physical = allAssets.filter((a) => a.tangibility === 'Tangible').map((a) => ({ value: a.id, label: a.name }));
	const policies = allAssets.filter((a) => a.tangibility !== 'Tangible').map((a) => ({ value: a.id, label: a.name }));
	const assetOpts = allAssets.map((a) => ({ value: a.id, label: a.name }));
	const liabilityOpts = liabilityRows(undefined, book).map((l) => ({ value: l.id, label: l.name }));

	const live = status.source === 'live';
	let type = $state(types[0]);
	// Incoming money has the one kind. Paying out is chosen, never assumed:
	// a pre-filled "Loan payment" saved as a loan whenever it was left alone.
	let kind = $state(inward ? 'income' : '');
	let org = $state(Object.hasOwn(ORGS, 'tn') ? 'tn' : book.chief || Object.keys(ORGS)[0] || '');
	let account = $state(presetAccount);
	let asset = $state(presetAsset);
	let covered = $state('');
	let liability = $state(presetLiability);
	let payee = $state('');
	let label = $state('');
	// Chosen, not assumed: a one-off payment must not quietly repeat monthly.
	let frequency = $state('');
	let date = $state(todayISO());
	let problem = $state('');
	let saving = $state(false);
	const frequencies = FREQUENCIES;

	const accountLabel = $derived(kind === 'income' ? 'Into which account' : 'Paid from');
	const payeeLabel = $derived(kind === 'income' ? 'Source organization' : 'Payee');

	/**
	 * "Today", "Yesterday", 2026-11-13 or 11/13/2026, as a day.
	 * @param {string} text
	 * @returns {Date|null}
	 */
	function dayOf(text) {
		const t = text.trim().toLowerCase();
		const now = new Date();
		if (!t || t === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate());
		if (t === 'yesterday') return new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
		const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
		if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
		const ms = Date.parse(text);
		return Number.isNaN(ms) ? null : new Date(ms);
	}

	async function save() {
		problem = '';
		if (!live) return void (problem = 'Sign in to save a payment.');
		const day = dayOf(date);
		if (!day) return void (problem = 'Date: pick a day on the calendar.');
		if (!kind) return void (problem = 'Choose what kind of payment this is.');
		if (!frequency) return void (problem = 'Choose how often it is paid. Pick Once for a single payment.');
		if (!org) return void (problem = 'Pick the organization whose budget this is on.');
		if (!account) {
			return void (problem = kind === 'income' ? 'Pick the money account it lands in.' : 'Pick the money account it is paid from.');
		}
		if (kind === 'loan' && !liability) return void (problem = 'A loan payment has to be tied to the liability.');
		if (kind === 'bill' && !payee) return void (problem = 'A bill has to name who you pay.');
		if (kind === 'insurance' && !asset) return void (problem = 'Insurance is tied to the policy asset.');
		if (kind === 'upkeep' && !asset) return void (problem = 'Upkeep is tied to the physical asset it is for.');
		if (kind === 'income' && !payee) return void (problem = 'Incoming money has to name its source.');
		if (amount === null) return;
		saving = true;
		const ok = await addCash({
			org,
			label: label || paymentKindLabel(kind) || type,
			type,
			category: paymentKindLabel(kind),
			amount,
			date: day,
			frequency,
			asset: kind === 'loan' || kind === 'bill' || kind === 'income' ? asset || '' : asset,
			liability: kind === 'loan' ? liability : '',
			fromAccount: kind === 'income' ? '' : account,
			toAccount: kind === 'income' ? account : '',
			paymentKind: kind,
			payeeOrg: kind === 'bill' || kind === 'income' ? payee : '',
			coveredAsset: kind === 'insurance' ? covered : ''
		});
		saving = false;
		if (ok) goto(returnTo($page.url, account ? `/records/money/accounts/${account}` : '/records/money/payments'));
	}

	const sentence = $derived(
		[`${inward ? '+' : '−'}${money(amount)}`, paymentKindLabel(kind) || type, ORGS[org]?.name ?? 'No organization']
			.filter(Boolean)
			.join(' · ')
	);
</script>

<svelte:head><title>Confirm payment · Chief</title></svelte:head>

<Screen back={amountHref} backLabel="Back to the amount" nav={false}>
	{#if amount === null}
		<Alert
			title="No amount yet"
			meta="{checked.ok ? '' : checked.reason} A payment cannot be saved without one."
		/>
		<Btn t="warm" href={amountHref} label="Enter the amount" />
	{:else}
		<Banner t="warm" title={sentence} meta="{frequency || 'How often: not chosen'} · {formatDay(date)}. Change any part below." />
		<Select label="Kind" options={kindOpts} bind:value={kind} placeholder="Choose the kind of payment" required />
		<Select label={accountLabel} options={accounts} bind:value={account} />
		<Select label="Whose budget" options={orgs} bind:value={org} />
		{#if kind === 'loan'}
			<Select label="The loan" options={liabilityOpts} bind:value={liability} />
			<Note>A loan payment is for the liability. The asset the loan is against stays on the liability.</Note>
		{:else if kind === 'bill'}
			<Select label={payeeLabel} options={[{ value: '', label: 'Choose who you pay' }, ...orgs]} bind:value={payee} />
			<OutsideQuickAdd what="payee" onadded={(id) => (payee = id)} />
			<Select label="Related asset, if any" options={[{ value: '', label: 'None' }, ...assetOpts]} bind:value={asset} />
		{:else if kind === 'insurance'}
			<Select label="The policy" options={[{ value: '', label: 'Choose the policy' }, ...policies, ...assetOpts]} bind:value={asset} />
			<Select label="What it covers, if recorded" options={[{ value: '', label: 'Not set' }, ...physical]} bind:value={covered} />
		{:else if kind === 'upkeep'}
			<Select label="The asset it is for" options={[{ value: '', label: 'Choose the asset' }, ...physical, ...assetOpts]} bind:value={asset} />
		{:else if kind === 'income'}
			<Select label={payeeLabel} options={[{ value: '', label: 'Choose the source' }, ...orgs]} bind:value={payee} />
			<OutsideQuickAdd what="payee" onadded={(id) => (payee = id)} />
		{/if}
		<Select label="Cash type" options={types} bind:value={type} />
		<Select label="Frequency" options={frequencies} bind:value={frequency} placeholder="Choose how often" required />
		<Field label="Date" type="date" hint="The day this payment falls on." bind:value={date} />
		<Field label="Label" placeholder={kind === 'income' ? 'For example: Paycheck' : 'For example: Car payment'} bind:value={label} />
		{#if problem}<Alert title="Check the payment" meta={problem} />{/if}
		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<Btn t="warm" label={saving ? 'Saving…' : 'Save payment'} onclick={save} disabled={saving} />
		{#if !live}<Note>Not signed in: nothing is stored.</Note>{/if}
		<Note>
			The account's recorded balance does not change when you save this — update the balance on
			the account when you review it.
		</Note>
	{/if}
</Screen>
