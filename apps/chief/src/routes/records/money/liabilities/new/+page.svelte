<script>
	/**
	 * Money — add a liability, from memory.
	 *
	 * Step one is what you already know without looking anything up: what
	 * kind it is, who it is owed to and what it is secured on. There is
	 * no balance to type: it is worked out from the terms on the next
	 * step (start amount, rate, payment), so it cannot drift from them.
	 *
	 * The lender and the asset are asked here, not left for later,
	 * because they are what tie the debt to the rest of the book.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Prog, Field, Select, Btn } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { LOAN_TYPES, activeAssets } from '$lib/assets.js';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo } from '$lib/nav.js';

	import OutsideQuickAdd from '$lib/OutsideQuickAdd.svelte';
	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	// Read live from the book, so an outside organization added here shows at once.
	const orgs = $derived(Object.entries(currentBook().orgs).map(([id, o]) => ({ value: id, label: o.name })));
	const assets = activeAssets().map((a) => ({ value: a.id, label: a.name }));

	// Coming back from step two keeps what was typed.
	const q = $page.url.searchParams;
	let name = $state(q.get('name') ?? '');
	let type = $state(q.get('type') ?? '');
	let lender = $state(q.get('lender') ?? '');
	let asset = $state(q.get('asset') ?? '');
	// Who owes it. Required once stored; the Chief's own organization by default.
	let borrower = $state(q.get('borrower') ?? currentBook().chief ?? '');
	const back = returnTo($page.url, '/records/money/liabilities');

	// Step 2 takes what step 1 knows along in the address, so nothing is lost
	// and nothing is stored until the paperwork is saved. `next` is the page
	// to return to after save (for example, the asset this loan is against).
	const next = $derived(
		'/records/money/liabilities/new/paperwork?' +
			new URLSearchParams(
				Object.entries({
					name,
					type,
					lender,
					asset,
					borrower,
					next: q.get('next') ?? ''
				}).filter(([, v]) => v)
			).toString()
	);
</script>

<svelte:head><title>Add liability · Chief</title></svelte:head>

<Screen {back} backLabel={crumbLabel(back, 'Back to Liabilities')} nav={false}>
	<Prog t="warm" title="From memory" value={0.5} meta="Step 1 of 2 · what you already know" />
	<Field label="Name" placeholder="For example: House note" hint="A short name you will recognize later." bind:value={name} />
	<Select
		label="Loan type"
		options={LOAN_TYPES}
		bind:value={type}
		placeholder="Loan, lease, contract…"
	/>
	<Select label="Owed by" options={orgs} bind:value={borrower} placeholder="Organization" />
	<Select label="Lender" options={orgs} bind:value={lender} placeholder="Organization" />
	<OutsideQuickAdd what="lender" onadded={(id) => (lender = id)} />
	<Select label="Secured against" options={assets} bind:value={asset} placeholder="Asset" />
	<Btn t="warm" href={next} label="Next: the paperwork" />
</Screen>
