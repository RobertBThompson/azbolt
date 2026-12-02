<script>
	/**
	 * Business plans, signed in: every sphere with its plans, and a way to
	 * start one where there is none. A plan is the sphere's, so it is
	 * started and read from the sphere; this is the same list gathered in
	 * one place (UX levels, 2 Dec: "Business Plans are my mind mapping out
	 * the sphere and its future").
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, PageHead, Row, SectionHead, SourceNote } from '$lib/kit';
	import { listPlans } from '$lib/pb.js';
	import { planLine } from '$lib/plans.js';
	import { placeable } from '$lib/spheres.svelte.js';

	const plans = listPlans();
	const mine = $derived(placeable().filter(([k]) => k !== 'all'));
</script>

<Screen back="/sphere">
	<PageHead eyebrow="Business plans" title="Where each sphere is going" />
	{#await plans}
		<Blank>Reading your plans…</Blank>
	{:then r}
		{#each mine as [key, s] (key)}
			{@const here = r.data.filter((p) => p.sphere === key)}
			<SectionHead label={s.name} count={here.length} />
			{#each here as p (p.id)}
				<Row
					t="warm"
					title={p.title}
					meta={planLine(p)}
					href="/sphere/{key}/plans/{p.id}"
					trailing="›"
				/>
			{:else}
				<Row
					t="neutral"
					title="Start a plan for {s.label}"
					meta="Two points: a title and its purpose"
					href="/sphere/{key}/plans/new"
					trailing="+"
				/>
			{/each}
		{:else}
			<Blank>No spheres yet. Add one on the Sphere tab, then start its plan.</Blank>
		{/each}
		<SourceNote source={r.source} error={r.error} />
	{/await}
</Screen>
