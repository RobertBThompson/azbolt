<script>
	/**
	 * A stage heading on Today. Mono caps because these three are the
	 * app's own vocabulary — Throw it, Sphere it, Task it — not ordinary
	 * section labels, and they should read the same way the context name
	 * does in the bar above.
	 */
	/** @type {{ label: string, count?: number|null, t?: string, size?: 'default'|'large' }} */
	let { label, count = null, t = 'neutral', size = 'default' } = $props();
	import { tone } from './tone.js';
	const c = $derived(tone(t));
</script>

<div class="head" class:large={size === 'large'} style="--t-ink:{c.ink}">
	<span class="bar"></span>
	<h2>{label}</h2>
	{#if count !== null}<span class="count">{count}</span>{/if}
</div>

<style>
	.head {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 12px 2px 2px;
	}
	.bar {
		width: 4px;
		height: 15px;
		border-radius: 3px;
		/* These headings sit on the field, not on paper. The tone colours
		   were mixed for a light ground and go muddy on violet, so the
		   bar is lifted toward white while keeping its hue. */
		background: color-mix(in srgb, var(--t-ink) 40%, #ffffff);
		box-shadow: 0 0 10px color-mix(in srgb, var(--t-ink) 40%, #ffffff);
	}
	h2 {
		margin: 0;
		font-family: var(--font-label);
		font-size: 13.5px;
		font-weight: 700;
		letter-spacing: var(--track-label);
		text-transform: uppercase;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.count {
		font-family: var(--font-label);
		font-size: 13.5px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--on-field-2);
	}
	.head.large {
		padding: 22px 2px 10px;
		gap: 10px;
	}
	.head.large .bar {
		width: 5px;
		height: 22px;
	}
	.head.large h2 {
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 700;
		letter-spacing: -0.015em;
		text-transform: none;
	}
	.head.large .count {
		font-family: var(--font-display);
		font-size: 16px;
	}
</style>
