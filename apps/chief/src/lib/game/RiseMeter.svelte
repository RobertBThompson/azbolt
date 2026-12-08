<script>
	/**
	 * The Rise meter (Game Bible §5, §13: "a Force arriving and your Rise
	 * meter meeting it"): reserve, coverage, proof, allies and standing,
	 * stacked into one bar, against the line this force needs. Past the
	 * line: neutralized. Within twenty of it: weathered. Short: a hit.
	 */
	import { onMount } from 'svelte';

	/**
	 * @type {{
	 *   rise: { reserve: number, coverage: number, proof: number, allies: number, standing: number, proven: number, total: number },
	 *   need: number, severity: number, grade: string
	 * }}
	 */
	let { rise, need, severity, grade } = $props();

	const PARTS = /** @type {const} */ ([
		['reserve', 'Reserve', '#f2b632'],
		['coverage', 'Coverage', '#5fd3b8'],
		['proof', 'Proof', '#f0862e'],
		['allies', 'Allies', '#e05568'],
		['standing', 'Standing', '#b49cff'],
		['proven', 'Proven', '#7ad27a']
	]);
	const scale = $derived(Math.max(120, need + 20, rise.total + 10));
	const pct = (/** @type {number} */ n) => `${(n / scale) * 100}%`;
	const shown = $derived(PARTS.filter(([k]) => rise[k] > 0));
	const WORDS = { neutralized: 'Neutralized: losses halved', weathered: 'Weathered: you take it, and stand', hit: 'A hit: losses are heavier, recovery ahead' };

	// Fills from empty when the force arrives.
	let ready = $state(false);
	onMount(() => {
		requestAnimationFrame(() => (ready = true));
	});
</script>

<div class="meter g-{grade}">
	<div class="top">
		<span class="t">Rise meter</span>
		<span class="pills">
			<span class="pill rise">Rise {rise.total}</span>
			<span class="pill">Severity {severity} × 20 = {need}</span>
		</span>
	</div>
	<div class="track" role="img" aria-label="Rise {rise.total} against {need} needed. {WORDS[/** @type {keyof typeof WORDS} */ (grade)] ?? ''}">
		<div class="fill" class:ready>
			{#each shown as [k, , color] (k)}
				<span style="width:{pct(rise[k])};background:{color}"></span>
			{/each}
		</div>
		<span class="mark weather" style="left:{pct(Math.max(0, need - 20))}" title="Weathered from here"></span>
		<span class="mark need" style="left:{pct(need)}"><em>{need}</em></span>
		<span class="mark you" class:ready style="left:{pct(rise.total)}"></span>
	</div>
	<div class="legend">
		{#each shown as [k, label, color] (k)}
			<span><i style="background:{color}"></i>{label} <strong>{rise[k]}</strong></span>
		{/each}
	</div>
	<p class="grade">{WORDS[/** @type {keyof typeof WORDS} */ (grade)] ?? ''}{rise.total >= need ? ` · ${rise.total - need} above the line` : ` · ${need - rise.total} short of the line`}</p>
</div>

<style>
	.meter {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 16px;
		border-radius: 16px;
		background: rgba(20, 12, 50, 0.72);
		border: 1px solid rgba(255, 255, 255, 0.12);
		color: #f4f0ff;
		backdrop-filter: blur(8px);
		-webkit-backdrop-filter: blur(8px);
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.t {
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 800;
	}
	.pills {
		display: flex;
		gap: 6px;
	}
	.pill {
		padding: 3px 10px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.12);
		font-size: 12.5px;
		font-weight: 700;
	}
	.pill.rise {
		background: var(--pop);
		color: #2a1a00;
	}
	.track {
		position: relative;
		height: 16px;
		margin: 4px 0 18px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.1);
	}
	.fill {
		display: flex;
		height: 100%;
		width: 0;
		overflow: hidden;
		border-radius: 999px;
		transition: width 1.1s cubic-bezier(0.2, 0.8, 0.2, 1);
	}
	.fill.ready {
		width: 100%;
	}
	.fill span {
		flex: none;
		height: 100%;
	}
	.mark {
		position: absolute;
		top: -5px;
		bottom: -5px;
		width: 2px;
		transform: translateX(-1px);
		background: #ffffff;
	}
	.mark em {
		position: absolute;
		top: 24px;
		left: 50%;
		transform: translateX(-50%);
		font-style: normal;
		font-size: 11.5px;
		font-weight: 800;
		white-space: nowrap;
	}
	.mark.weather {
		width: 0;
		border-left: 2px dashed rgba(255, 255, 255, 0.45);
		background: none;
	}
	.mark.need em::after {
		content: ' needed';
		font-weight: 600;
		opacity: 0.8;
	}
	.mark.you {
		background: var(--pop);
		box-shadow: 0 0 10px var(--pop);
		opacity: 0;
		transition: opacity 0.4s 0.9s;
	}
	.mark.you.ready {
		opacity: 1;
	}
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
		font-size: 12.5px;
		color: rgba(244, 240, 255, 0.85);
	}
	.legend i {
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 5px;
		border-radius: 50%;
	}
	.grade {
		margin: 0;
		font-size: 14px;
		font-weight: 800;
	}
	.g-neutralized .grade {
		color: #7ad27a;
	}
	.g-weathered .grade {
		color: var(--pop);
	}
	.g-hit .grade {
		color: #ff8a70;
	}
	@media (prefers-reduced-motion: reduce) {
		.fill,
		.mark.you {
			transition: none;
		}
	}
</style>
