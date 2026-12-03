<script>
	/**
	 * A task's effect on its asset (wave 14).
	 *
	 * A task can carry an expected effect on the asset it is tied to, in
	 * that asset's own unit: "+1 token" for Household Goodwill. Once the
	 * task is done, one tap writes it to the asset's value log, credited
	 * to the endeavor's organization, with the contribution marked as the
	 * done-by organization. Nothing is written without that tap.
	 */
	import { Alert, Btn, Field, Note, Row } from '$lib/kit';
	import { assetOf, currentBook } from '$lib/assets.js';
	import { dropEffect, recordEffect, saveTask } from '$lib/live.js';
	import { changeLabel, parseEffect, pendingEffect } from '$lib/valuelog.js';
	import { status, work } from '$lib/state.svelte.js';
	import { taskOrg } from '$lib/tasks.js';

	/** @type {{ id: string, task: import('$lib/tasks.js').Task, live: boolean, mode: 'confirm'|'edit' }} */
	let { id, task, live, mode } = $props();

	const book = $derived(currentBook());
	const asset = $derived(assetOf(task.asset, book));
	const pending = $derived(pendingEffect(task, book));
	const skipped = $derived(task.effectSkipped ? pendingEffect(task, book, true) : null);
	const orgs = $derived(book.orgs);
	const creditName = $derived(orgs[taskOrg(task, work.endeavors) ?? '']?.name ?? '');
	const doerName = $derived(task.doneBy ? (orgs[task.doneBy]?.name ?? '') : '');

	let effectText = $state('');
	let problem = $state('');
	let busy = $state(false);
	$effect(() => {
		effectText = task.effect ? String(task.effect > 0 ? `+${task.effect}` : task.effect) : '';
	});

	async function save() {
		problem = '';
		const n = parseEffect(effectText);
		if (Number.isNaN(n)) return void (problem = 'Use a number, like +1 or -2.');
		busy = true;
		await saveTask(id, { ...task, effect: n, effectDone: false, effectSkipped: false });
		busy = false;
	}
	async function record() {
		busy = true;
		await recordEffect(id);
		busy = false;
	}
	async function leaveOut() {
		busy = true;
		await dropEffect(id);
		busy = false;
	}
</script>

{#if asset}
	{#if mode === 'confirm' && pending}
		<div class="confirm" role="group" aria-label="Record the effect">
			<p class="line">
				Record <strong>{pending.label}</strong> on {pending.name}?
			</p>
			<p class="sub">
				{pending.from} → {pending.to}{creditName ? ` · credited to ${creditName}` : ''}{doerName && doerName !== creditName ? ` · by ${doerName}` : ''}
			</p>
			{#if live}
				<Btn t="warm" label={busy ? 'Saving…' : `Record ${pending.label}`} onclick={record} disabled={busy} />
				<Btn primary={false} label="Leave it out" onclick={leaveOut} disabled={busy} />
			{:else}
				<Note>Sign in to record it.</Note>
			{/if}
		</div>
	{:else if mode === 'confirm' && skipped}
		<div class="confirm left" role="group" aria-label="Effect left out">
			<p class="sub">Left out of {skipped.name}'s log. The task still expects {skipped.label}.</p>
			{#if live}
				<Btn primary={false} label={busy ? 'Saving…' : `Record ${skipped.label} after all`} onclick={record} disabled={busy} />
			{/if}
		</div>
	{:else if mode === 'confirm' && task.effect && task.effectDone}
		<Row t="warm" href="/records/assets/{task.asset}/valuation" title="Recorded {changeLabel(task.effect, asset)}" meta="On {asset.name} · in its value log" trailing="›" />
	{/if}
	{#if live && mode === 'edit'}
		<Field
			label="Expected effect on {asset.name}"
			placeholder="+1"
			hint="Optional. In {asset.unit && asset.unit !== 'usd' ? asset.unit : 'dollars'}, like +1 or -2. When the task is done you can record it in the asset's value log."
			bind:value={effectText}
		/>
		{#if problem}<Alert title="Check the effect" meta={problem} />{/if}
		<Btn primary={false} label="Save expected effect" onclick={save} disabled={busy} />
	{/if}
{/if}
{#if status.error && pending && mode === 'confirm'}<Alert title="Could not record" meta={status.error} />{/if}

<style>
	.confirm {
		display: grid;
		gap: 8px;
		padding: 14px;
		border-radius: var(--r-card, 16px);
		background: var(--glass-dim, rgba(255, 255, 255, 0.08));
	}
	.line {
		margin: 0;
		font-size: 17px;
	}
	.sub {
		margin: 0;
		font-size: 14px;
		opacity: 0.8;
	}
</style>
