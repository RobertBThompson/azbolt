<script>
	/**
	 * The grid both bulk workspaces share (Homepage spec §8.3): a header
	 * and the name column that stay put while the rest scrolls, a cell per
	 * field that fits its type, a mark on every changed cell and a reason
	 * on every cell that cannot be saved.
	 *
	 * Keyboard: Up and Down (and Enter) move a row, Left and Right move a
	 * cell at the ends of the text, Tab moves on as usual. Pasting a block
	 * copied from a spreadsheet fills from the cell pasted into, right and
	 * down. Nothing needs a mouse, a drag or a right-click.
	 */

	/**
	 * @typedef {import('./grid-types.js').Column} Column
	 * @typedef {import('./grid-types.js').GridRow} GridRow
	 */

	/**
	 * @type {{
	 *   columns: Column[], rows: GridRow[], labelHeader: string, caption: string,
	 *   selectable?: boolean, selected?: string[],
	 *   onselect?: (key: string, on: boolean) => void,
	 *   onedit: (row: string, col: string, text: string) => void,
	 *   onpaste?: (rowIndex: number, colIndex: number, text: string) => void,
	 *   onfill?: (col: string) => void, fillLabel?: string
	 * }}
	 */
	let { columns, rows, labelHeader, caption, selectable = false, selected = [], onselect, onedit, onpaste, onfill, fillLabel = 'Fill down' } = $props();

	const sel = $derived(new Set(selected));
	/** @type {HTMLDivElement|undefined} */
	let box = $state();

	/** @param {number} r @param {number} c */
	function focusCell(r, c) {
		/** @type {HTMLElement|null|undefined} */ (box?.querySelector(`[data-r="${r}"][data-c="${c}"]`))?.focus();
	}

	/** @param {KeyboardEvent} e @param {number} r @param {number} c */
	function onKey(e, r, c) {
		const el = /** @type {HTMLInputElement|HTMLSelectElement} */ (e.currentTarget);
		const text = el instanceof HTMLInputElement && el.type !== 'date' ? el : null;
		if (e.key === 'ArrowDown' || (e.key === 'Enter' && !(el instanceof HTMLSelectElement))) {
			if (el instanceof HTMLSelectElement && e.key === 'ArrowDown' && !e.ctrlKey) return;
			e.preventDefault();
			focusCell(r + 1, c);
		} else if (e.key === 'ArrowUp') {
			if (el instanceof HTMLSelectElement && !e.ctrlKey) return;
			e.preventDefault();
			focusCell(r - 1, c);
		} else if (e.key === 'ArrowLeft' && text && text.selectionStart === 0 && text.selectionEnd === 0) {
			e.preventDefault();
			focusCell(r, c - 1);
		} else if (e.key === 'ArrowRight' && text && text.selectionStart === text.value.length) {
			e.preventDefault();
			focusCell(r, c + 1);
		}
	}

	/** @param {ClipboardEvent} e @param {number} r @param {number} c */
	function onPaste(e, r, c) {
		const t = e.clipboardData?.getData('text') ?? '';
		if (!onpaste || !/[\t\n]/.test(t.replace(/\r?\n$/, ''))) return;
		e.preventDefault();
		onpaste(r, c, t);
	}

	/** @param {Column} col @param {string} v */
	const optionLabel = (col, v) => col.options?.find((o) => o.value === v)?.label ?? v;
</script>

<div class="wrap" bind:this={box} role="region" aria-label={caption} tabindex="-1">
	<table>
		<caption class="sr">{caption}</caption>
		<thead>
			<tr>
				{#if selectable}
					<th class="pick" scope="col"><span class="sr">Selected</span></th>
				{/if}
				<th class="lab" scope="col">{labelHeader}</th>
				{#each columns as col (col.key)}
					<th scope="col" class:wide={col.wide}>
						<span>{col.label}{#if col.required}<span class="req" aria-label="required">*</span>{/if}</span>
						{#if onfill}
							<button type="button" class="fill" onclick={() => onfill(col.key)} title="{fillLabel}: {col.label}" aria-label="{fillLabel}: {col.label}">↓</button>
						{/if}
					</th>
				{/each}
				<th class="st" scope="col">Status</th>
			</tr>
		</thead>
		<tbody>
			{#each rows as row, r (row.key)}
				<tr class="t-{row.tone ?? ''}" class:on={sel.has(row.key)}>
					{#if selectable}
						<td class="pick">
							<input
								type="checkbox"
								checked={sel.has(row.key)}
								onchange={(e) => onselect?.(row.key, /** @type {HTMLInputElement} */ (e.currentTarget).checked)}
								aria-label="Select {row.label}"
							/>
						</td>
					{/if}
					<th class="lab" scope="row">
						{#if row.href}<a href={row.href}>{row.label}</a>{:else}{row.label}{/if}
					</th>
					{#each columns as col, c (col.key)}
						{@const v = row.cells[col.key] ?? ''}
						{@const err = row.errors?.[col.key] ?? ''}
						<td class:changed={row.changed?.[col.key]} class:bad={!!err} class:wide={col.wide} title={err || undefined}>
							{#if row.locked}
								<span class="ro">{col.options ? optionLabel(col, v) : v}</span>
							{:else if col.type === 'select' || col.type === 'ref'}
								<select
									value={v}
									data-r={r}
									data-c={c}
									aria-label="{col.label}, {row.label}"
									aria-invalid={err ? 'true' : undefined}
									onchange={(e) => onedit(row.key, col.key, /** @type {HTMLSelectElement} */ (e.currentTarget).value)}
									onkeydown={(e) => onKey(e, r, c)}
								>
									<option value="">—</option>
									{#if v && !col.options?.some((o) => o.value === v)}<option value={v}>{v}</option>{/if}
									{#each col.options ?? [] as o (o.value)}<option value={o.value}>{o.label}</option>{/each}
								</select>
							{:else}
								<input
									type={col.type === 'date' ? 'date' : 'text'}
									inputmode={col.type === 'number' ? 'decimal' : col.type === 'email' ? 'email' : undefined}
									value={v}
									data-r={r}
									data-c={c}
									aria-label="{col.label}, {row.label}"
									aria-invalid={err ? 'true' : undefined}
									onchange={(e) => onedit(row.key, col.key, /** @type {HTMLInputElement} */ (e.currentTarget).value)}
									onkeydown={(e) => onKey(e, r, c)}
									onpaste={(e) => onPaste(e, r, c)}
								/>
							{/if}
						</td>
					{/each}
					<td class="st">{row.note ?? ''}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>

<style>
	.wrap {
		max-height: min(68vh, 44rem);
		overflow: auto;
		border: 1px solid #e4dff2;
		border-radius: 12px;
		background: #ffffff;
		overscroll-behavior: contain;
	}
	table {
		border-collapse: separate;
		border-spacing: 0;
		width: max-content;
		min-width: 100%;
		font-size: 13.5px;
		color: var(--ink);
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	th,
	td {
		padding: 0;
		border-bottom: 1px solid #eeeaf6;
		border-right: 1px solid #f3f0f9;
		text-align: left;
		vertical-align: middle;
		white-space: nowrap;
	}
	thead th {
		position: sticky;
		top: 0;
		z-index: 2;
		height: 34px;
		padding: 0 8px;
		background: #f1eef9;
		font-size: 11.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #5e5585;
	}
	thead th > span {
		vertical-align: middle;
	}
	.req {
		margin-left: 2px;
		color: var(--tone-alert);
	}
	.fill {
		margin-left: 4px;
		width: 22px;
		height: 22px;
		border: 1px solid #d9d3ee;
		border-radius: 6px;
		background: #ffffff;
		font: inherit;
		font-size: 12px;
		color: var(--tone-cool);
		cursor: pointer;
		vertical-align: middle;
	}
	.pick {
		position: sticky;
		left: 0;
		z-index: 1;
		width: 36px;
		min-width: 36px;
		max-width: 36px;
		text-align: center;
		background: inherit;
	}
	thead .pick {
		z-index: 3;
	}
	.pick input {
		width: 18px;
		height: 18px;
	}
	.lab {
		position: sticky;
		left: 0;
		z-index: 1;
		min-width: 10rem;
		max-width: 16rem;
		padding: 0 10px;
		overflow: hidden;
		text-overflow: ellipsis;
		background: #fcfbff;
		font-weight: 700;
	}
	.pick + .lab {
		left: 36px;
	}
	thead .lab {
		z-index: 3;
		background: #f1eef9;
	}
	tbody tr {
		background: #ffffff;
	}
	tbody tr.on,
	tbody tr.on .lab {
		background: #f4f1ff;
	}
	.lab a {
		color: inherit;
		text-decoration: none;
	}
	td input,
	td select {
		width: 100%;
		min-width: 8rem;
		height: 36px;
		padding: 0 8px;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
	}
	td.wide input {
		min-width: 14rem;
	}
	td input:focus,
	td select:focus {
		outline: 2px solid var(--tone-cool);
		outline-offset: -2px;
		background: #ffffff;
	}
	td.changed {
		background: #fff4d6;
	}
	td.bad {
		background: var(--tone-alert-tint);
		box-shadow: inset 0 0 0 1.5px var(--tone-alert);
	}
	.ro {
		display: block;
		padding: 0 8px;
		color: var(--ink-3);
	}
	.st {
		min-width: 9rem;
		max-width: 22rem;
		padding: 0 10px;
		white-space: normal;
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.t-ok .st {
		color: #2e7a4f;
		font-weight: 700;
	}
	.t-bad .st {
		color: var(--tone-alert);
		font-weight: 700;
	}
	.t-warn .st {
		color: var(--tone-clay);
		font-weight: 700;
	}
	.t-done .st {
		color: var(--tone-cool);
		font-weight: 700;
	}
	.fill:focus-visible,
	.lab a:focus-visible,
	.pick input:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
