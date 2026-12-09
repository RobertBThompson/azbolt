<script>
	import { ENTITIES, LABEL_OFFSETS, DEFAULT_LABEL_OFFSET, LEGEND } from '$lib/data/seed.js';
	import { toPct, shortName } from '$lib/logic/lean.js';
	import { app } from '$lib/state/app.svelte.js';
</script>

<!--
	The compass plots Expressed Position only. Support footprint and boycott
	pressure are separate layers elsewhere; they are never folded into a dot.
	The You dot exists only after the quiz — no assumed lean.
-->
<div class="compass" id="compass" role="group" aria-label="Compass plotting measured entities on fiscal and social axes">
	<div class="axis-h"></div>
	<div class="axis-v"></div>
	<div class="ring" style="width:38%;padding-top:38%"></div>
	<div class="ring" style="width:72%;padding-top:72%"></div>
	<div class="corner tl">Fiscal Left<br />Social Left</div>
	<div class="corner tr">Fiscal Right<br />Social Left</div>
	<div class="corner bl">Fiscal Left<br />Social Right</div>
	<div class="corner br">Fiscal Right<br />Social Right</div>
	<span class="axis-label" style="top:8px;left:50%;transform:translateX(-50%)">Social Left ↑</span>
	<span class="axis-label" style="bottom:8px;left:50%;transform:translateX(-50%)">Social Right ↓</span>
	{#each ENTITIES as en (en.id)}
		{@const x = toPct(en.fiscal)}
		{@const y = toPct(en.social)}
		{@const off = LABEL_OFFSETS[en.id] ?? DEFAULT_LABEL_OFFSET}
		<a class="dot" href="/entity/{en.id}" style="left:{x}%;top:{y}%;background:{en.color}" aria-label="Open {en.name}"></a>
		<a class="dot-label" href="/entity/{en.id}" tabindex="-1" style="left:{x}%;top:{y}%;transform:translate(-50%,-50%) translate({off[0]}px,{off[1]}px);border-left:8px solid {en.color}">{shortName(en.name)}</a>
	{/each}
	{#if app.user}
		<span class="dot you" style="left:{toPct(app.user.fiscal)}%;top:{toPct(app.user.social)}%" aria-hidden="true"></span>
		<span class="dot-label below" style="left:{toPct(app.user.fiscal)}%;top:{toPct(app.user.social)}%;background:var(--gold-2)">You</span>
	{/if}
</div>
<div class="compass-legend">
	{#each LEGEND as l (l.label)}
		<span><span class="swatch" style="background:{l.color}"></span>{l.label}</span>
	{/each}
	{#if app.user}
		<span><span class="swatch" style="background:var(--gold-2)"></span>You</span>
	{/if}
</div>
