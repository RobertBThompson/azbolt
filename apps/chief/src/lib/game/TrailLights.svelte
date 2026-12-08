<script>
	/**
	 * The trail, season by season (Game Bible §13: "the Trail moving season
	 * to season"): a road that winds across the scene with a light for each
	 * season. Seasons behind you are lit gold, this one glows, the rest
	 * wait in the dark.
	 */

	/** @type {{ total: number, at: number, label: string }} */
	let { total, at, label } = $props();
	const uid = $props.id();

	// Measured, so on a phone the road is drawn shorter and its lights stay big enough to read.
	let width = $state(0);
	const W = $derived(width && width < 520 ? 560 : 1000);
	const H = 120;
	/** A point on the winding road, 0..1 along it. @param {number} t */
	const pt = (t) => ({ x: 30 + t * (W - 60), y: H / 2 + Math.sin(t * Math.PI * 2.2 + 0.6) * (H * 0.28) });
	const road = $derived(
		Array.from({ length: 61 }, (_, i) => {
			const p = pt(i / 60);
			return `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
		}).join(' ')
	);
	const stops = $derived(Array.from({ length: total }, (_, i) => ({ n: i + 1, ...pt(total > 1 ? i / (total - 1) : 0.5) })));
	const lit = $derived(stops.filter((s) => s.n < at));
	const litRoad = $derived(at > 1 ? `M${pt(0).x},${pt(0).y} ` + lit.map((s) => `L${s.x.toFixed(1)},${s.y.toFixed(1)}`).join(' ') : '');
</script>

<div class="wrap" bind:clientWidth={width}>
<svg class="trail" viewBox="0 0 {W} {H}" role="img" aria-label={label} preserveAspectRatio="xMidYMid meet">
	<defs>
		<filter id="glow-{uid}" filterUnits="userSpaceOnUse" x="-20" y="-20" width={W + 40} height={H + 40}>
			<feGaussianBlur stdDeviation="4" result="b" />
			<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
		</filter>
	</defs>
	<path d={road} class="road" />
	{#if litRoad}<path d={litRoad} class="road lit" />{/if}
	{#each stops as s (s.n)}
		<g class="stop" class:past={s.n < at} class:now={s.n === at} transform="translate({s.x},{s.y})">
			{#if s.n === at}<circle r="17" class="halo" filter="url(#glow-{uid})" />{/if}
			<circle r={s.n === at ? 13 : 10} class="dot" filter={s.n <= at ? `url(#glow-${uid})` : undefined} />
			<text y="4">{s.n}</text>
		</g>
	{/each}
</svg>
</div>

<style>
	.wrap {
		width: 100%;
	}
	.trail {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}
	.road {
		fill: none;
		stroke: rgba(255, 255, 255, 0.18);
		stroke-width: 6;
		stroke-linecap: round;
		stroke-dasharray: 2 10;
	}
	.road.lit {
		stroke: rgba(255, 200, 90, 0.75);
		stroke-dasharray: none;
		stroke-width: 4;
	}
	.dot {
		fill: rgba(30, 20, 60, 0.85);
		stroke: rgba(255, 255, 255, 0.35);
		stroke-width: 2;
	}
	.past .dot {
		fill: #f2b632;
		stroke: #ffe2a0;
	}
	.now .dot {
		fill: #ffd36b;
		stroke: #ffffff;
		stroke-width: 3;
	}
	.halo {
		fill: rgba(255, 196, 80, 0.45);
		animation: pulse 2.2s ease-in-out infinite;
		transform-origin: center;
		transform-box: fill-box;
	}
	text {
		font-size: 11px;
		font-weight: 800;
		text-anchor: middle;
		fill: rgba(255, 255, 255, 0.7);
	}
	.past text,
	.now text {
		fill: #3a2600;
	}
	@keyframes pulse {
		50% {
			transform: scale(1.35);
			opacity: 0.4;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.halo {
			animation: none;
		}
	}
</style>
