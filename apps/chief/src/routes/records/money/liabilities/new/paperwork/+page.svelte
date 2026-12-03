<script>
	/**
	 * Money — add a liability, from the paperwork.
	 * Step two is the look-up step, and it is skippable. Nothing is stored
	 * until one of the save buttons is used. "I don't know yet" is an
	 * explicit answer on the rate rather than a blocking required number.
	 *
	 * Step one's answers arrive in the address. Signed in, either button
	 * stores the liability (the second one without these terms); not signed
	 * in, nothing is stored. After save, the Chief is returned to where
	 * they started (the asset, if they added a mortgage from there).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Prog, Field, Select, Btn, Alert, Note, Tabs } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { money, scheduledPayment } from '$lib/assets.js';
	import { parseMoneyInput, parsePercentInput } from '$lib/input.js';
	import { returnTo } from '$lib/nav.js';
	import { status } from '$lib/state.svelte.js';
	import { addLiability } from '$lib/live.js';

	const q = $page.url.searchParams;
	const first = {
		name: q.get('name') ?? '',
		type: q.get('type') ?? '',
		lender: q.get('lender') ?? '',
		asset: q.get('asset') ?? '',
		borrower: q.get('borrower') ?? ''
	};
	const live = status.source === 'live';
	let problem = $state('');
	let saving = $state(false);

	const step1 = '/records/money/liabilities/new?' + q.toString();
	const after = returnTo($page.url, '');

	/**
	 * @param {string} text
	 * @returns {Date|null|undefined} null when blank, undefined when unreadable
	 */
	function dateOf(text) {
		const t = text.trim();
		if (!t) return null;
		const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
		if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
		return undefined;
	}

	/** @param {string} text @param {string} what */
	function amountOf(text, what) {
		if (!text.trim()) return { ok: true, value: 0 };
		const v = parseMoneyInput(text);
		return v.ok ? v : { ok: false, value: 0, reason: `${what}: ${v.reason}` };
	}

	let started = $state('');
	let amount = $state('');
	let rate = $state('');
	let payment = $state('');
	let frequency = $state('Monthly');
	let term = $state('');
	let termUnit = $state(/** @type {'years'|'months'} */ ('years'));

	const termMonths = $derived.by(() => {
		const n = Number(term);
		if (!Number.isFinite(n) || n < 0) return 0;
		return termUnit === 'years' ? Math.round(n * 12) : Math.round(n);
	});

	const preview = $derived.by(() => {
		const start = amountOf(amount, '');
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

	/** @param {boolean} withTerms */
	async function save(withTerms) {
		problem = '';
		if (!live) {
			goto(after || '/records/money/liabilities');
			return;
		}
		if (!first.name.trim() || !first.borrower) {
			problem = 'Go back a step: a liability needs a name and who owes it.';
			return;
		}
		/** @type {Record<string, any>} */
		const f = { ...first };
		if (withTerms) {
			const day = dateOf(started);
			if (day === undefined) return void (problem = 'Starting date: pick a day on the calendar.');
			const start = amountOf(amount, 'Start amount');
			const pay = amountOf(payment, 'Payment amount');
			const r = parsePercentInput(rate);
			if (!start.ok) return void (problem = String(start.reason));
			if (!pay.ok) return void (problem = String(pay.reason));
			if (!r.ok) return void (problem = r.reason ?? 'Interest rate is not a percentage.');
			if (term.trim() && (!Number.isFinite(Number(term)) || Number(term) < 0))
				return void (problem = 'Term: a whole number of years or months, or leave it blank.');
			Object.assign(f, {
				started: day,
				startAmount: start.value,
				payment: pay.value,
				rate: r.value,
				months: termMonths,
				frequency
			});
		}
		saving = true;
		const id = await addLiability(/** @type {any} */ (f));
		saving = false;
		if (id) goto(after || `/records/money/liabilities/${id}`);
	}
</script>

<svelte:head><title>Paperwork · Chief</title></svelte:head>

<Screen back={step1} backLabel="Back to the details" nav={false}>
	<Prog
		t="warm"
		title="From the paperwork"
		value={1}
		meta="Step 2 of 2 · you may need to look these up"
	/>
	<Field
		label="Starting date"
		type="date"
		hint="When the loan began, for example the closing date."
		bind:value={started}
	/>
	<Field
		label="Start amount"
		type="money"
		placeholder="360,000"
		hint="What was borrowed, like 360000. Leave blank if you don't know yet."
		bind:value={amount}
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
		hint="Each scheduled payment, like 2216. You can use the preview below as a guide."
		bind:value={payment}
	/>
	<Select label="Frequency" options={['Monthly', 'Quarterly', 'Yearly']} bind:value={frequency} />
	<Tabs items={['Years', 'Months']} active={termUnit === 'years' ? 0 : 1} onpick={pickUnit} />
	<Field
		label={termUnit === 'years' ? 'Term in years' : 'Term in months'}
		placeholder={termUnit === 'years' ? '30' : '360'}
		hint="A 30-year mortgage is 360 months. Switch to months if you think in those."
		bind:value={term}
	/>
	{#if preview != null}
		<Note>
			A {termUnit === 'years' && term ? `${term}-year` : `${termMonths}-month`} loan at {rate || '0'}%
			on {amount || '0'} would be about {money(preview)}
			{frequency.toLowerCase()}. This is a guide — it does not fill in the payment for you.
		</Note>
	{/if}
	{#if problem}<Alert title="Check the paperwork" meta={problem} />{/if}
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<Btn t="warm" label={saving ? 'Saving…' : 'Save liability'} onclick={() => save(true)} disabled={saving} />
	<Btn primary={false} label="Save without this" onclick={() => save(false)} disabled={saving} />
	{#if !live}<Note>Not signed in: nothing is stored.</Note>{/if}
</Screen>
