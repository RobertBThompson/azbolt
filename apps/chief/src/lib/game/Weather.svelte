<script>
	/**
	 * Weather over a scene: hail, rain or embers, falling or rising. Only
	 * decoration (hidden from screen readers), and still for anyone who
	 * asks for less motion.
	 */

	/** @type {{ kind: import('./art.js').Weather, count?: number }} */
	let { kind, count = 36 } = $props();

	// The same scatter every time, so it does not jump on a redraw.
	const drops = $derived(
		Array.from({ length: kind === 'none' ? 0 : count }, (_, i) => {
			const r = (/** @type {number} */ n) => ((Math.sin((i + 1) * n) * 10000) % 1 + 1) % 1;
			return { x: r(12.9898) * 100, d: 0.7 + r(78.233) * 1.2, delay: -r(39.425) * 3, s: 0.6 + r(4.21) * 0.8 };
		})
	);
</script>

{#if kind !== 'none'}
	<div class="wx wx-{kind}" aria-hidden="true">
		{#each drops as p, i (i)}
			<span style="left:{p.x}%;animation-duration:{p.d * (kind === 'embers' ? 3 : 1)}s;animation-delay:{p.delay}s;--s:{p.s}"></span>
		{/each}
	</div>
{/if}

<style>
	.wx {
		position: absolute;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
	}
	span {
		position: absolute;
		top: -6%;
		display: block;
		animation-name: fall;
		animation-timing-function: linear;
		animation-iteration-count: infinite;
	}
	.wx-hail span {
		width: calc(6px * var(--s));
		height: calc(6px * var(--s));
		border-radius: 50%;
		background: rgba(240, 246, 255, 0.92);
		box-shadow: 0 0 4px rgba(255, 255, 255, 0.7);
	}
	.wx-rain span {
		width: 1.5px;
		height: calc(22px * var(--s));
		background: linear-gradient(transparent, rgba(200, 220, 255, 0.75));
		transform: rotate(12deg);
	}
	.wx-embers span {
		top: auto;
		bottom: -4%;
		width: calc(4px * var(--s));
		height: calc(4px * var(--s));
		border-radius: 50%;
		background: #ffb347;
		box-shadow: 0 0 6px #ff7a1a;
		animation-name: rise;
	}
	@keyframes fall {
		to {
			transform: translateY(115cqh) rotate(12deg);
		}
	}
	@keyframes rise {
		0% {
			opacity: 0;
			transform: translate(0, 0);
		}
		20% {
			opacity: 1;
		}
		100% {
			opacity: 0;
			transform: translate(12px, -90cqh);
		}
	}
	.wx {
		container-type: size;
	}
	@media (prefers-reduced-motion: reduce) {
		span {
			animation: none;
			opacity: 0.5;
			top: calc(var(--s) * 60%);
		}
		.wx-embers span {
			bottom: calc(var(--s) * 30%);
		}
	}
</style>
