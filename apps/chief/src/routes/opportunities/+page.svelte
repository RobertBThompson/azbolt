<script>
	/**
	 * B2 Today — T2 Opportunities.
	 * Suggestions with their evidence attached, never automations. Same
	 * approval posture as Quick Jot: Chief noticed, Chief did not act.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Row, Note } from '$lib/kit';
	import { OPPORTUNITIES } from '$lib/data.js';

	const noticed = Object.entries(OPPORTUNITIES);
</script>

<svelte:head><title>Opportunities · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<Banner
		t="cool"
		title="{noticed.length} {noticed.length === 1 ? 'thing' : 'things'} Chief noticed"
		meta="Patterns across records you already have."
	/>
	{#each noticed as [id, o] (id)}
		<Row t="cool" href="/opportunities/{id}" title={o.name} meta={o.meta} trailing="›" />
	{/each}
	<Note>Dismissing one tells Chief why, and that reason is visible in placement rules.</Note>
</Screen>
