<script>
	import { MODULES } from '$lib/data/seed.js';
	import Accordion from '$lib/components/Accordion.svelte';
</script>

<svelte:head><title>LIP — Method</title></svelte:head>

<section class="view active" id="view-method" aria-label="Method">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">How LIP works</h1>
	<p style="color:var(--ink-2);margin:0 0 20px;font-size:15px;line-height:1.6;max-width:660px">Measure, Verify, Act. Every module below opens — nothing on this page is decorative.</p>
	<div>
		{#each MODULES as m, i (m.n)}
			<Accordion cls="module" open={i === 0}>
				{#snippet head()}<span class="m-num">{m.n}</span><strong>{m.t}</strong>{/snippet}
				{m.b}
			</Accordion>
		{/each}
	</div>
	<div class="card" style="margin-top:16px">
		<h3 style="margin-top:0">The two axes, plainly</h3>
		<p style="color:var(--ink-2);font-size:14px;line-height:1.65;margin:0"><strong>Fiscal</strong> covers taxes, spending, debt, and regulation — left means more public provision and oversight, right means lower taxes and freer markets. <strong>Social</strong> covers personal liberty, family, faith, and community norms — left means more individual choice, right means more traditional order. A score of 0 is the measured center, not “no opinion”: it means the evidence points both ways in roughly equal measure.</p>
	</div>
</section>
