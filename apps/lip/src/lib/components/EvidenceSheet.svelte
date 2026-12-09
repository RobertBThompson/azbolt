<script>
	import { tick } from 'svelte';
	import { entityById } from '$lib/data/seed.js';
	import { ui } from '$lib/state/ui.svelte.js';

	let en = $derived(ui.evidenceId ? entityById(ui.evidenceId) : null);
	/** @type {HTMLButtonElement | undefined} */
	let closeBtn = $state();

	$effect(() => {
		if (en) tick().then(() => closeBtn?.focus());
	});

	/** @param {KeyboardEvent} e */
	function onKey(e) {
		if (e.key === 'Escape') ui.closeEvidence();
	}
</script>

<svelte:window onkeydown={onKey} />

<!-- Evidence opens in place, never a dead link (live-site fix 1). -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="sheet-backdrop" class:open={!!en} onclick={() => ui.closeEvidence()}></div>
<div class="sheet" class:open={!!en} role="dialog" aria-modal="true" aria-labelledby="sheetTitle" aria-hidden={!en}>
	<button class="close" type="button" aria-label="Close evidence" bind:this={closeBtn} onclick={() => ui.closeEvidence()}>✕</button>
	<p class="eyebrow" style="color:var(--teal-bright)">Evidence — opens here, never a dead link</p>
	<h2 id="sheetTitle">{en ? en.name + ' — evidence' : 'Evidence'}</h2>
	{#if en}
		<p style="color:var(--muted);font-size:13.5px;margin:0">{en.evidence} checked sources in total · showing the {en.evidenceItems.length} that move the score most · Updated {en.updated}</p>
		<div>
			{#each en.evidenceItems as it (it.title)}
				<div class="ev-item">
					<div class="src">{it.src}</div>
					<h4>{it.title}</h4>
					<p>{it.text}</p>
					<div class="points">Moves the score: {it.pts} · Checked by 2 reviewers from opposing leans ✓</div>
				</div>
			{/each}
			<p style="color:var(--muted);font-size:13px;line-height:1.6;margin-top:14px">In the live product each source links to the original document. Until then the full text lives here, in place — no dead ends.</p>
		</div>
	{/if}
</div>
