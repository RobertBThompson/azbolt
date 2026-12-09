<script>
	import { CAMPAIGNS } from '$lib/data/seed.js';
	import CampaignCard from '$lib/components/CampaignCard.svelte';
</script>

<svelte:head><title>LIP — Act</title></svelte:head>

<section class="view active" id="view-act" aria-label="Act">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">Act — together, when it's earned</h1>
	<p style="color:var(--ink-2);margin:0 0 18px;font-size:15px;line-height:1.6;max-width:660px">A boycott opens only when two gates clear: the evidence bar (30+ checked sources) and the people bar (500 people, pledges included). Before the gate opens you can pledge support — a pledge is non-binding and is not joining. Joining opens only when both bars are met. There is no override — if a gate hasn't cleared, joining stays closed and the card says exactly what's missing.</p>
	<div class="grid">
		{#each CAMPAIGNS as cp, i (cp.title)}<CampaignCard {cp} index={i} />{/each}
	</div>
</section>
