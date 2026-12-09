<script>
	import { entityById, VERDICTS } from '$lib/data/seed.js';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';
	import TypeTag from './TypeTag.svelte';

	/** @type {{ item: import('$lib/data/seed.js').QcItem, index: number }} */
	let { item, index } = $props();
	let en = $derived(entityById(item.entity));
	let mine = $derived(app.verdicts[String(index)]);

	/** @param {string} v */
	function pick(v) {
		app.setVerdict(index, v);
		ui.toast('Verdict recorded: “' + v + '” — it\'s on your Me page');
	}
</script>

{#if en}
	<article class="card qc-card">
		<TypeTag type={en.type} coverage={en.coverage} />
		<h3 style="margin:8px 0 4px">{item.claim}</h3>
		<p style="margin:0;color:var(--ink-2);font-size:13.5px;line-height:1.6">{item.detail}</p>
		<div class="card-foot" style="margin-top:10px">
			<button type="button" class="evidence-btn" onclick={() => ui.openEvidence(item.entity)}>Read the evidence first</button>
			<span class="conf">{item.votes}</span>
		</div>
		<div class="verdicts" role="group" aria-label="Your verdict">
			{#each VERDICTS as v (v)}
				<button type="button" class="verdict" aria-pressed={mine === v} onclick={() => pick(v)}>{v === 'Holds up' ? '✓ ' : ''}{v}</button>
			{/each}
		</div>
	</article>
{/if}
