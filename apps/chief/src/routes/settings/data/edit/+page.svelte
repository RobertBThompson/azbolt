<script>
	/**
	 * Bulk Edits — change existing records (Homepage spec §8.1).
	 *
	 * Pick what to change (assets, tasks, people or organizations) and which
	 * fields to show. Narrow the list by name or stage, select records, and
	 * either type in the grid (or one record at a time on a phone) or set
	 * one field on every selected record at once. Every change is staged
	 * and marked; nothing is saved until the review, which shows each
	 * record's old → new values and blocks anything that cannot be saved.
	 * Moving more than ten records in or out of Now asks one more yes.
	 *
	 * Each record is checked against the server just before it is written:
	 * one that changed since it was loaded is not overwritten, but left
	 * staged against what it is now. Saved changes go in the operation
	 * history, where they can be undone. No new records are made here.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank } from '$lib/kit';
	import Grid from '$lib/bulk/Grid.svelte';
	import RowEditor from '$lib/bulk/RowEditor.svelte';
	import { KINDS, kindOf, readValue, shown } from '$lib/bulk/fields.js';
	import { applyTo, cellNow, changesOf, changeWords, filtered, reviewOf, stageCell } from '$lib/bulk/edit.js';
	import { commitEdits, kindWithChoices, loadForEdit, reloadAll } from '$lib/bulk/io.js';
	import { bulkEdit as B } from '$lib/bulk/state.svelte.js';
	import { parseCsv } from '$lib/csv-import.js';
	import { status } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';
	import { onMount } from 'svelte';

	const live = $derived(status.source === 'live');
	const kind = $derived(kindWithChoices(kindOf(B.kind)));
	const stageKey = $derived(kind.fields.find((f) => f.stage)?.key ?? null);
	const HREF = /** @type {Record<string, string>} */ ({
		assets: '/records/assets/',
		tasks: '/work/tasks/',
		people: '/people/',
		organizations: '/organizations/'
	});

	/** The fields in view; the first four of a kind to start. */
	const shownKeys = $derived(B.fields.length && B.fields.every((k) => kind.fields.some((f) => f.key === k)) ? B.fields : kind.fields.slice(0, 4).map((f) => f.key));
	const columns = $derived(kind.fields.filter((f) => shownKeys.includes(f.key)));

	async function load() {
		B.loading = true;
		B.error = '';
		try {
			B.snaps = await loadForEdit(kindOf(B.kind));
			B.loadedFor = B.kind;
			B.edits = {};
			B.selected = [];
			B.step = 'edit';
			B.result = null;
			B.at = 0;
		} catch (e) {
			B.error = 'Could not load the records. Check the connection and try again.';
		} finally {
			B.loading = false;
		}
	}
	onMount(() => {
		if (!B.viewChosen && window.matchMedia('(max-width: 47.99rem)').matches) B.view = 'row';
		if (live && B.loadedFor !== B.kind && !B.loading) load();
	});

	/* ── Switching what is edited ── */
	let switchTo = $state('');
	/** @param {string} k */
	function pickKind(k) {
		if (k === B.kind) return;
		if (Object.keys(B.edits).length) {
			switchTo = k;
			return;
		}
		B.kind = k;
		B.fields = [];
		B.stage = '';
		load();
	}
	function switchAnyway() {
		const k = switchTo;
		switchTo = '';
		B.kind = k;
		B.fields = [];
		B.stage = '';
		load();
	}
	/** @param {string} key */
	function toggleField(key) {
		B.fields = shownKeys.includes(key) ? shownKeys.filter((k) => k !== key) : kind.fields.filter((f) => f.key === key || shownKeys.includes(f.key)).map((f) => f.key);
	}

	/* ── The list ── */
	const changes = $derived(changesOf(kind, B.snaps, B.edits));
	const review = $derived(reviewOf(changes));
	const list = $derived(
		filtered(B.snaps, { q: B.q, stage: B.stage, stageKey }).filter((s) => !B.onlyChanged || B.edits[s.id])
	);
	const selectedSet = $derived(new Set(B.selected));
	const hiddenSelected = $derived(B.selected.filter((id) => !list.some((s) => s.id === id)).length);

	const gridRows = $derived(
		list.map((s) => {
			const mine = B.edits[s.id] ?? {};
			/** @type {Record<string, string>} */
			const errors = {};
			for (const [k, t] of Object.entries(mine)) {
				const f = kind.fields.find((x) => x.key === k);
				const err = f ? readValue(f, t).error : '';
				if (err) errors[k] = err;
			}
			const n = Object.keys(mine).length;
			return {
				key: s.id,
				label: s.name,
				href: `${HREF[B.kind] ?? '/'}${s.id}`,
				cells: Object.fromEntries(kind.fields.map((f) => [f.key, cellNow(B.edits, s, f.key)])),
				changed: Object.fromEntries(Object.keys(mine).map((k) => [k, true])),
				errors,
				note: Object.keys(errors).length ? Object.values(errors)[0] : n ? `${n} changed` : '',
				tone: /** @type {'bad'|'warn'|''} */ (Object.keys(errors).length ? 'bad' : n ? 'warn' : '')
			};
		})
	);

	/** @param {string} id @param {string} field @param {string} text */
	function edit(id, field, text) {
		const s = B.snaps[id];
		if (!s) return;
		B.edits = stageCell(B.edits, s, field, text);
		if (!selectedSet.has(id)) B.selected = [...B.selected, id];
	}
	/** @param {string} id @param {boolean} on */
	function select(id, on) {
		B.selected = on ? [...new Set([...B.selected, id])] : B.selected.filter((x) => x !== id);
	}
	function selectShown() {
		B.selected = [...new Set([...B.selected, ...list.map((s) => s.id)])];
	}
	/** @param {number} r @param {number} c @param {string} text */
	function pasteBlock(r, c, text) {
		let edits = B.edits;
		const touched = new Set(B.selected);
		parseCsv(text).forEach((line, i) => {
			const s = list[r + i];
			if (!s) return;
			line.forEach((cell, j) => {
				const f = columns[c + j];
				if (f) edits = stageCell(edits, s, f.key, f.type === 'select' || f.type === 'ref' ? valueFor(f, cell) : cell);
			});
			touched.add(s.id);
		});
		B.edits = edits;
		B.selected = [...touched];
	}
	/**
	 * A pasted choice by its label or its value.
	 * @param {import('$lib/bulk/fields.js').Field} f @param {string} cell
	 */
	const valueFor = (f, cell) => f.options?.find((o) => o.value === cell || o.label.toLowerCase() === cell.trim().toLowerCase())?.value ?? cell;

	/** Fill down: the first selected record's value, on every selected record. @param {string} key */
	function fillDown(key) {
		const first = list.find((s) => selectedSet.has(s.id));
		if (!first || B.selected.length < 2) {
			say('Select two or more records first; the top one is copied down.');
			return;
		}
		B.edits = applyTo(B.edits, B.snaps, B.selected, key, cellNow(B.edits, first, key));
	}

	/* ── Set or clear one field on every selected record ── */
	let applyField = $state('');
	let applyText = $state('');
	// The field picker always names one of this kind's fields.
	$effect(() => {
		if (!kind.fields.some((f) => f.key === applyField)) {
			applyField = kind.fields[0]?.key ?? '';
			applyText = '';
		}
	});
	const applyCol = $derived(kind.fields.find((f) => f.key === (applyField || kind.fields[0]?.key)) ?? kind.fields[0]);
	/** @param {'set'|'clear'} how */
	function apply(how) {
		if (!B.selected.length) {
			say('Select records first.');
			return;
		}
		B.edits = applyTo(B.edits, B.snaps, B.selected, applyCol.key, how === 'clear' ? '' : applyText);
		say(`${how === 'clear' ? 'Cleared' : 'Set'} ${applyCol.label} on ${B.selected.length} ${B.selected.length === 1 ? 'record' : 'records'}. Not saved yet.`);
	}

	/* ── Review and save ── */
	const byRecord = $derived(
		Object.values(
			changes.reduce((acc, c) => {
				(acc[c.id] ??= { id: c.id, name: c.name, changes: [] }).changes.push(c);
				return acc;
			}, /** @type {Record<string, { id: string, name: string, changes: import('$lib/bulk/edit.js').Change[] }>} */ ({}))
		)
	);
	const canSave = $derived(review.count > 0 && !review.invalid.length && (!review.needsSecondYes || B.nowYes) && !B.busy);

	async function save() {
		if (!canSave) return;
		B.busy = 'Saving…';
		const k = kindOf(B.kind);
		const result = await commitEdits(kindWithChoices(k), B.snaps, B.edits, (done, of) => (B.busy = `Saving ${done} of ${of}…`));
		// Read the records again; changes that were not saved stay staged
		// against what each record is now.
		const keep = new Set([...result.stale.map((s) => s.id), ...result.failed.map((f) => f.id)]);
		const left = Object.fromEntries(Object.entries(B.edits).filter(([id]) => keep.has(id)));
		try {
			B.snaps = await loadForEdit(k);
		} catch {
			// keep the old snapshot; the next load refreshes it
		}
		/** @type {import('$lib/bulk/edit.js').Edits} */
		let edits = {};
		for (const [id, cells] of Object.entries(left)) {
			const s = B.snaps[id];
			if (s) for (const [f, t] of Object.entries(cells)) edits = stageCell(edits, s, f, t);
		}
		B.edits = edits;
		B.result = result;
		B.step = 'done';
		B.nowYes = false;
		B.busy = '';
		if (result.saved.length) await reloadAll();
	}
</script>

<svelte:head><title>Bulk edits · Chief</title></svelte:head>

<Screen back="/settings" backLabel="Back to Settings" nav={false} full>
	<h1 class="title">Bulk edits <span>Change existing records</span></h1>

	{#if !live}
		<Blank>Sign in to change your own records in bulk. The sample cannot be edited this way.</Blank>
	{:else}
		<section class="pane" aria-label="Bulk edits">
			<div class="bar">
				<div class="seg" role="radiogroup" aria-label="Records to change">
					{#each KINDS as k (k.key)}
						<button type="button" role="radio" aria-checked={B.kind === k.key} onclick={() => pickKind(k.key)}>{k.label}</button>
					{/each}
				</div>
				{#if switchTo}
					<div class="warn" role="alert">
						{Object.keys(B.edits).length} records have changes not saved. Switching drops them.
						<button type="button" onclick={switchAnyway}>Drop them and switch</button>
						<button type="button" class="link" onclick={() => (switchTo = '')}>Stay</button>
					</div>
				{/if}
				<div class="chips" aria-label="Fields to show">
					<span class="lbl">Fields</span>
					{#each kind.fields as f (f.key)}
						<button type="button" aria-pressed={shownKeys.includes(f.key)} onclick={() => toggleField(f.key)}>{f.label}</button>
					{/each}
				</div>
			</div>

			{#if B.loading}
				<p class="fine pad">Loading your {kind.label.toLowerCase()}…</p>
			{:else if B.error}
				<p class="fine pad bad">{B.error} <button type="button" class="link" onclick={load}>Try again</button></p>
			{:else if B.step === 'review'}
				<div class="pad review">
					<h2>Review {review.count} {review.count === 1 ? 'change' : 'changes'} on {review.records} {review.records === 1 ? kind.noun : kind.label.toLowerCase()}</h2>
					{#if review.invalid.length}
						<p class="bad">{review.invalid.length} {review.invalid.length === 1 ? 'change cannot' : 'changes cannot'} be saved. Fix or undo them first.</p>
					{/if}
					<ul class="changes">
						{#each byRecord as r (r.id)}
							<li>
								<strong>{r.name}</strong>
								{#each r.changes as c (c.field.key)}
									<span class:bad={!!c.error}>{c.field.label}: {changeWords(c)}{c.error ? ` — ${c.error}` : ''}</span>
								{/each}
							</li>
						{/each}
					</ul>
					{#if review.needsSecondYes}
						<label class="yes">
							<input type="checkbox" bind:checked={B.nowYes} />
							Yes, move {review.nowMoves} {kind.label.toLowerCase()} in or out of Now.
						</label>
					{/if}
					<div class="acts">
						<button type="button" class="go" disabled={!canSave} onclick={save}>{B.busy || `Save ${review.count} ${review.count === 1 ? 'change' : 'changes'}`}</button>
						<button type="button" onclick={() => (B.step = 'edit')} disabled={!!B.busy}>Back to editing</button>
					</div>
				</div>
			{:else}
				{#if B.step === 'done' && B.result}
					<div class="pad done" role="status">
						<p><strong>Saved {B.result.saved.length} {B.result.saved.length === 1 ? kind.noun : kind.label.toLowerCase()}.</strong> <a href="/settings/data/history">Operation history ›</a></p>
						{#if B.result.stale.length}
							<p class="warnt">
								{B.result.stale.length} changed since you loaded them, so they were not saved: {B.result.stale.map((s) => s.name).join(', ')}. Your edits are still staged against what they are now; review them again.
							</p>
						{/if}
						{#if B.result.failed.length}
							<p class="bad">{B.result.failed.length} could not be saved: {B.result.failed.map((f) => `${f.name} (${f.message})`).join('; ')}</p>
						{/if}
					</div>
				{/if}

				<div class="tools pad">
					<input type="search" bind:value={B.q} placeholder="Find by name" aria-label="Find {kind.label.toLowerCase()} by name" />
					{#if stageKey}
						<select bind:value={B.stage} aria-label="Stage">
							<option value="">Any stage</option>
							{#each kind.fields.find((f) => f.stage)?.options ?? [] as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
						</select>
					{/if}
					<label class="chk"><input type="checkbox" bind:checked={B.onlyChanged} /> Only changed</label>
					<div class="seg small" role="radiogroup" aria-label="View">
						<button type="button" role="radio" aria-checked={B.view === 'grid'} onclick={() => ((B.view = 'grid'), (B.viewChosen = true))}>Grid</button>
						<button type="button" role="radio" aria-checked={B.view === 'row'} onclick={() => ((B.view = 'row'), (B.viewChosen = true))}>One at a time</button>
					</div>
				</div>

				<div class="selbar pad">
					<span><strong>{B.selected.length}</strong> selected{hiddenSelected ? ` (${hiddenSelected} not in this list)` : ''} · {list.length} shown</span>
					<button type="button" class="link" onclick={selectShown}>Select all {list.length} shown</button>
					{#if B.selected.length}<button type="button" class="link" onclick={() => (B.selected = [])}>Clear selection</button>{/if}
				</div>

				<div class="apply pad" aria-label="Set one field on every selected record">
					<select bind:value={applyField} aria-label="Field to set">
						{#each kind.fields as f (f.key)}<option value={f.key}>{f.label}</option>{/each}
					</select>
					{#if applyCol.type === 'select' || applyCol.type === 'ref'}
						<select bind:value={applyText} aria-label="New {applyCol.label}">
							<option value="">Choose…</option>
							{#each applyCol.options ?? [] as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
						</select>
					{:else}
						<input type={applyCol.type === 'date' ? 'date' : 'text'} bind:value={applyText} placeholder="New {applyCol.label.toLowerCase()}" aria-label="New {applyCol.label}" />
					{/if}
					<button type="button" onclick={() => apply('set')} disabled={!applyText.trim() || !B.selected.length} title={B.selected.length ? '' : 'Tick at least one record first'}>Set on selected</button>
					{#if !applyCol.required}<button type="button" onclick={() => apply('clear')}>Clear on selected</button>{/if}
				</div>

				<div class="pad">
					{#if B.view === 'grid'}
						<Grid
							{columns}
							rows={gridRows}
							labelHeader={kind.noun[0].toUpperCase() + kind.noun.slice(1)}
							caption="{kind.label} to edit"
							selectable
							selected={B.selected}
							onselect={select}
							onedit={edit}
							onpaste={pasteBlock}
							onfill={fillDown}
						/>
					{:else}
						<RowEditor
							{columns}
							row={gridRows[Math.min(B.at, gridRows.length - 1)] ?? null}
							at={Math.min(B.at, Math.max(0, gridRows.length - 1))}
							count={gridRows.length}
							onedit={edit}
							onmove={(to) => (B.at = to)}
							selectable
							selected={selectedSet.has(gridRows[B.at]?.key ?? '')}
							onselect={select}
						/>
					{/if}
				</div>

				<div class="foot">
					<span>
						{#if review.count}
							<strong>{review.count}</strong> {review.count === 1 ? 'change' : 'changes'} on {review.records}
							{review.records === 1 ? 'record' : 'records'}, not saved{review.invalid.length ? ` · ${review.invalid.length} with problems` : ''}
						{:else}
							No changes yet
						{/if}
					</span>
					{#if review.count}<button type="button" class="link" onclick={() => (B.edits = {})}>Undo all</button>{/if}
					<button type="button" class="go" disabled={!review.count} onclick={() => (B.step = 'review')}>Review changes</button>
				</div>
			{/if}
		</section>
		<p class="fine out">Saved changes are kept in the <a href="/settings/data/history">operation history</a>, where they can be undone.</p>
	{/if}
</Screen>

<style>
	.title {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 10px;
		margin: 0 2px;
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 800;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.title span {
		font-family: inherit;
		font-size: 14px;
		font-weight: 600;
		color: var(--on-field-2);
	}
	.pane {
		display: flex;
		flex-direction: column;
		border-radius: 18px;
		background: #fcfbff;
		color: var(--ink);
		box-shadow: 0 20px 44px -26px rgba(8, 4, 36, 0.95);
		overflow: hidden;
	}
	.bar {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px 14px;
		background: #f1eef9;
		border-bottom: 1px solid #e4dff2;
	}
	.pad {
		padding: 10px 14px;
	}
	.seg {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.seg button,
	.chips button,
	.apply button,
	.acts button,
	.warn button:not(.link) {
		min-height: 34px;
		padding: 0 11px;
		border: 1px solid #dcd5f0;
		border-radius: 9px;
		background: #ffffff;
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}
	.seg button[aria-checked='true'],
	.chips button[aria-pressed='true'] {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.seg.small button {
		min-height: 30px;
		font-size: 12.5px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
	}
	.chips button {
		min-height: 28px;
		font-size: 12.5px;
	}
	.lbl {
		margin-right: 4px;
		font-size: 11.5px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #6a6191;
	}
	.warn {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		padding: 8px 10px;
		border-radius: 10px;
		background: #fff1d9;
		font-size: 13.5px;
	}
	.tools,
	.selbar,
	.apply {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.tools {
		border-bottom: 1px solid #ece8f5;
	}
	.tools input[type='search'] {
		flex: 1 1 12rem;
		min-height: 38px;
		padding: 0 10px;
		border: 1.5px solid #d9d3ee;
		border-radius: 10px;
		font: inherit;
		font-size: 16px;
	}
	.tools select,
	.apply select,
	.apply input {
		min-height: 36px;
		padding: 0 8px;
		border: 1px solid #d9d3ee;
		border-radius: 9px;
		background: #ffffff;
		font: inherit;
		font-size: 14px;
		color: var(--ink);
	}
	.chk {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-2);
	}
	.selbar {
		font-size: 13px;
		color: var(--ink-3);
		padding-bottom: 0;
	}
	.apply {
		padding-top: 6px;
		padding-bottom: 0;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.foot {
		position: sticky;
		bottom: 0;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		padding: 10px 14px;
		background: #f1eef9;
		border-top: 1px solid #e4dff2;
		font-size: 13.5px;
	}
	.foot > span {
		flex: 1;
		min-width: 12rem;
	}
	.acts .go,
	.go {
		min-height: 38px;
		padding: 0 16px;
		border: 0;
		border-radius: 10px;
		background: #221a4d;
		font: inherit;
		font-size: 14px;
		font-weight: 800;
		color: #ffffff;
		cursor: pointer;
	}
	.acts .go:disabled,
	.go:disabled {
		background: #e2ddf0;
		color: var(--ink-3);
		cursor: default;
	}
	.review h2 {
		margin: 0 0 8px;
		font-size: 16px;
	}
	.changes {
		list-style: none;
		margin: 0 0 10px;
		padding: 0;
		max-height: 50vh;
		overflow: auto;
	}
	.changes li {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 7px 0;
		border-top: 1px solid #ece8f5;
		font-size: 13.5px;
	}
	.changes span {
		color: var(--ink-2);
	}
	.yes {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 6px 0 10px;
		padding: 8px 10px;
		border-radius: 10px;
		background: #fff1d9;
		font-size: 14px;
		font-weight: 700;
	}
	.yes input {
		width: 20px;
		height: 20px;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.done {
		display: flex;
		flex-direction: column;
		gap: 4px;
		background: #effaf3;
		border-bottom: 1px solid #d6efe0;
		font-size: 13.5px;
	}
	.done p {
		margin: 0;
	}
	.done a,
	.out a {
		font-weight: 700;
		color: var(--tone-cool);
	}
	.fine {
		margin: 0;
		font-size: 13px;
		color: var(--ink-3);
	}
	.out {
		margin: 0 4px;
		color: var(--on-field-2);
	}
	.out a {
		color: #ffe2b8;
	}
	.bad {
		color: var(--tone-alert);
	}
	.warnt {
		color: var(--tone-clay);
	}
	button:focus-visible,
	input:focus-visible,
	select:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
