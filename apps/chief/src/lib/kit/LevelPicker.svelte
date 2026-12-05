<script>
	/**
	 * Pick a 1–10 level by tapping a bar: the same ten bars the People
	 * cards show, so what you set is what you see. Tapping the set bar
	 * again clears it. Replaces a "3 of 10" drop-down.
	 *
	 * Each bar is a radio in one group, so arrow keys move along it and a
	 * screen reader hears "Friendship, 3 of 10".
	 *
	 * @type {{
	 *   label: string, value: number|null|undefined,
	 *   onpick?: (v: number|null) => void, busy?: boolean, ink?: string
	 * }}
	 */
	let { label, value, onpick, busy = false, ink = 'var(--tone-cool)' } = $props();
	const n = $derived(typeof value === 'number' && value >= 1 && value <= 10 ? value : 0);
	/** What is shown while a save is under way. */
	let shown = $state(0);
	$effect(() => {
		shown = n;
	});

	/** @param {number} v */
	function pick(v) {
		if (busy) return;
		const next = v === shown ? null : v;
		shown = next ?? 0;
		onpick?.(next);
	}

	/** @param {KeyboardEvent} e @param {number} v */
	function keys(e, v) {
		let to = 0;
		if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to = Math.min(10, v + 1);
		else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to = Math.max(1, v - 1);
		else return;
		e.preventDefault();
		pick(to);
		/** @type {HTMLElement|null} */ (
			/** @type {HTMLElement} */ (e.currentTarget).parentElement?.children[to - 1] ?? null
		)?.focus();
	}
</script>

<div class="lp" style="--level-ink:{ink}">
	<div class="head">
		<span class="label" id="lp-{label}">{label}</span>
		<span class="val">{shown ? `${shown} of 10` : 'Not set · tap a bar'}</span>
	</div>
	<div class="bars" role="radiogroup" aria-labelledby="lp-{label}">
		{#each Array.from({ length: 10 }, (_, i) => i + 1) as v (v)}
			<button
				type="button"
				role="radio"
				aria-checked={shown === v}
				aria-label="{v} of 10"
				tabindex={(shown || 1) === v ? 0 : -1}
				class:on={v <= shown}
				disabled={busy}
				onclick={() => pick(v)}
				onkeydown={(e) => keys(e, v)}
			>
				<span class="bar" style="height:{10 + v * 2}px"></span>
			</button>
		{/each}
	</div>
</div>

<style>
	.lp {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px 14px;
		border-radius: 16px;
		background: var(--glass);
		border: 1px solid var(--glass-line);
		color: var(--ink);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 10px;
	}
	.label {
		font-weight: 700;
		font-size: 15px;
	}
	.val {
		font-size: 13.5px;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
	.bars {
		display: grid;
		grid-template-columns: repeat(10, minmax(0, 1fr));
		align-items: end;
	}
	button {
		min-height: 44px;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		padding: 0 0 4px;
		border: 0;
		background: none;
		cursor: pointer;
	}
	button:focus-visible {
		outline: 2px solid var(--level-ink);
		outline-offset: -2px;
		border-radius: 8px;
	}
	.bar {
		width: min(16px, 70%);
		border-radius: 3px;
		background: color-mix(in srgb, var(--ink-3) 18%, transparent);
		transition: background 0.12s;
	}
	button.on .bar {
		background: var(--level-ink);
	}
	button:disabled {
		cursor: default;
	}
</style>
