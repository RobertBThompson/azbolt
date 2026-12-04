<script>
	/**
	 * A 1–10 level shown small: ten pips, the set ones filled, and the
	 * number in words for screen readers. Not set reads "Not set".
	 * Friendship on the Friend side, Associate on the Associate side.
	 */
	/** @type {{ label: string, value: number|null|undefined }} */
	let { label, value } = $props();
	const n = $derived(typeof value === 'number' && value >= 1 && value <= 10 ? value : 0);
</script>

<span class="level" role="img" aria-label="{label}: {n ? `${n} of 10` : 'not set'}">
	<span class="lb" aria-hidden="true">{label}</span>
	{#if n}
		<span class="pips" aria-hidden="true">
			{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}<span class="pip" class:on={i < n}></span>{/each}
		</span>
		<span class="num" aria-hidden="true">{n}/10</span>
	{:else}
		<span class="unset" aria-hidden="true">Not set</span>
	{/if}
</span>

<style>
	.level {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		color: var(--ink-3);
	}
	.lb {
		font-weight: 700;
	}
	.pips {
		display: inline-flex;
		gap: 2px;
	}
	.pip {
		width: 5px;
		height: 10px;
		border-radius: 2px;
		background: color-mix(in srgb, var(--tone-cool) 18%, transparent);
	}
	.pip.on {
		background: var(--tone-cool);
	}
	.num {
		font-weight: 700;
		color: var(--ink-2);
	}
	.unset {
		font-style: italic;
	}
</style>
