<script>
	/**
	 * Assets — valuation.
	 *
	 * What the asset is worth and how old that figure is. A new figure
	 * is added with its date and never written over the old one: what
	 * was believed a year ago stays on the record as what was believed.
	 *
	 * An asset counted in its own unit at a rate (step 4) is updated by
	 * its count: "How many tokens now?", and the value follows at the
	 * rate. The count is kept with the value, so the history reads
	 * "5 tokens, then 6".
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Stats, Row, Btn, Alert, Field, Note, Delete } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import {
		ASSETS,
		dollars,
		events,
		isMoneyCategory,
		money,
		ownBook,
		short,
		staleAfter
	} from '$lib/assets.js';
	import { readAmount } from '$lib/amount.js';
	import { reopenBook } from '$lib/book.svelte.js';
	import { addValuation, destroy, updateAsset, updateTask } from '$lib/pb.js';
	import { load as loadWork } from '$lib/work.svelte.js';
	import { countLine, isRated, plural, rateLine, readCount, worthOf } from '$lib/counts.js';
	import { today } from '$lib/today.js';

	const own = ownBook();
	const id = $derived($page.params.id ?? '');
	const a = $derived.by(() => {
		void reads;
		return ASSETS[id];
	});
	/* The book is replaced in place when it is read again; counting the
	   reads is what makes this screen follow. */
	let reads = $state(0);
	let fixing = $state(false);
	const reviews = $derived.by(() => {
		void reads;
		return events(id).filter((e) => e.type === 'Re-valued');
	});

	/* A task's rise taken off again: the task stays done, and its rise
	   reads "not added" (step 5). */
	/** @param {{ collection: string, id: string, task?: string }} ref */
	async function removeValue(ref) {
		await destroy(ref.collection, ref.id);
		if (ref.task) {
			await updateTask(ref.task, { rise: 'Declined' });
			await loadWork();
		}
		await reopenBook();
		reads += 1;
	}
	/* A money account's value is its balance, read off the bank or the
	   chain. Same record, its own words. */
	const isMoney = $derived(isMoneyCategory(a.category));
	const stale = $derived(a.valuedDaysAgo !== null && a.valuedDaysAgo > staleAfter(a.category));

	let adding = $state($page.url.searchParams.has('update'));
	let value = $state('');
	/* Counted at a rate: the count is asked, and the value follows. */
	const rated = $derived(isRated(a));
	const unit = $derived(a.countUnit ?? '');
	let countText = $state(String(ASSETS[$page.params.id ?? '']?.count ?? ''));
	const count = $derived(readCount(countText));
	const byCount = $derived(rated && count !== null ? worthOf(count, a.rate ?? 0) : null);
	let day = $state(today());
	let note = $state('');
	let busy = $state(false);
	let fault = $state('');

	const amount = $derived(readAmount(value));
	/** @type {[string, string][]} */
	const stats = $derived([
		[a.value === null ? '—' : short(a.value), isMoney ? 'Balance' : 'Value'],
		a.countUnit
			? [countLine(a.count ?? 0, unit), rated ? rateLine(a.rate ?? 0, unit) : 'No rate yet']
			: [reviews[0]?.when ?? '—', isMoney ? 'Read' : 'Reviewed'],
		a.countUnit
			? [reviews[0]?.when ?? '—', 'Reviewed']
			: [
					String(reviews.length),
					isMoney
						? reviews.length === 1
							? 'Reading'
							: 'Readings'
						: reviews.length === 1
							? 'Review'
							: 'Reviews'
				]
	]);

	const ready = $derived(
		(rated ? count !== null : amount !== null) && day !== '' && day <= today()
	);

	/** @param {SubmitEvent} e */
	async function save(e) {
		e.preventDefault();
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			if (rated && count !== null && byCount !== null) {
				await addValuation(id, byCount, day, note, { count, unit });
				await updateAsset(id, { quantity: count });
			} else if (amount !== null) {
				await addValuation(id, dollars(amount), day, note);
			}
			await reopenBook();
			await goto(`/records/assets/${id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>{isMoney ? 'Balance' : 'Valuation'} · Chief</title></svelte:head>

<Screen back="/records/assets/{id}" nav={false}>
	<PageHead eyebrow={a.name} title={isMoney ? 'Balance' : 'Valuation'} />
	{#if a.value === null}
		<Alert
			title={isMoney ? 'No balance read yet' : 'No value recorded'}
			meta="It is left out of net worth until it has one."
		/>
	{:else if stale}
		<Alert
			title={isMoney ? 'This balance is getting old' : 'This figure is getting old'}
			meta="Net worth is still counting it as it was."
		/>
	{/if}
	<Stats items={stats} />

	{#if adding}
		<form onsubmit={save}>
			{#if rated}
				<Field
					label="How many {plural(unit, 2)} now"
					type="money"
					bind:value={countText}
					required
				/>
				{#if byCount !== null}
					<p class="say">
						{countLine(count ?? 0, unit)} at {rateLine(a.rate ?? 0, unit)}: {money(byCount)}
					</p>
				{:else if countText.trim() !== ''}
					<Note>That is not a count. Use a number, zero or more, like 6 or 2.5.</Note>
				{/if}
			{:else}
				<Field label={isMoney ? 'Balance' : 'What it is worth'} type="money" bind:value required />
			{/if}
			<Field label="As of" type="date" bind:value={day} required />
			<Field
				label="Where the figure came from"
				placeholder={isMoney ? 'Optional — for example: the bank app' : 'Optional'}
				bind:value={note}
			/>
			{#if !rated && value.trim() !== '' && amount === null}
				<Note>That is not an amount. Use figures, like 24,500.</Note>
			{:else if day > today()}
				<Note>A value cannot be dated in the future.</Note>
			{/if}
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={busy ? 'Saving…' : isMoney ? 'Save balance' : rated ? 'Save count' : 'Save value'}
				disabled={!ready || busy}
			/>
			<Btn primary={false} label="Cancel" onclick={() => (adding = false)} />
		</form>
	{:else}
		{#each reviews as r, i (r.ref?.id ?? i)}
			<Row
				t="warm"
				title={r.detail}
				meta={isMoney ? 'Balance read' : 'Re-valued'}
				trailing={r.when}
			/>
			{#if fixing && r.ref}
				<Delete
					what="this value"
					warn={(r.ref?.task
						? 'It came from a task; the task stays done and its rise reads not added. '
						: '') +
						(i === 0 && reviews.length > 1
							? 'The value before it becomes the current one.'
							: i === 0
								? 'The asset is left with no value, and out of the totals until it has one.'
								: 'It is an earlier value; the current one does not change.')}
					label="Delete the value above"
					ondelete={() => removeValue(/** @type {NonNullable<typeof r.ref>} */ (r.ref))}
				/>
			{/if}
		{/each}
		{#if own}
			<Btn
				t="warm"
				label={isMoney
					? 'Update balance'
					: rated
						? `Update the ${plural(unit, 2)}`
						: a.value === null
							? 'Give it a value'
							: 'Update value'}
				onclick={() => {
					countText = a.countUnit ? String(a.count ?? 0) : '';
					adding = true;
				}}
			/>
			{#if !isMoney}
				<Btn
					primary={false}
					href="/records/assets/{id}/count"
					label={a.countUnit ? 'Change its count or rate' : 'Count it in tokens, points or hours'}
				/>
			{/if}
			{#if reviews.some((r) => r.ref)}
				<Btn
					primary={false}
					label={fixing ? 'Done' : isMoney ? 'Delete a reading' : 'Delete a value'}
					onclick={() => (fixing = !fixing)}
				/>
			{/if}
		{:else}
			<Btn t="warm" label="Update valuation" soon />
		{/if}
	{/if}
</Screen>

<style>
	form {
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
		color: var(--ink);
	}
</style>
