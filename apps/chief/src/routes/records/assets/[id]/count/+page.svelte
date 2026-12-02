<script>
	/**
	 * Assets — count it in its own unit (stakes and sight, step 4).
	 *
	 * Robert, 2 Dec: metrics that "speak to each other in math". So an
	 * asset can be counted in tokens, points or hours, with what one is
	 * worth in dollars. The count is how it is seen day to day; count ×
	 * rate is its value, which adds up with everything else.
	 *
	 * Three questions: what one is called, what one is worth, and how
	 * many there are now. It reads back as a sentence before saving.
	 * Saving writes a value from the count when there is a rate, and when
	 * the count or the rate changed, so the history says why the value
	 * moved. With no rate it is only a count, and the value stays as
	 * given in dollars.
	 *
	 * Stopping leaves the value as it is.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note, PageHead } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { ASSETS, isMoneyCategory, money, ownBook } from '$lib/assets.js';
	import { reopenBook } from '$lib/book.svelte.js';
	import { addValuation, updateAsset } from '$lib/pb.js';
	import { countLine, plural, rateLine, readCount, readRate, worthOf } from '$lib/counts.js';
	import { today } from '$lib/today.js';

	const own = ownBook();
	const id = $page.params.id ?? '';
	const a = ASSETS[id];
	const back = `/records/assets/${id}`;
	const isMoney = isMoneyCategory(a.category);
	const was = !!a.countUnit;

	let unit = $state(a.countUnit ?? '');
	let rateText = $state(a.rate ? String(a.rate / 100) : '');
	let countText = $state(was ? String(a.count ?? 0) : '');

	const name = $derived(unit.trim());
	const rate = $derived(rateText.trim() === '' ? 0 : readRate(rateText));
	const count = $derived(readCount(countText));
	const worth = $derived(rate && count !== null ? worthOf(count, rate) : null);

	const problem = $derived(
		!name
			? ''
			: rate === null
				? 'What one is worth has to be an amount, like 100 or 0.25.'
				: countText.trim() === ''
					? ''
					: count === null
						? 'How many has to be a number, zero or more, like 5 or 2.5.'
						: ''
	);
	const ready = $derived(!!name && rate !== null && count !== null && !problem);

	const sentence = $derived(
		!ready || count === null
			? ''
			: rate
				? `${countLine(count, name)} at ${rateLine(rate, name)}: ${money(worth)}.`
				: `${countLine(count, name)}. With no rate, its value stays as given in dollars${a.value === null ? '' : ` (${money(a.value)})`}.`
	);

	let busy = $state(false);
	let fault = $state('');

	async function save() {
		if (!ready || busy || count === null || rate === null) return;
		busy = true;
		fault = '';
		try {
			await updateAsset(id, { count_unit: name, rate, quantity: count });
			const rateChanged = rate !== (a.rate ?? 0);
			const moved =
				!was || rateChanged || count !== a.count || name !== a.countUnit || worth !== a.value;
			if (rate && worth !== null && moved) {
				const note = !was
					? `Counted in ${plural(name, 2)}`
					: rateChanged
						? `Rate now ${rateLine(rate, name)}`
						: '';
				await addValuation(id, worth, today(), note, { count, unit: name });
			}
			await reopenBook();
			await goto(back, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}

	async function stop() {
		busy = true;
		fault = '';
		try {
			await updateAsset(id, { count_unit: '', rate: 0 });
			await reopenBook();
			await goto(back, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Count it · {a.name} · Chief</title></svelte:head>

<Screen {back} nav={false}>
	<PageHead
		eyebrow={a.name}
		title={was ? 'Its count and rate' : 'Count it in its own unit'}
		meta="Tokens, points, hours: whatever it is counted in day to day, with what one is worth, so it adds up in dollars with everything else."
	/>
	{#if isMoney}
		<Note>A money account is counted in dollars already.</Note>
	{:else if !own}
		<Note>Sign in to count your own assets. These are samples.</Note>
	{:else}
		<form
			class="form"
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<Field label="What is one called" placeholder="token, point, hour" bind:value={unit} />
			<Field
				label="What one is worth, in dollars"
				type="money"
				placeholder="Optional, like 100"
				bind:value={rateText}
			/>
			<Field
				label={name ? `How many ${plural(name, 2)} there are now` : 'How many there are now'}
				type="money"
				placeholder="5"
				bind:value={countText}
			/>
			{#if sentence}<p class="say">{sentence}</p>{/if}
			{#if problem}<Alert title="Not like that" meta={problem} />{/if}
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={busy ? 'Saving…' : was ? 'Save the count' : 'Count it'}
				disabled={!ready || busy}
			/>
		</form>
		{#if was}
			<Btn primary={false} label="Stop counting it" onclick={stop} disabled={busy} />
			<Note>Stopping keeps its value as it is, in dollars. The counts already recorded stay.</Note>
		{/if}
	{/if}
</Screen>

<style>
	.form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.say {
		margin: 0;
		padding: 11px 14px;
		border-radius: var(--r-md);
		background: var(--glass);
		border: 1px solid var(--glass-line);
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 600;
		line-height: 1.35;
		color: var(--ink);
	}
</style>
