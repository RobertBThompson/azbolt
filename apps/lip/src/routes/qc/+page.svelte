<script>
	import { QC_ITEMS } from '$lib/data/seed.js';
	import { signed } from '$lib/logic/lean.js';
	import { app } from '$lib/state/app.svelte.js';
	import QcCard from '$lib/components/QcCard.svelte';
</script>

<svelte:head><title>LIP — QC — Verify</title></svelte:head>

<section class="view active" id="view-qc" aria-label="Quality control">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">QC — Verify</h1>
	<p style="color:var(--ink-2);margin:0 0 6px;font-size:15px;line-height:1.6;max-width:660px">Placements waiting on a second pair of eyes. Reviewers are deliberately assigned work that leans against them. Your verdicts are recorded against the evidence, not against the crowd.</p>
	{#if app.user}
		<div class="gate-note gate-ok">Your position: Fiscal {signed(app.user.fiscal)} · Social {signed(app.user.social)}. QC will lean your assignments against that — that's the design, not a bug.</div>
	{:else}
		<div class="gate-note gate-ok">You haven't taken the quiz yet, so QC shows you the full queue with no assumed lean. <a class="link-btn strong" href="/quiz">Take the quiz →</a></div>
	{/if}
	<div class="grid" style="margin-top:16px">
		{#each QC_ITEMS as it, i (it.claim)}<QcCard item={it} index={i} />{/each}
	</div>
</section>
