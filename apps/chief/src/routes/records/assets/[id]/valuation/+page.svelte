<script>
	/**
	 * Assets — valuation.
	 * Every asset carries a value, because net worth is worked out from
	 * them. This is where that number comes from and how old it is.
	 *
	 * A new valuation is a new dated row, never an edit of the old one,
	 * so the history stays (decision 4). Signed in, it is stored in cents.
	 *
	 * It is a log (wave 14): each line has the value, the day, why it
	 * changed and, when a task caused it, that task and who did it. The
	 * current value is the latest line. A lower line is a re-score.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Stats, Row, Btn, Alert, ConfirmDelete, Field, Note, Seg } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { currentBook, events, isMoneyUnit, money, parseAmount, short, valueModeOf, valueWithUnit } from '$lib/assets.js';
	import { causeLine, changeLabel, changedBy, parseEffect, valueLog } from '$lib/valuelog.js';
	import { status } from '$lib/state.svelte.js';
	import { addValuation, listFor, removeValuation } from '$lib/live.js';
	import { formatDay } from '$lib/dates.js';

	const id = $derived($page.params.id ?? '');
	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const a = $derived(data.asset);

	let amount = $state('');
	let reason = $state('');
	/** A figure in the asset's own unit: dollars, or tokens (wave 13). */
	const shown = (/** @type {number} */ n) => (isMoneyUnit(a) ? money(n) : valueWithUnit({ unit: a.unit, value: n }));
	// 0: Set to a new value. 1: Change by a signed amount (+1, −2).
	let mode = $state(0);
	const delta = $derived(mode === 1 ? parseEffect(amount) : null);
	const preview = $derived(
		mode === 1 && typeof delta === 'number' && !Number.isNaN(delta) && delta !== 0
			? `${shown(a.value ?? 0)} → ${shown(changedBy(a.value, delta))}`
			: ''
	);
	let problem = $state('');
	let saving = $state(false);
	/** @type {Record<string, any>[]} */
	let rows = $state([]);
	let deleting = $state('');
	$effect(() => {
		status.version;
		if (status.source === 'live' && id) listFor('valuations', 'asset', id).then((list) => (rows = list));
	});
	const log = $derived(valueLog(rows));
	const orgs = $derived(currentBook().orgs);
	async function drop(/** @type {string} */ rowId, /** @type {string|null} */ task) {
		if (deleting) return;
		deleting = rowId;
		const ok = await removeValuation(rowId, task);
		deleting = '';
		if (ok) rows = rows.filter((r) => r.id !== rowId);
	}
	/** @param {string} day */
	const when = (day) => formatDay(day);

	async function save() {
		/** @type {{ ok: true, value: number } | { ok: false, reason: string }} */
		let v;
		if (mode === 1) {
			// Change by: a signed amount on top of the current value.
			v =
				typeof delta === 'number' && !Number.isNaN(delta) && delta !== 0
					? { ok: true, value: changedBy(a.value, delta) }
					: { ok: false, reason: 'Use a number that is not zero, like +1 or -2.' };
		} else {
			// A re-score can go to nothing; the plain amount check refuses zero.
			const zero = /^\$?0+(\.0*)?$/.test(amount.trim());
			v = zero ? { ok: true, value: 0 } : parseAmount(amount);
		}
		if (!v.ok) {
			problem = v.reason;
			return;
		}
		problem = '';
		saving = true;
		if (await addValuation(id, v.value, reason.trim())) {
			amount = '';
			reason = '';
			goto(returnTo($page.url, `/records/assets/${id}`));
		}
		saving = false;
	}

	const reviews = $derived(events(id).filter((e) => e.type === 'Re-valued'));
	const stale = $derived(a.valuedDaysAgo !== null && a.valuedDaysAgo > 365);
</script>

<svelte:head><title>Valuation · Chief</title></svelte:head>

<Screen back="/records/assets/{id}" backLabel="Back to {a.name}" nav={false}>
	<PageHead eyebrow={a.name} title="Valuation" />
	{#if a.value === null}
		<Alert title="No value recorded" meta="It is left out of net worth until it has one." />
	{:else if stale}
		<Alert
			title="This valuation is over a year old"
			meta="Net worth is still counting it as it was."
		/>
	{/if}
	<Stats
		items={[
			[isMoneyUnit(a) ? short(a.value) : valueWithUnit(a), 'Value'],
			[reviews[0]?.when ?? '—', 'Reviewed'],
			[String(reviews.length), reviews.length === 1 ? 'Review' : 'Reviews']
		]}
	/>
	{#if status.source === 'live' && log.length}
		{#each log as r (r.id)}
			<div class="val">
				<Row
					t="warm"
					href={r.task ? `/work/tasks/${r.task}` : undefined}
					title={shown(r.value)}
					meta={(r.change !== null && r.change !== 0 ? `${changeLabel(r.change, a)} · ` : '') + causeLine(r, orgs)}
					trailing={when(r.day)}
				/>
				<ConfirmDelete
					label="Delete this line"
					title="Delete this line of the log?"
					meta="The next most recent one, if any, becomes the asset's value."
					busy={deleting === r.id}
					onconfirm={() => drop(r.id, r.task)}
				/>
			</div>
		{/each}
	{/if}
	<!-- Signed in, the log above is the history; the sample has only these. -->
	{#if status.source !== 'live'}
		{#each reviews as r (r.key)}
			<Row t="warm" title={r.detail} meta="Re-valued" trailing={r.when} />
		{/each}
	{/if}
	{#if valueModeOf(a) === 'parts'}
		<Note>This asset is the sum of its parts. Value the parts instead; a figure here would not be counted.</Note>
	{:else if status.source === 'live'}
		<Seg
			t="warm"
			a="Set to"
			b="Change by ±"
			bind:active={mode}
			onpick={() => {
				amount = '';
				problem = '';
			}}
		/>
		<form
			class="new"
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			{#if mode === 1}
				<Field
					label="Change by"
					placeholder={isMoneyUnit(a) ? '-5,000' : '+1'}
					hint={preview || `A signed amount in ${isMoneyUnit(a) ? 'dollars' : a.unit}, like +1 or -2. It never goes below 0.`}
					bind:value={amount}
				/>
			{:else if isMoneyUnit(a)}
				<Field label="New value" type="money" placeholder="485,000" hint="What it is worth today, like 485000." bind:value={amount} />
			{:else}
				<Field label="New value in {a.unit}" placeholder="6" hint="Counted in {a.unit}, never in money totals." bind:value={amount} />
			{/if}
			<Field label="Why it changed (optional)" placeholder="Re-scored after the weekly look around" hint="It goes in the log with the new value. A lower value is a re-score." bind:value={reason} />
			{#if problem}<Alert title="Check the value" meta={problem} />{/if}
			{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={saving ? 'Saving…' : 'Update valuation'}
				disabled={saving || !amount.trim()}
			/>
		</form>
	{:else}
		<Btn t="warm" label="Update valuation" />
		<Note>Sign in to record a valuation.</Note>
	{/if}
</Screen>

<style>
	.new {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.val { display: flex; flex-direction: column; gap: 8px; }
</style>
