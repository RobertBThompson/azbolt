<script>
	/**
	 * Money — add a payment, the amount.
	 * Amount first. Direction is the only other thing asked here, because
	 * it flips the sign. The rest — the tie to an asset or a liability,
	 * and the money account it is paid from — is on the next screen
	 * (decision 32).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Seg, Amt, Btn, Note } from '$lib/kit';
	import { page } from '$app/stores';
	import { parseAmount } from '$lib/assets.js';
	import { crumbLabel, returnTo } from '$lib/nav.js';

	const q = $page.url.searchParams;
	const back = parseAmount(q.get('amount'));
	const account = q.get('account') ?? '';
	const asset = q.get('asset') ?? '';
	const liability = q.get('liability') ?? '';
	let dir = $state(q.get('dir') === 'in' ? 1 : 0);
	let amount = $state(back.ok ? String(back.value) : '');
	const checked = $derived(parseAmount(amount));
	const keep = $derived(
		[
			account ? `account=${encodeURIComponent(account)}` : '',
			asset ? `asset=${encodeURIComponent(asset)}` : '',
			liability ? `liability=${encodeURIComponent(liability)}` : '',
			q.get('next') ? `next=${encodeURIComponent(q.get('next') ?? '')}` : ''
		]
			.filter(Boolean)
			.join('&')
	);
	const next = $derived(
		checked.ok
			? `/records/money/confirm?dir=${dir === 0 ? 'out' : 'in'}&amount=${encodeURIComponent(checked.value)}${keep ? `&${keep}` : ''}`
			: null
	);
</script>

<svelte:head><title>Payment amount · Chief</title></svelte:head>

<Screen back={returnTo($page.url, account ? `/records/money/accounts/${account}` : '/records/money/payments')} backLabel={crumbLabel(returnTo($page.url, account ? `/records/money/accounts/${account}` : '/records/money/payments'), 'Back')} nav={false}>
	<Seg t="warm" a="Paid out" b="Coming in" bind:active={dir} />
	<Amt bind:value={amount} meta="Type the amount. Next you will choose the account, the kind, and what it is for." />
	{#if amount && !checked.ok}<p class="why" role="alert">{checked.reason}</p>{/if}
	<Btn t="warm" href={next} disabled={!next} label="Next" />
	<Note>A payment needs a money account, a kind (loan, bill, insurance, upkeep, or income), and what it is for. Everyday spending is not tracked.</Note>
</Screen>

<style>
	.why {
		margin: 0;
		font-size: 14.5px;
		font-weight: 600;
		line-height: 1.45;
		color: var(--tone-alert-ink);
		background: var(--glass-dim);
		border-radius: var(--r-xs);
		box-shadow: inset 3px 0 0 var(--tone-alert);
		padding: 9px 13px 9px 14px;
	}
</style>
