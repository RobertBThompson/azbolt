<script>
	import { initials } from '$lib/logic/lean.js';
	import { app } from '$lib/state/app.svelte.js';
	import { ui } from '$lib/state/ui.svelte.js';
	import ScoreRow from './ScoreRow.svelte';
	import TypeTag from './TypeTag.svelte';

	/** @type {{ en: import('$lib/data/seed.js').Entity }} */
	let { en } = $props();
	let saved = $derived(!!app.saved[en.id]);

	function save() {
		const on = app.toggleSave(en.id);
		ui.toast(on ? 'Saved to your Me page' : 'Removed from saved');
	}
</script>

<article class="card">
	<div class="card-top">
		<div class="avatar" style="background:{en.color}" aria-hidden="true">{initials(en.name)}</div>
		<div style="min-width:0">
			<TypeTag type={en.type} coverage={en.coverage} />
			<h3 style="margin-top:5px">{en.name}</h3>
			<div class="sub">{en.sub}</div>
		</div>
		<button type="button" class="save-btn" aria-pressed={saved} aria-label="Save {en.name}" onclick={save}>{saved ? '★' : '☆'}</button>
	</div>
	<div class="scores">
		<ScoreRow label="Fiscal" value={en.fiscal} range={en.fiscalRange} />
		<ScoreRow label="Social" value={en.social} range={en.socialRange} />
	</div>
	<div class="card-foot">
		<button type="button" class="evidence-btn" onclick={() => ui.openEvidence(en.id)}>Evidence · {en.evidence} sources</button>
		<a class="evidence-btn" href="/entity/{en.id}">Full profile →</a>
		<span class="conf">Confidence <b>{en.confidence}%</b></span>
	</div>
</article>
