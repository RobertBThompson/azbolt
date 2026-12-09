<script>
	import { scoreFill, signed, leanWord, toPct } from '$lib/logic/lean.js';
	import { axisDisplay } from '$lib/logic/measure.js';

	/** @type {{ label: string, value: number, range?: [number, number] }} */
	let { label, value, range } = $props();

	let d = $derived(axisDisplay(value, range));
	let f = $derived(scoreFill(value));
</script>

<div class="score-row">
	<span>{label}</span>
	{#if d.kind === 'range'}
		<!-- Contested: a range, never a point. -->
		<span class="track"><span class="fill contested" style="left:{toPct(d.low)}%;width:{(d.high - d.low) / 2}%"></span></span>
		<span class="score-val">{signed(d.low)} to {signed(d.high)}</span>
	{:else}
		<span class="track"><span class="fill" style="left:{f.left}%;width:{f.width}%;background:{f.color}"></span><span class="knob" style="left:{f.pct}%"></span></span>
		<span class="score-val">{signed(value)} · {leanWord(value)}</span>
	{/if}
</div>
