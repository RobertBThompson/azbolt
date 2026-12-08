<script>
	/**
	 * Bulk Import — create new records (Homepage spec §8.2).
	 *
	 * Pick what to make (people, organizations, categories, assets,
	 * endeavors or tasks). Start from blank rows: type, paste a block
	 * straight from a spreadsheet, or load a CSV file and say which of its
	 * columns fills which field. Check reads every row the way the importer
	 * does — required fields, names of related records (one exact match or
	 * it says why not), and anything already in Chief or repeated here.
	 * Nothing is made until the review, where you choose the ready rows to
	 * make. Rows that do not go in stay, with the reason, and can be
	 * downloaded to fix.
	 *
	 * Each row has its record id from the start, so a row sent twice is
	 * made once. No existing record is changed or merged here, and nothing
	 * a row names is made for it (a new asset category is the one
	 * exception, and the review says so).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank } from '$lib/kit';
	import Grid from '$lib/bulk/Grid.svelte';
	import RowEditor from '$lib/bulk/RowEditor.svelte';
	import { blankRows, fromTable, importSpecs, isEmpty, pasteBlock, rejectsCsv, startColumns } from '$lib/bulk/importing.js';
	import { checkImport, commitImport, reloadAll } from '$lib/bulk/io.js';
	import { bulkImport as B } from '$lib/bulk/state.svelte.js';
	import { readFileText } from '$lib/bulk-import.js';
	import { matchColumns, parseCsv, specOf } from '$lib/csv-import.js';
	import { status } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';
	import { onMount } from 'svelte';

	const live = $derived(status.source === 'live');
	const specs = importSpecs();
	const spec = $derived(specOf(B.spec) ?? specs[0]);
	const HREF = /** @type {Record<string, string>} */ ({
		people: '/people/',
		organizations: '/organizations/',
		assets: '/records/assets/',
		tasks: '/work/tasks/'
	});

	const headers = $derived(B.headers.length && B.headers.every((h) => spec.cols.some((c) => c.header === h)) ? B.headers : startColumns(spec));
	onMount(() => {
		if (!B.viewChosen && window.matchMedia('(max-width: 47.99rem)').matches) B.view = 'row';
		if (!B.rows.length) B.rows = blankRows(5);
	});

	/* ── What to make, and which columns ── */
	let switchTo = $state('');
	const hasContent = $derived(B.rows.some((r) => !r.made && !isEmpty(r, headers)));
	/** @param {string} key */
	function pickSpec(key) {
		if (key === B.spec) return;
		if (hasContent) {
			switchTo = key;
			return;
		}
		go(key);
	}
	/** @param {string} key */
	function go(key) {
		switchTo = '';
		B.spec = key;
		B.headers = [];
		B.rows = blankRows(5);
		B.checked = null;
		B.result = null;
		B.step = 'rows';
		B.at = 0;
	}
	/** @param {string} h */
	function toggleColumn(h) {
		const col = spec.cols.find((c) => c.header === h);
		if (col?.required) return;
		B.headers = headers.includes(h) ? headers.filter((x) => x !== h) : spec.cols.filter((c) => c.header === h || headers.includes(c.header)).map((c) => c.header);
		B.checked = null;
	}

	/* ── Rows ── */
	const columns = $derived(
		headers.map((h) => {
			const c = spec.cols.find((x) => x.header === h);
			return {
				key: h,
				label: h,
				type: c?.type === 'select' ? 'select' : 'text',
				options: c?.type === 'select' ? (c.choices ?? []).map((o) => ({ value: o.label, label: o.label })) : undefined,
				required: !!c?.required,
				wide: h === 'Name' || h === 'Notes' || h === 'Description'
			};
		})
	);
	/** Which column a message is about: "Category: …" or "Name is required." @param {string} msg */
	const columnOf = (msg) => headers.find((h) => msg.startsWith(`${h}:`) || msg.startsWith(`${h} is required`)) ?? '';

	const gridRows = $derived(
		B.rows.map((r, i) => {
			const b = B.checked?.byRow[r.rid];
			/** @type {Record<string, string>} */
			const errors = {};
			for (const m of b?.errors ?? []) {
				const h = columnOf(m);
				if (h && !errors[h]) errors[h] = m;
			}
			const note = r.made
				? 'Made'
				: r.failed
					? r.failed
					: !b
						? ''
						: b.status === 'ok'
							? ['Ready', ...b.warnings].join(' · ')
							: b.status === 'duplicate'
								? b.reason
								: b.errors.join(' ');
			return {
				key: r.rid,
				label: String(i + 1),
				href: r.made && HREF[spec.collection] ? `${HREF[spec.collection]}${r.made}` : undefined,
				cells: r.cells,
				errors,
				note,
				locked: !!r.made,
				tone: /** @type {'ok'|'bad'|'warn'|'done'|''} */ (r.made ? 'done' : r.failed || b?.status === 'error' ? 'bad' : b?.status === 'duplicate' ? 'warn' : b ? 'ok' : '')
			};
		})
	);

	/** @param {string} rid @param {string} h @param {string} text */
	function edit(rid, h, text) {
		B.rows = B.rows.map((r) => (r.rid === rid ? { ...r, failed: undefined, cells: { ...r.cells, [h]: text } } : r));
		B.checked = null;
	}
	/** @param {number} r @param {number} c @param {string} text */
	function paste(r, c, text) {
		const first = parseCsv(text)[0] ?? [];
		const m = matchColumns(spec, first);
		// A block whose first line is column names: placed by those names.
		if (first.length > 1 && m.cols.every(Boolean)) {
			const t = fromTable(spec, text);
			B.headers = spec.cols.filter((col) => headers.includes(col.header) || t.used.includes(col.header)).map((col) => col.header);
			B.rows = [...B.rows.filter((x) => x.made || !isEmpty(x, headers)), ...t.rows];
			say(`Pasted ${t.rows.length} rows by their column names.`);
		} else {
			B.rows = pasteBlock(B.rows, headers, r, c, text);
		}
		B.checked = null;
	}
	function addRows() {
		B.rows = [...B.rows, ...blankRows(5)];
	}

	/* ── A CSV file ── */
	/** @param {Event} e */
	async function pickFile(e) {
		const input = /** @type {HTMLInputElement} */ (e.currentTarget);
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		const text = await readFileText(file);
		const t = fromTable(spec, text);
		B.file = { name: file.name, text, fileHeaders: t.fileHeaders, mapping: t.mapping };
		B.step = 'map';
	}
	function useFile() {
		if (!B.file) return;
		const t = fromTable(spec, B.file.text, B.file.mapping);
		B.headers = spec.cols.filter((c) => c.required || headers.includes(c.header) || t.used.includes(c.header)).map((c) => c.header);
		B.rows = [...B.rows.filter((x) => x.made || !isEmpty(x, headers)), ...t.rows];
		say(`${t.rows.length} rows from ${B.file.name}.`);
		B.file = null;
		B.checked = null;
		B.step = 'rows';
	}
	const missingInFile = $derived(
		B.file ? spec.cols.filter((c) => c.required && !B.file?.mapping.includes(c.header)).map((c) => c.header) : []
	);

	/* ── Check, review, make ── */
	async function check() {
		B.checking = true;
		B.error = '';
		try {
			B.checked = await checkImport(spec, headers, B.rows);
			B.chosen = Object.entries(B.checked.byRow)
				.filter(([, b]) => b.status === 'ok')
				.map(([rid]) => rid);
		} catch {
			B.error = 'Could not check the rows against your records. Check the connection and try again.';
		} finally {
			B.checking = false;
		}
	}
	async function review() {
		await check();
		if (B.checked && !B.checked.fatal) B.step = 'review';
	}
	const chosenSet = $derived(new Set(B.chosen));
	const readyRows = $derived(B.rows.filter((r) => B.checked?.byRow[r.rid]?.status === 'ok'));
	const otherRows = $derived(B.rows.filter((r) => B.checked?.byRow[r.rid] && B.checked.byRow[r.rid].status !== 'ok'));
	const newCategories = $derived([
		...new Set(readyRows.filter((r) => chosenSet.has(r.rid)).map((r) => B.checked?.byRow[r.rid]?.post?.newCategory?.name).filter(Boolean))
	]);
	/** @param {import('$lib/bulk/importing.js').Row} r */
	const nameOf = (r) =>
		spec.key === 'people' ? `${r.cells['First name'] ?? ''} ${r.cells['Last name'] ?? ''}`.trim() : String(r.cells.Name ?? r.cells[headers[0]] ?? '');

	async function make() {
		if (!B.chosen.length || B.busy) return;
		B.busy = `Making ${B.chosen.length}…`;
		B.error = '';
		try {
			const res = await commitImport(spec, headers, B.rows, new Set(B.chosen));
			B.rows = B.rows.map((r) =>
				res.made[r.rid]
					? { ...r, made: res.made[r.rid], failed: undefined }
					: res.failed[r.rid] || res.skipped[r.rid]
						? { ...r, failed: res.failed[r.rid] || res.skipped[r.rid] }
						: r
			);
			B.result = res;
			B.checked = null;
			B.chosen = [];
			B.step = 'done';
			if (Object.keys(res.made).length) await reloadAll();
		} catch {
			B.error = 'Could not finish the import. Rows already made are marked; the rest can be sent again.';
		} finally {
			B.busy = '';
		}
	}

	const leftOver = $derived(B.rows.filter((r) => !r.made && r.failed).length);
	function downloadRejects() {
		const csv = rejectsCsv(headers, B.rows, B.checked?.byRow ?? {});
		const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = `chief-${spec.key}-to-fix.csv`;
		a.click();
		URL.revokeObjectURL(url);
	}
	function clearMade() {
		B.rows = B.rows.filter((r) => !r.made);
		if (!B.rows.length) B.rows = blankRows(5);
		B.result = null;
		B.step = 'rows';
	}
</script>

<svelte:head><title>Bulk import · Chief</title></svelte:head>

<Screen back="/settings" backLabel="Back to Settings" nav={false} full>
	<h1 class="title">Bulk import <span>Create new records</span></h1>

	{#if !live}
		<Blank>Sign in to import into your own records. The sample cannot be added to this way.</Blank>
	{:else}
		<section class="pane" aria-label="Bulk import">
			<div class="bar">
				<div class="seg" role="radiogroup" aria-label="Records to make">
					{#each specs as s (s.key)}
						<button type="button" role="radio" aria-checked={B.spec === s.key} onclick={() => pickSpec(s.key)}>{s.label}</button>
					{/each}
				</div>
				{#if switchTo}
					<div class="warn" role="alert">
						The rows typed here are not made yet. Switching clears them.
						<button type="button" onclick={() => go(switchTo)}>Clear and switch</button>
						<button type="button" class="link" onclick={() => (switchTo = '')}>Stay</button>
					</div>
				{/if}
				<p class="hint">{spec.hint}</p>
				<div class="chips" aria-label="Columns">
					<span class="lbl">Columns</span>
					{#each spec.cols as c (c.header)}
						<button type="button" aria-pressed={headers.includes(c.header)} disabled={c.required} title={c.help} onclick={() => toggleColumn(c.header)}>
							{c.header}{c.required ? ' *' : ''}
						</button>
					{/each}
				</div>
			</div>

			{#if B.error}<p class="pad bad">{B.error}</p>{/if}

			{#if B.step === 'map' && B.file}
				<div class="pad map">
					<h2>Which field does each column of {B.file.name} fill?</h2>
					<table>
						<thead><tr><th scope="col">In the file</th><th scope="col">Fills</th></tr></thead>
						<tbody>
							{#each B.file.fileHeaders as fh, i (i)}
								<tr>
									<td>{fh || '(no name)'}</td>
									<td>
										<select bind:value={B.file.mapping[i]} aria-label="Field for {fh}">
											<option value="">Leave out</option>
											{#each spec.cols as c (c.header)}<option value={c.header}>{c.header}</option>{/each}
										</select>
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
					{#if missingInFile.length}<p class="warnt">Not in the file: {missingInFile.join(', ')}. Those cells start empty; fill them before checking.</p>{/if}
					<div class="acts">
						<button type="button" class="go" onclick={useFile}>Add these rows</button>
						<button type="button" onclick={() => ((B.file = null), (B.step = 'rows'))}>Cancel</button>
					</div>
				</div>
			{:else if B.step === 'review' && B.checked}
				{@const c = B.checked}
				<div class="pad review">
					<h2>Make {B.chosen.length} new {B.chosen.length === 1 ? 'record' : spec.label.toLowerCase()}?</h2>
					<p class="counts">
						<span class="ok">{c.ready} ready</span> · <span class="bad">{c.problems} with problems</span> ·
						<span class="warnt">{c.duplicates} already there or repeated</span> · {c.empty} empty (left out)
					</p>
					{#if newCategories.length}<p class="warnt">Also adds {newCategories.length === 1 ? 'a category' : 'categories'}: {newCategories.join(', ')}.</p>{/if}
					<ul class="pick">
						{#each readyRows as r (r.rid)}
							<li>
								<label>
									<input
										type="checkbox"
										checked={chosenSet.has(r.rid)}
										onchange={(e) => {
											const on = /** @type {HTMLInputElement} */ (e.currentTarget).checked;
											B.chosen = on ? [...B.chosen, r.rid] : B.chosen.filter((x) => x !== r.rid);
										}}
									/>
									<span>Row {B.rows.indexOf(r) + 1}: <strong>{nameOf(r)}</strong></span>
								</label>
							</li>
						{/each}
					</ul>
					{#if otherRows.length}
						<details>
							<summary>{otherRows.length} left out</summary>
							<ul class="leftout">
								{#each otherRows as r (r.rid)}
									{@const b = c.byRow[r.rid]}
									<li>Row {B.rows.indexOf(r) + 1}: {nameOf(r) || '(no name)'} — {[...b.errors, b.reason].filter(Boolean).join(' ')}</li>
								{/each}
							</ul>
						</details>
					{/if}
					<div class="acts">
						<button type="button" class="go" disabled={!B.chosen.length || !!B.busy} onclick={make}>{B.busy || `Make ${B.chosen.length}`}</button>
						<button type="button" onclick={() => (B.step = 'rows')} disabled={!!B.busy}>Back to rows</button>
					</div>
				</div>
			{:else}
				{#if B.step === 'done' && B.result}
					<div class="pad done" role="status">
						<p>
							<strong>Made {Object.keys(B.result.made).length}.</strong>
							{#if leftOver}{leftOver} did not go in; they are marked below.{/if}
							<a href="/settings/data/history">Operation history ›</a>
						</p>
						<div class="acts">
							{#if leftOver}<button type="button" onclick={downloadRejects}>Download the {leftOver} to fix</button>{/if}
							<button type="button" onclick={clearMade}>Clear the made rows</button>
						</div>
					</div>
				{/if}
				{#if B.checked?.fatal}<p class="pad bad">{B.checked.fatal}</p>{/if}

				<div class="tools pad">
					<button type="button" onclick={addRows}>Add 5 rows</button>
					<label class="file">
						Load a CSV file
						<input type="file" accept=".csv,.txt,text/csv" onchange={pickFile} />
					</label>
					<span class="fine">or paste rows copied from a spreadsheet into any cell</span>
					<div class="seg small" role="radiogroup" aria-label="View">
						<button type="button" role="radio" aria-checked={B.view === 'grid'} onclick={() => ((B.view = 'grid'), (B.viewChosen = true))}>Grid</button>
						<button type="button" role="radio" aria-checked={B.view === 'row'} onclick={() => ((B.view = 'row'), (B.viewChosen = true))}>One at a time</button>
					</div>
				</div>

				<div class="pad">
					{#if B.view === 'grid'}
						<Grid {columns} rows={gridRows} labelHeader="Row" caption="New {spec.label.toLowerCase()}" onedit={edit} onpaste={paste} />
					{:else}
						<RowEditor
							{columns}
							row={gridRows[Math.min(B.at, gridRows.length - 1)] ?? null}
							at={Math.min(B.at, Math.max(0, gridRows.length - 1))}
							count={gridRows.length}
							onedit={edit}
							onmove={(to) => {
								if (to >= B.rows.length) addRows();
								B.at = to;
							}}
						/>
					{/if}
				</div>

				<div class="foot">
					<span>
						{#if B.checked}
							<strong>{B.checked.ready}</strong> ready · {B.checked.problems} with problems · {B.checked.duplicates} already there or repeated
						{:else}
							{B.rows.filter((r) => !r.made && !isEmpty(r, headers)).length} rows typed, not checked
						{/if}
					</span>
					<button type="button" onclick={check} disabled={B.checking || !hasContent}>{B.checking ? 'Checking…' : 'Check'}</button>
					<button type="button" class="go" disabled={B.checking || !hasContent} onclick={review}>Review import</button>
				</div>
			{/if}
		</section>
		<p class="fine out">Imports are kept in the <a href="/settings/data/history">operation history</a>.</p>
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
	.hint {
		margin: 0;
		font-size: 13px;
		color: var(--ink-3);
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
	.tools > button,
	.acts button,
	.foot button:not(.go),
	.warn button:not(.link),
	.file {
		min-height: 34px;
		display: inline-flex;
		align-items: center;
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
	.chips button:disabled {
		opacity: 1;
		cursor: default;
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
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		border-bottom: 1px solid #ece8f5;
	}
	.file {
		position: relative;
		overflow: hidden;
	}
	.file input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.file:focus-within {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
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
	h2 {
		margin: 0 0 8px;
		font-size: 16px;
	}
	.map table {
		border-collapse: collapse;
		margin-bottom: 10px;
		font-size: 13.5px;
	}
	.map th,
	.map td {
		padding: 4px 10px 4px 0;
		text-align: left;
	}
	.map select {
		min-height: 34px;
		padding: 0 8px;
		border: 1px solid #d9d3ee;
		border-radius: 9px;
		font: inherit;
	}
	.counts {
		margin: 0 0 8px;
		font-size: 13.5px;
	}
	.pick,
	.leftout {
		list-style: none;
		margin: 0 0 10px;
		padding: 0;
		max-height: 44vh;
		overflow: auto;
		font-size: 13.5px;
	}
	.pick li,
	.leftout li {
		padding: 5px 0;
		border-top: 1px solid #ece8f5;
	}
	.pick label {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.pick input {
		width: 18px;
		height: 18px;
	}
	details {
		margin-bottom: 10px;
		font-size: 13.5px;
	}
	summary {
		cursor: pointer;
		font-weight: 700;
		color: var(--ink-2);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.done {
		display: flex;
		flex-direction: column;
		gap: 6px;
		background: #effaf3;
		border-bottom: 1px solid #d6efe0;
		font-size: 13.5px;
	}
	.done p {
		margin: 0;
	}
	.done a {
		font-weight: 700;
		color: var(--tone-cool);
	}
	.fine {
		margin: 0;
		font-size: 12.5px;
		color: var(--ink-3);
	}
	p.out {
		margin: 0 4px;
		color: var(--on-field-2);
	}
	p.out a {
		color: #ffe2b8;
	}
	.ok {
		color: #2e7a4f;
		font-weight: 700;
	}
	.bad {
		color: var(--tone-alert);
	}
	.warnt {
		color: var(--tone-clay);
	}
	button:focus-visible,
	select:focus-visible,
	a:focus-visible,
	summary:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
