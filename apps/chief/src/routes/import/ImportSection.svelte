<script>
	/** TEMPORARY — one collection's template, upload, preview and import. */
	import { Expander, Btn, Note, Alert } from '$lib/kit';
	import { templateCsv, rowMessage } from '$lib/csv-import.js';
	import { importText, previewText, readFileText } from '$lib/bulk-import.js';

	/** @type {{ spec: import('$lib/csv-import.js').Spec, skipExisting: boolean }} */
	let { spec, skipExisting } = $props();

	const SHOWN = 200;
	let withHelp = $state(true);
	let withExample = $state(true);
	let fileName = $state('');
	let text = $state('');
	let busy = $state(false);
	let problem = $state('');
	let built = $state(/** @type {import('$lib/csv-import.js').Built|null} */ (null));
	let result = $state(/** @type {import('$lib/csv-import.js').RunResult|null} */ (null));
	let onlyProblems = $state(false);

	const ready = $derived(built ? built.rows.filter((r) => r.status === 'ok').length : 0);
	const bad = $derived(built ? built.rows.filter((r) => r.status === 'error').length : 0);
	const dup = $derived(built ? built.rows.filter((r) => r.status === 'duplicate').length : 0);
	const shown = $derived(built ? built.rows.filter((r) => !onlyProblems || r.status !== 'ok') : []);
	const shownCols = $derived(
		built ? built.headers.map((h, i) => ({ h, i, col: built?.match.cols[i] ?? null })).filter((c) => c.col) : []
	);

	function download() {
		const blob = new Blob(['\uFEFF' + templateCsv(spec, { help: withHelp, example: withExample })], { type: 'text/csv;charset=utf-8' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `chief-${spec.key}.csv`;
		document.body.append(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
	}

	async function look() {
		if (!text) return;
		busy = true;
		problem = '';
		try {
			built = (await previewText(spec, text, skipExisting)).built;
		} catch (e) {
			problem = e instanceof Error ? e.message : 'Could not read that file.';
			built = null;
		}
		busy = false;
	}

	/** @param {Event} e */
	async function pick(e) {
		const input = /** @type {HTMLInputElement} */ (e.currentTarget);
		const f = input.files?.[0];
		result = null;
		built = null;
		if (!f) return;
		fileName = f.name;
		text = await readFileText(f);
		// Cleared so choosing the same file again (after fixing it) still counts as a change.
		input.value = '';
		await look();
	}

	// Choosing "skip rows already there" again re-reads the same file.
	let lastSkip = /** @type {boolean|null} */ (null);
	$effect(() => {
		const now = skipExisting;
		if (lastSkip === null) lastSkip = now;
		else if (now !== lastSkip) {
			lastSkip = now;
			if (text && built && !result) look();
		}
	});

	async function go() {
		if (busy || !text || !ready) return;
		busy = true;
		problem = '';
		try {
			const out = await importText(spec, text, skipExisting);
			result = out.result;
			built = null;
		} catch (e) {
			problem = e instanceof Error ? e.message : 'The import stopped.';
		}
		busy = false;
	}

	const statusWord = /** @type {Record<string, string>} */ ({ ok: 'Ready', error: 'Problem', duplicate: 'Skip' });
</script>

<Expander label={spec.label} t="cool" lede={spec.hint}>
	<div class="sec" data-testid="section-{spec.key}">
		<h3>1 · Columns</h3>
		<ul class="cols">
			{#each spec.cols as c (c.header)}
				<li>
					<b>{c.header}</b>{#if c.required}<span class="req">required</span>{/if}
					<span class="h">{c.help}</span>
					{#if c.choices && !(c.choices[1] && c.help.includes(c.choices[1].label))}<span class="h">One of: {c.choices.map((x) => x.label).join(', ')}.</span>{/if}
				</li>
			{/each}
		</ul>

		<h3>2 · Template</h3>
		<label class="chk"><input type="checkbox" bind:checked={withHelp} /> A help row under the headers (ignored on upload)</label>
		<label class="chk"><input type="checkbox" bind:checked={withExample} /> An example row (delete it before you upload)</label>
		<Btn t="cool" primary={false} label="Download template" onclick={download} />

		<h3>3 · Upload</h3>
		<input type="file" accept=".csv,.txt,text/csv" onchange={pick} data-testid="file-{spec.key}" aria-label="CSV file for {spec.label}" />
		{#if fileName}<p class="file">File: <b>{fileName}</b></p>{/if}
		{#if busy && !built}<Note>Reading…</Note>{/if}
		{#if problem}<Alert title="Could not do that" meta={problem} />{/if}

		{#if built}
			{#if built.fatal}
				<Alert title="Cannot use {fileName}" meta={built.fatal} />
			{:else}
				{#if built.match.unknown.length}
					<Note>Columns not used: {built.match.unknown.join(', ')}.</Note>
				{/if}
				<p class="count" data-testid="count-{spec.key}">
					<b>{ready}</b> ready · <b>{bad}</b> with problems · <b>{dup}</b> to skip
				</p>
				{#if bad || dup}
					<label class="chk"><input type="checkbox" bind:checked={onlyProblems} /> Show only the rows that will not be imported</label>
				{/if}
				<div class="wrap">
					<table>
						<thead>
							<tr>
								<th>Row</th>
								<th>Result</th>
								{#each shownCols as c (c.i)}<th>{c.col?.header}</th>{/each}
							</tr>
						</thead>
						<tbody>
							{#each shown.slice(0, SHOWN) as r (r.line)}
								<tr class={r.status}>
									<td>{r.line}</td>
									<td class="msg">
										<b>{statusWord[r.status]}</b>
										{#if rowMessage(r)}<span>{rowMessage(r)}</span>{/if}
										{#each r.warnings as w}<span class="warn">{w}</span>{/each}
									</td>
									{#each shownCols as c (c.i)}<td>{r.cells[c.i] ?? ''}</td>{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
				{#if shown.length > SHOWN}<Note>Showing the first {SHOWN} of {shown.length} rows. All of them are imported.</Note>{/if}
				<Btn t="cool" label={busy ? 'Importing…' : `Import ${ready} row${ready === 1 ? '' : 's'}`} onclick={go} disabled={busy || !ready} />
			{/if}
		{/if}

		{#if result}
			<div class="done" data-testid="result-{spec.key}">
				<p>
					<b>{result.created.length}</b> created · <b>{result.skipped.length}</b> skipped · <b>{result.failed.length}</b> failed
				</p>
				{#each result.failed as f}<p class="bad">Row {f.line}: {f.message}</p>{/each}
				{#each result.notes as n}<p class="warn">Row {n.line}: {n.message}</p>{/each}
				{#each result.skipped.slice(0, 50) as s}<p class="skip">Row {s.line} skipped: {s.reason}</p>{/each}
				{#if result.skipped.length > 50}<p class="skip">…and {result.skipped.length - 50} more skipped.</p>{/if}
			</div>
		{/if}
	</div>
</Expander>

<style>
	.sec {
		display: grid;
		gap: 10px;
		font-size: 14px;
		color: var(--ink-2);
	}
	h3 {
		margin: 8px 0 0;
		font-size: 12px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.cols {
		margin: 0;
		padding-left: 18px;
		display: grid;
		gap: 4px;
	}
	.cols .h {
		display: block;
		color: var(--ink-3);
	}
	.req {
		margin-left: 6px;
		color: var(--tone-alert);
		font-size: 12px;
	}
	.chk {
		display: flex;
		gap: 8px;
		align-items: flex-start;
	}
	.chk input {
		margin-top: 3px;
	}
	input[type='file'] {
		max-width: 100%;
	}
	.wrap {
		overflow-x: auto;
		border: 1px solid var(--line-3);
		border-radius: var(--r-xs);
		background: var(--card);
		max-height: 24rem;
		overflow-y: auto;
	}
	table {
		border-collapse: collapse;
		font-size: 13px;
		width: max-content;
		min-width: 100%;
	}
	th,
	td {
		text-align: left;
		padding: 5px 9px;
		border-bottom: 1px solid var(--line-4);
		vertical-align: top;
		max-width: 16rem;
		overflow-wrap: anywhere;
	}
	th {
		position: sticky;
		top: 0;
		background: var(--sunk);
		color: var(--ink-3);
	}
	.msg {
		min-width: 11rem;
	}
	.msg span {
		display: block;
	}
	tr.error .msg b,
	.bad {
		color: var(--tone-alert-ink);
	}
	tr.error {
		background: var(--tone-alert-tint);
	}
	tr.duplicate {
		color: var(--ink-3);
	}
	.warn {
		color: var(--tone-clay);
	}
	.skip {
		color: var(--ink-3);
	}
	.file {
		margin: 0;
	}
	.done p,
	.count {
		margin: 0 0 4px;
	}
</style>
