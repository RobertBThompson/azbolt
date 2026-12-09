<script>
	import { ENTITIES } from '$lib/data/seed.js';
	import { exploreList } from '$lib/logic/feed.js';
	import { app } from '$lib/state/app.svelte.js';
	import EntityCard from '$lib/components/EntityCard.svelte';

	const types = [
		{ id: 'all', label: 'All' },
		{ id: 'Company', label: 'Companies' },
		{ id: 'Candidate', label: 'Candidates' },
		{ id: 'Bill', label: 'Bills' },
		{ id: 'Idea', label: 'Ideas' }
	];
	let list = $derived(exploreList(ENTITIES, app.typeFilter, app.search));
</script>

<svelte:head><title>LIP — Explore</title></svelte:head>

<section class="view active" id="view-explore" aria-label="Explore">
	<h1 class="serif" style="font-size:32px;margin:4px 0 6px">Explore the map</h1>
	<p style="color:var(--ink-2);margin:0 0 6px;font-size:15px;line-height:1.6;max-width:640px">Every company, candidate, bill, and idea LIP has measured — with the evidence behind each placement one tap away.</p>
	<div class="search-row">
		<input type="search" placeholder="Search a company, candidate, bill, or idea…" aria-label="Search entities" bind:value={app.search} />
	</div>
	<div class="chips" role="group" aria-label="Filter by type">
		{#each types as t (t.id)}
			<button class="chip" type="button" aria-pressed={app.typeFilter === t.id} onclick={() => (app.typeFilter = t.id)}>{t.label}</button>
		{/each}
	</div>
	{#if list.length}
		<div class="grid cols2" style="margin-top:16px">
			{#each list as en (en.id)}<EntityCard {en} />{/each}
		</div>
	{:else}
		<div class="empty" style="margin-top:16px">Nothing matches that search yet.<br />Try a shorter name, or clear the filters above.</div>
	{/if}
</section>
