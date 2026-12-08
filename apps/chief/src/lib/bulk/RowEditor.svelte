<script>
	/**
	 * One row at a time, for a phone (Homepage spec §8.3): the same cells
	 * as the grid, one under another, with Previous and Next and where you
	 * are ("3 of 12"). Edits land in the same staged changes as the grid,
	 * so switching between them loses nothing.
	 */

	/**
	 * @type {{
	 *   columns: import('./grid-types.js').Column[], row: import('./grid-types.js').GridRow|null,
	 *   at: number, count: number, onedit: (row: string, col: string, text: string) => void,
	 *   onmove: (to: number) => void, selectable?: boolean, selected?: boolean, onselect?: (key: string, on: boolean) => void
	 * }}
	 */
	let { columns, row, at, count, onedit, onmove, selectable = false, selected = false, onselect } = $props();
</script>

{#if row}
	<div class="one">
		<div class="top">
			<div class="who">
				{#if row.href}<a href={row.href}>{row.label}</a>{:else}<strong>{row.label}</strong>{/if}
				{#if row.note}<span class="note t-{row.tone ?? ''}">{row.note}</span>{/if}
			</div>
			{#if selectable}
				<label class="sel">
					<input type="checkbox" checked={selected} onchange={(e) => onselect?.(row.key, /** @type {HTMLInputElement} */ (e.currentTarget).checked)} />
					Selected
				</label>
			{/if}
		</div>
		{#each columns as col (col.key)}
			{@const v = row.cells[col.key] ?? ''}
			{@const err = row.errors?.[col.key] ?? ''}
			<label class="fld" class:changed={row.changed?.[col.key]} class:bad={!!err}>
				<span>{col.label}{#if col.required}<span class="req" aria-hidden="true"> *</span>{/if}</span>
				{#if row.locked}
					<span class="ro">{col.options?.find((o) => o.value === v)?.label ?? v}</span>
				{:else if col.type === 'select' || col.type === 'ref'}
					<select value={v} onchange={(e) => onedit(row.key, col.key, /** @type {HTMLSelectElement} */ (e.currentTarget).value)}>
						<option value="">—</option>
						{#each col.options ?? [] as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
					</select>
				{:else}
					<input
						type={col.type === 'date' ? 'date' : 'text'}
						inputmode={col.type === 'number' ? 'decimal' : col.type === 'email' ? 'email' : undefined}
						value={v}
						onchange={(e) => onedit(row.key, col.key, /** @type {HTMLInputElement} */ (e.currentTarget).value)}
					/>
				{/if}
				{#if err}<em>{err}</em>{/if}
			</label>
		{/each}
		<div class="nav">
			<button type="button" disabled={at <= 0} onclick={() => onmove(at - 1)}>‹ Previous</button>
			<span>{at + 1} of {count}</span>
			<button type="button" disabled={at >= count - 1} onclick={() => onmove(at + 1)}>Next ›</button>
		</div>
	</div>
{:else}
	<p class="none">No rows to show.</p>
{/if}

<style>
	.one {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 12px;
		border: 1px solid #e4dff2;
		border-radius: 12px;
		background: #ffffff;
		color: var(--ink);
	}
	.top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
	}
	.who {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		font-size: 15.5px;
	}
	.who a {
		font-weight: 800;
		color: inherit;
	}
	.note {
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.t-bad {
		color: var(--tone-alert);
	}
	.t-ok {
		color: #2e7a4f;
	}
	.sel {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-2);
	}
	.sel input {
		width: 20px;
		height: 20px;
	}
	.fld {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-2);
	}
	.req {
		color: var(--tone-alert);
	}
	.fld input,
	.fld select {
		min-height: 44px;
		padding: 0 10px;
		border: 1px solid #d9d3ee;
		border-radius: 10px;
		background: #ffffff;
		font: inherit;
		font-size: 16px;
		font-weight: 500;
		color: var(--ink);
	}
	.fld.changed input,
	.fld.changed select {
		background: #fff4d6;
	}
	.fld.bad input,
	.fld.bad select {
		border-color: var(--tone-alert);
	}
	.fld em {
		font-style: normal;
		font-weight: 600;
		color: var(--tone-alert);
	}
	.ro {
		font-weight: 500;
		color: var(--ink-3);
	}
	.nav {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink-3);
	}
	.nav button {
		min-height: 40px;
		padding: 0 14px;
		border: 1px solid #dcd5f0;
		border-radius: 10px;
		background: #ffffff;
		font: inherit;
		color: var(--ink);
		cursor: pointer;
	}
	.nav button:disabled {
		color: #b9b2cf;
		cursor: default;
	}
	.none {
		margin: 0;
		color: var(--ink-3);
	}
</style>
