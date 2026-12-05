<script>
	/**
	 * A section heading. Sentence case at heading size so it reads as a
	 * chapter title, not a control (audit M4). Tracked caps are kept for
	 * small field labels only.
	 *
	 * `action` puts a small link at the right of the heading ("+ Add",
	 * "Edit", "See all"), so a section's own action sits on its head
	 * rather than as another full-width button under it (audit M2).
	 * @type {{ label: string, count?: number|null, t?: string, size?: 'default'|'large', action?: { href: string, label: string, aria?: string }|null }}
	 */
	let { label, count = null, t = 'neutral', size = 'default', action = null } = $props();
	import { tone } from './tone.js';
	const c = $derived(tone(t));
</script>

<div class="head" class:large={size === 'large'} style="--t-ink:{c.ink}">
	<span class="bar"></span>
	<h2>{label}</h2>
	{#if count !== null}<span class="count">{count}</span>{/if}
	{#if action}
		<a class="act" href={action.href} aria-label={action.aria || undefined}>{action.label}</a>
	{/if}
</div>

<style>
	.head {
		display: flex;
		align-items: center;
		gap: 9px;
		padding: 12px 2px 2px;
	}
	/* A new section starts further from what came before than rows sit
	   from each other, so the heading belongs to what follows it. */
	.head:not(:first-child) {
		padding-top: 24px;
	}
	.bar {
		width: 4px;
		height: 18px;
		border-radius: 3px;
		/* These headings sit on the field, not on paper. The tone colours
		   were mixed for a light ground and go muddy on violet, so the
		   bar is lifted toward white while keeping its hue. */
		background: color-mix(in srgb, var(--t-ink) 40%, #ffffff);
		box-shadow: 0 0 10px color-mix(in srgb, var(--t-ink) 40%, #ffffff);
	}
	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 19px;
		font-weight: 700;
		letter-spacing: -0.01em;
		line-height: 1.2;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.count {
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--on-field-2);
	}
	.act {
		margin-left: auto;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		padding: 0 4px 0 12px;
		font-family: var(--font-body, inherit);
		font-size: 15px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: none;
		white-space: nowrap;
	}
	.act:hover {
		text-decoration: underline;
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
