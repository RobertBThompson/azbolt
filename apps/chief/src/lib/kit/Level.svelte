<script>
	/**
	 * A 1–10 level as ten bars, the set ones filled (People cards: how
	 * close a friend, how strong an associate). Not set shows ten faint
	 * bars, so the card keeps its shape. The number is read out to
	 * screen readers.
	 */
	/** @type {{ label: string, value: number|null|undefined }} */
	let { label, value } = $props();
	const n = $derived(typeof value === 'number' && value >= 1 && value <= 10 ? value : 0);
</script>

<span class="level" class:unset={!n} role="img" aria-label="{label}: {n ? `${n} of 10` : 'not set'}">
	<span class="bars" aria-hidden="true">
		{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}<span class="bar" class:on={i < n}></span>{/each}
	</span>
	{#if n}<span class="num" aria-hidden="true">{n}</span>{/if}
</span>

<style>
	.level {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 20px;
	}
	.bars {
		display: inline-flex;
		align-items: flex-end;
		gap: 2px;
	}
	.bar {
		width: 6px;
		height: 16px;
		border-radius: 2px;
		background: color-mix(in srgb, var(--level-ink, var(--tone-cool)) 16%, transparent);
	}
	.bar.on {
		background: var(--level-ink, var(--tone-cool));
	}
	.unset .bar {
		background: color-mix(in srgb, var(--ink-3) 12%, transparent);
	}
	.num {
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-2);
		font-variant-numeric: tabular-nums;
	}
</style>
