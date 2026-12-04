<script>
	/**
	 * TEMPORARY — bulk import from Excel CSV files, for filling an account
	 * with test data. Remove with ImportLink.svelte (see the note there).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note, SectionHead } from '$lib/kit';
	import { SPECS, detectSpec, specFromFilename, parseCsv } from '$lib/csv-import.js';
	import { importText, readFileText, reloadIfChanged } from '$lib/bulk-import.js';
	import { onDestroy } from 'svelte';
	import { status } from '$lib/state.svelte.js';
	import ImportSection from './ImportSection.svelte';

	// The rest of the app reloads its records once, on leaving this page.
	onDestroy(() => void reloadIfChanged());

	const live = $derived(status.source === 'live');
	let skipExisting = $state(true);

	/** @type {{ name: string, key: string, text: string, rows: number }[]} */
	let queue = $state([]);
	/** @type {string[]} */
	let unknown = $state([]);
	let busy = $state(false);
	/** @type {{ name: string, label: string, created: number, skipped: number, failed: number, note: string }[]} */
	let report = $state([]);

	/** @param {Event} e */
	async function pickMany(e) {
		const input = /** @type {HTMLInputElement} */ (e.currentTarget);
		const files = [...(input.files ?? [])];
		const texts = await Promise.all(files.map((f) => readFileText(f)));
		input.value = '';
		queue = [];
		unknown = [];
		report = [];
		for (const [n, f] of files.entries()) {
			const text = texts[n];
			const table = parseCsv(text);
			const spec = specFromFilename(f.name) ?? detectSpec(table[0] ?? []);
			if (!spec) unknown.push(f.name);
			else queue.push({ name: f.name, key: spec.key, text, rows: Math.max(0, table.length - 1) });
		}
		queue.sort((a, b) => SPECS.findIndex((s) => s.key === a.key) - SPECS.findIndex((s) => s.key === b.key));
	}

	async function runAll() {
		if (busy || !queue.length) return;
		busy = true;
		report = [];
		for (const q of queue) {
			const spec = SPECS.find((s) => s.key === q.key);
			if (!spec) continue;
			try {
				const { built, result } = await importText(spec, q.text, skipExisting);
				report.push({
					name: q.name,
					label: spec.label,
					created: result?.created.length ?? 0,
					skipped: result?.skipped.length ?? 0,
					failed: result?.failed.length ?? 0,
					note: built.fatal || (result?.failed[0] ? `Row ${result.failed[0].line}: ${result.failed[0].message}` : '')
				});
			} catch (e) {
				report.push({ name: q.name, label: spec.label, created: 0, skipped: 0, failed: 0, note: e instanceof Error ? e.message : 'Stopped.' });
			}
		}
		busy = false;
	}
</script>

<svelte:head><title>Bulk import · Chief</title></svelte:head>

<Screen back="/settings/account/data" backLabel="Back to Your data" nav={false}>
	<Banner
		t="cool"
		title="Bulk import"
		meta="For testing. Fill your records from Excel: download a template, add your data, save as CSV, upload."
	/>
	{#if !live}
		<Note>Sign in first: the records are added to the signed-in account.</Note>
		<Btn t="cool" href="/signin" label="Sign in" />
	{:else}
		<Note>
			Go in this order, because later sections look names up in earlier ones: Spheres, Sphere overlaps, People,
			Organizations, Asset categories, Assets, Endeavors, Milestones, Tasks, then the Ownership and control links, Value log,
			Liabilities, Cash entries, Claims, Reporting, Plans and Rules. Write relations by name (“Household Group”), several
			with “;” between them. Money is in dollars. Dates can be as Excel shows them. Yes/no for yes-or-no columns.
			Nothing is imported until you press Import, and rows with problems are never imported.
		</Note>
		<label class="chk"><input type="checkbox" bind:checked={skipExisting} data-testid="skip-existing" /> Skip rows whose name already exists (so uploading a file twice adds nothing twice)</label>

		<SectionHead label="One file at a time" />
		{#each SPECS as spec (spec.key)}
			<ImportSection {spec} {skipExisting} />
		{/each}

		<SectionHead label="Or all at once" />
		<Note>
			Choose several files together. They are matched to sections by file name (as downloaded, “chief-tasks.csv”) or by their
			column headings, and imported in the order above. Rows with problems are skipped and counted.
		</Note>
		<input type="file" multiple accept=".csv,.txt,text/csv" onchange={pickMany} data-testid="file-all" aria-label="CSV files, all at once" />
		{#if unknown.length}<Alert title="Not recognised" meta="{unknown.join(', ')}: rename them like “chief-tasks.csv” or check the headings." />{/if}
		{#if queue.length}
			<ol class="queue" data-testid="queue">
				{#each queue as q}<li>{SPECS.find((s) => s.key === q.key)?.label} — {q.name} ({q.rows} row{q.rows === 1 ? '' : 's'})</li>{/each}
			</ol>
			<Btn t="cool" label={busy ? 'Importing…' : `Import ${queue.length} file${queue.length === 1 ? '' : 's'} in order`} onclick={runAll} disabled={busy} />
		{/if}
		{#if report.length}
			<ul class="queue" data-testid="report">
				{#each report as r}
					<li>
						<b>{r.label}</b>: {r.created} created, {r.skipped} skipped, {r.failed} failed{r.note ? ` — ${r.note}` : ''}
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</Screen>

<style>
	.chk {
		display: flex;
		gap: 8px;
		align-items: flex-start;
		font-size: 14px;
		color: var(--ink-2);
		background: var(--glass-dim);
		border-radius: var(--r-xs);
		padding: 9px 13px;
	}
	.chk input {
		margin-top: 3px;
	}
	.queue {
		margin: 0;
		padding: 12px 14px 12px 32px;
		background: var(--card);
		border-radius: var(--r-xs);
		font-size: 14px;
		color: var(--ink-2);
		display: grid;
		gap: 4px;
	}
	/* Drawn on the field, so its "No file chosen" text is light like the
	   other words on it (it was ink on violet). */
	input[type='file'] {
		max-width: 100%;
		color: var(--on-field);
		font-size: 15px;
	}
</style>
