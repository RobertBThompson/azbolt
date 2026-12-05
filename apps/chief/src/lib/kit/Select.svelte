<script>
	/**
	 * A labelled choice from a known list.
	 *
	 * The native control, restyled. On a phone it opens the system picker,
	 * which is larger, scrollable and already works with a screen reader
	 * and a switch — none of which a drawn dropdown gets for free.
	 *
	 * Options may carry a `group`, shown as headed sections. A list longer
	 * than twelve gets a filter box above it, so you type a few letters
	 * instead of scrolling (Robert, 5 Dec 2026).
	 */
	/**
	 * @type {{
	 *   label: string,
	 *   options: (string | { value: string, label: string, group?: string })[],
	 *   value?: string,
	 *   placeholder?: string,
	 *   required?: boolean,
	 *   onchange?: ((value: string) => void)|null
	 * }}
	 */
	let {
		label,
		options,
		value = $bindable(''),
		placeholder = 'Choose',
		required = false,
		onchange = null
	} = $props();
	const opts = $derived(
		options.map((o) => (typeof o === 'string' ? { value: o, label: o, group: '' } : { group: '', ...o }))
	);
	let q = $state('');
	const long = $derived(opts.length > 12);
	// The chosen one stays in the list even when the filter would hide it.
	const shown = $derived(
		q.trim()
			? opts.filter((o) => o.value === value || o.label.toLowerCase().includes(q.trim().toLowerCase()))
			: opts
	);
	const groups = $derived.by(() => {
		/** @type {{ name: string, items: typeof opts }[]} */
		const out = [];
		for (const o of shown) {
			let g = out.find((x) => x.name === o.group);
			if (!g) out.push((g = { name: o.group, items: [] }));
			g.items.push(o);
		}
		return out;
	});
</script>

<label class="fld">
	<span class="eyebrow">{label}</span>
	{#if long}
		<input class="filter" type="search" bind:value={q} placeholder="Type to narrow the list ({opts.length})" aria-label="Narrow {label}" />
	{/if}
	<span class="wrap">
		<select bind:value {required} class:unset={!value} onchange={() => onchange?.(value)}>
			<option value="">{q.trim() ? `${shown.length} match${shown.length === 1 ? '' : 'es'}` : placeholder}</option>
			{#each groups as g (g.name)}
				{#if g.name}
					<optgroup label={g.name}>
						{#each g.items as o (o.value)}
							<option value={o.value}>{o.label}</option>
						{/each}
					</optgroup>
				{:else}
					{#each g.items as o (o.value)}
						<option value={o.value}>{o.label}</option>
					{/each}
				{/if}
			{/each}
		</select>
		<span class="chev" aria-hidden="true"></span>
	</span>
</label>

<style>
	.fld {
		display: block;
	}
	.eyebrow {
		display: block;
		margin-bottom: 6px;
		color: var(--label-ink, var(--on-field-2));
	}
	.wrap {
		position: relative;
		display: block;
	}
	.filter {
		width: 100%;
		min-height: 44px;
		margin-bottom: 6px;
		padding: 0 14px;
		border: 1.5px solid var(--input-line);
		border-radius: 999px;
		background: var(--input-bg);
		box-shadow: var(--input-shade);
		font-family: inherit;
		font-size: 16px;
		color: var(--ink);
	}
	select {
		width: 100%;
		min-height: 50px;
		padding: 10px 44px 10px 16px;
		border: 1.5px solid var(--input-line);
		border-radius: var(--r-sm);
		background: var(--input-bg);
		box-shadow: var(--input-shade);
		font-family: inherit;
		font-size: 16.5px;
		color: var(--ink);
		appearance: none;
		-webkit-appearance: none;
		cursor: pointer;
	}
	/* Nothing chosen yet reads as a placeholder, not as an answer. */
	select.unset {
		color: var(--ink-4);
	}
	select:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.chev {
		position: absolute;
		right: 19px;
		top: 50%;
		width: 9px;
		height: 9px;
		border-right: 2.2px solid var(--ink-2);
		border-bottom: 2.2px solid var(--ink-2);
		border-radius: 1px;
		transform: translateY(-70%) rotate(45deg);
		pointer-events: none;
	}
</style>
