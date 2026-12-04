<script>
	/**
	 * Money — edit a liability.
	 * Editing keeps the same knowledge boundary as creation instead of
	 * flattening everything into one dense form: what you know from
	 * memory, then what is on the paperwork. Changes are dated so prior
	 * balances and terms remain explainable.
	 *
	 * The balance is not a field to type. It is worked out from the start
	 * amount, rate, payment and the payments due so far, so it shows here
	 * read-only and changes when the terms do.
	 *
	 * Signed in, Save changes stores the new terms; otherwise nothing is
	 * stored. After save, the Chief is returned to where they came from.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, PageHead, Tabs, Field, Select, Btn, Note } from '$lib/kit';
	import { currentBook, startOf } from '$lib/assets.js';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { LOAN_TYPES, activeAssets, money, scheduledPayment } from '$lib/assets.js';
	import { parseMoneyInput, parsePercentInput } from '$lib/input.js';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { status } from '$lib/state.svelte.js';
	import { saveLiability } from '$lib/live.js';

	import OutsideQuickAdd from '$lib/OutsideQuickAdd.svelte';
	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	const id = $page.params.id ?? '';
	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	// Seeds the form once; the layout load has refused an unknown id.
	// svelte-ignore state_referenced_locally
	const l = data.liability;

	// Read live from the book, so an outside organization added here shows at once.
	const orgs = $derived(Object.entries(currentBook().orgs).map(([id, o]) => ({ value: id, label: o.name })));
	const assets = activeAssets().map((a) => ({ value: a.id, label: a.name }));

	/** @param {typeof l} row */
	function startedISO(row) {
		if (!row.started) return '';
		const s = String(row.started);
		if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
		const p = startOf(row.started);
		if (!p) return '';
		const day = row.dueDay || 1;
		return `${p.year}-${String(p.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
	}

	let active = $state(0);
	let type = $state(l.type);
	let lender = $state(l.lender ?? '');
	let asset = $state(l.asset ?? '');
	const balance = money(l.balance);
	let started = $state(startedISO(l));
	let startAmount = $state(l.startAmount ? String(l.startAmount) : '');
	let rate = $state(l.rate ? String(l.rate) : '');
	let payment = $state(l.payment ? String(l.payment) : '');
	let frequency = $state(/** @type {string} */ (l.frequency));
	const evenYears = l.months > 0 && l.months % 12 === 0;
	let termUnit = $state(/** @type {'years'|'months'} */ (evenYears || !l.months ? 'years' : 'months'));
	let term = $state(l.months ? String(evenYears || !l.months ? l.months / 12 : l.months) : '');
	const live = status.source === 'live';
	let problem = $state('');
	let saving = $state(false);

	const back = returnTo($page.url, `/records/money/liabilities/${id}`);

	const termMonths = $derived.by(() => {
		const n = Number(term);
		if (!Number.isFinite(n) || n < 0) return 0;
		return termUnit === 'years' ? Math.round(n * 12) : Math.round(n);
	});

	const preview = $derived.by(() => {
		const start = startAmount.trim() ? parseMoneyInput(startAmount) : { ok: true, value: l.startAmount || 0 };
		const r = parsePercentInput(rate);
		if (!start.ok || !r.ok || start.value == null || r.value == null || !termMonths) return null;
		return scheduledPayment(start.value, r.value, termMonths, frequency);
	});

	/** @param {number} i */
	function pickUnit(i) {
		const next = i === 0 ? 'years' : 'months';
		const n = Number(term);
		if (termUnit === 'years' && next === 'months' && Number.isFinite(n) && n >= 0)
			term = String(Math.round(n * 12));
		if (termUnit === 'months' && next === 'years' && Number.isInteger(n) && n >= 0 && n % 12 === 0)
			term = String(n / 12);
		termUnit = next;
	}

	/**
	 * @param {string} text
	 * @returns {Date|null|undefined}
	 */
	function dateOf(text) {
		const t = text.trim();
		if (!t) return null;
		const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
		if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
		return undefined;
	}

	async function save() {
		problem = '';
		if (!live) return goto(back);
		const r = parsePercentInput(rate);
		if (!r.ok) return (problem = r.reason ?? 'Interest rate is not a percentage.');
		const p = payment.trim() ? parseMoneyInput(payment) : { ok: true, value: 0 };
		if (!p.ok) return (problem = `Payment amount: ${'reason' in p ? p.reason : 'not a number'}`);
		const start = startAmount.trim() ? parseMoneyInput(startAmount) : { ok: true, value: 0 };
		if (!start.ok) return (problem = `Start amount: ${'reason' in start ? start.reason : 'not a number'}`);
		if (term.trim() && (!Number.isFinite(Number(term)) || Number(term) < 0))
			return (problem = 'Term: a whole number of years or months, or leave it blank.');
		const day = dateOf(started);
		if (day === undefined) return (problem = 'Starting date: pick a day on the calendar.');
		saving = true;
		const ok = await saveLiability(id, {
			type,
			lender: lender || null,
			asset: asset || null,
			rate: r.value,
			payment: /** @type {number} */ (p.value),
			frequency,
			months: termMonths,
			started: day,
			startAmount: start.value
		});
		saving = false;
		if (ok) goto(back);
		else problem = status.error || 'Could not save.';
	}
</script>

<svelte:head><title>Edit liability · Chief</title></svelte:head>

<Screen {back} backLabel={crumbLabel(back, 'Back to the liability')} nav={false}>
	<PageHead eyebrow={l.name} title="Edit liability" />
	<Tabs items={['From memory', 'Paperwork']} {active} onpick={(i) => (active = i)} />
	{#if active === 0}
		<Select label="Loan type" options={LOAN_TYPES} bind:value={type} />
		<Select label="Lender" options={orgs} bind:value={lender} placeholder="Organization" />
		<OutsideQuickAdd what="lender" onadded={(id) => (lender = id)} />
		<Select label="Secured against" options={assets} bind:value={asset} placeholder="Asset" />
		<Field label="Current balance" value={balance} disabled hint="Worked out from the terms and the payments due so far, so it is not typed here." />
		<Note>
			Worked out from the terms on Paperwork and the {l.paid}
			{l.paid === 1 ? 'payment' : 'payments'} due so far, so it is not typed here.
		</Note>
	{:else}
		<Field
			label="Starting date"
			type="date"
			hint="When the loan began."
			bind:value={started}
		/>
		<Field
			label="Start amount"
			type="money"
			placeholder="360,000"
			hint="What was borrowed, like 360000."
			bind:value={startAmount}
		/>
		<Field
			label="Interest rate"
			type="percent"
			placeholder="6.25"
			hint="For example: 6.25. Leave blank if you don't know yet."
			bind:value={rate}
		/>
		<Field
			label="Payment amount"
			type="money"
			placeholder="2,216"
			hint="Each scheduled payment, like 2216. The preview below is only a guide."
			bind:value={payment}
		/>
		<Select label="Frequency" options={['Monthly', 'Quarterly', 'Yearly']} bind:value={frequency} />
		<Tabs items={['Years', 'Months']} active={termUnit === 'years' ? 0 : 1} onpick={pickUnit} />
		<Field
			label={termUnit === 'years' ? 'Term in years' : 'Term in months'}
			placeholder={termUnit === 'years' ? '30' : '360'}
			hint="A 30-year mortgage is 360 months."
			bind:value={term}
		/>
		{#if preview != null}
			<Note>
				This term and rate on {startAmount || 'the start amount'} would be about {money(preview)}
				{frequency.toLowerCase()}. This is a guide — it does not change the payment for you.
			</Note>
		{/if}
	{/if}
	<Btn t="warm" label={saving ? 'Saving…' : 'Save changes'} onclick={save} disabled={saving} />
	{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	{#if !live}<Note>Not signed in: nothing is stored.</Note>{/if}
</Screen>
