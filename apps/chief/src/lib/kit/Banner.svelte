<script>
	/** @type {{ title: string, meta?: string, t?: string, href?: string|null }} */
	let { title, meta = '', t = 'neutral', href = null } = $props();
	import { tone } from './tone.js';
	const c = $derived(tone(t));
</script>

{#if href}
	<a class="ban" {href} style="--t-ink:{c.ink}; --t-tint:{c.tint}">
		<div class="t">{title}</div>
		{#if meta}<div class="m">{meta}</div>{/if}
	</a>
{:else}
	<div class="ban" style="--t-ink:{c.ink}; --t-tint:{c.tint}">
		<div class="t">{title}</div>
		{#if meta}<div class="m">{meta}</div>{/if}
	</div>
{/if}

<style>
	/* A heading you read, not a box (Robert, 5 Dec 2026): white boxes are
	   for things you tap or type into. A plain banner is text on the field
	   with its tone as a rule down the left; one with a link stays a card,
	   because it is tapped. */
	div.ban {
		padding: 2px 2px 2px 14px;
		border-left: 4px solid color-mix(in srgb, var(--t-ink) 65%, #ffffff);
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	div.ban .t {
		font-family: var(--font-display);
		font-size: 19px;
	}
	div.ban .m {
		color: var(--on-field-2);
	}
	a.ban {
		background: linear-gradient(180deg, #ffffff 0%, var(--t-tint) 78%);
		border: 1px solid color-mix(in srgb, var(--t-ink) 30%, #ffffff);
		border-radius: var(--r-sm);
		padding: 13px 16px;
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset var(--edge) 0 0 var(--t-ink),
			0 1px 2px rgba(30, 20, 90, 0.16),
			0 12px 26px -10px rgba(30, 20, 90, 0.42);
	}
	.t {
		font-size: 16.5px;
		font-weight: 700;
		line-height: 1.3;
	}
	.m {
		font-size: 14.5px;
		line-height: 1.4;
		color: var(--ink-2);
		margin-top: 4px;
	}
	a.ban {
		display: block;
		color: inherit;
		text-decoration: none;
	}
	a.ban:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 3px;
	}
</style>
