<script>
	/**
	 * The ledger as tiles over the scene (Game Bible §13: Cash, Runway,
	 * Assets, Owed in marigold). When a number changes it counts to its new
	 * value, so a choice is felt, not just read.
	 */
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';

	/** @type {{ cash: number, runway: number, worth: number, owed: number }} */
	let { cash, runway, worth, owed } = $props();

	const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const opts = { duration: reduce ? 0 : 900, easing: cubicOut };
	const c = new Tween(0, opts);
	const r = new Tween(0, opts);
	const w = new Tween(0, opts);
	const o = new Tween(0, opts);
	$effect(() => {
		c.target = cash;
		r.target = Math.min(runway, 99);
		w.target = worth;
		o.target = owed;
	});
	const money = (/** @type {number} */ n) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
</script>

<div class="tiles" aria-label="The ledger">
	<div class="tile">
		<span class="ic" aria-hidden="true">●</span>
		<span class="k">Cash</span>
		<strong class:neg={cash < 0}>{money(c.current)}</strong>
	</div>
	<div class="tile">
		<span class="ic" aria-hidden="true">⧗</span>
		<span class="k">Runway</span>
		<strong>{runway >= 99 ? '—' : `${r.current.toFixed(1)} mo`}</strong>
	</div>
	<div class="tile">
		<span class="ic" aria-hidden="true">◆</span>
		<span class="k">Assets</span>
		<strong>{money(w.current)}</strong>
	</div>
	<div class="tile">
		<span class="ic" aria-hidden="true">▤</span>
		<span class="k">Owed</span>
		<strong class="owed">{money(o.current)}</strong>
	</div>
</div>

<style>
	.tiles {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 8px;
	}
	.tile {
		display: grid;
		grid-template-columns: auto 1fr;
		align-items: center;
		column-gap: 6px;
		padding: 10px 12px;
		border-radius: 14px;
		background: rgba(24, 14, 58, 0.62);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
		backdrop-filter: blur(8px);
		-webkit-backdrop-filter: blur(8px);
		color: #f4f0ff;
	}
	.ic {
		font-size: 13px;
		color: var(--pop);
	}
	.k {
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: rgba(244, 240, 255, 0.78);
	}
	strong {
		grid-column: 1 / -1;
		margin-top: 2px;
		font-family: var(--font-display);
		font-size: clamp(17px, 2.6vw, 24px);
		font-weight: 800;
		color: var(--pop);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	strong.neg {
		color: #ff8a70;
	}
	strong.owed {
		color: #ffffff;
	}
	@media (max-width: 30rem) {
		.tiles {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
