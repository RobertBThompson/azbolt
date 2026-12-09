<script>
	import { THREADS } from '$lib/data/seed.js';
	import DebateThread from '$lib/components/DebateThread.svelte';
</script>

<svelte:head><title>LIP — Debate</title></svelte:head>

<section class="view active" id="view-debate" aria-label="Debate">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">Debate</h1>
	<p style="color:var(--ink-2);margin:0 0 8px;font-size:15px;line-height:1.6;max-width:660px">Disagreement is the quality control. Each thread is tied to one placement, and the strongest counter-argument gets pinned by reviewers — not by votes alone.</p>
	<div>
		{#each THREADS as t, i (t.title)}<DebateThread thread={t} index={i} />{/each}
	</div>
</section>
