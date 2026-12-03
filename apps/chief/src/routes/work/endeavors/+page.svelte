<script>
	/**
	 * B3 Work — W1 Endeavors.
	 * Each row carries the next action, not just a percentage. A list of
	 * progress bars tells you nothing you can act on.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import {
		Hero,
		Banner,
		Tabs,
		Row,
		Seg,
		Alert,
		Btn,
		Note,
		Blank,
		FocusNote,
		SourceNote
	} from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { ACTION_LENSES, ENDEAVOR_STAGES, nextOn, progressOf, spheresOf } from '$lib/work.js';
	import { inFocus, outOfView } from '$lib/spheres.svelte.js';
	import { endeavorThrough } from '$lib/inSight.js';
	import { work, kept, load, orgOf } from '$lib/work.svelte.js';

	/* The tab is kept in the address, as on Tasks, so coming back from an
	   endeavor, or from adding one, returns to the tab it is on. */
	const active = $derived(
		Math.max(
			0,
			ENDEAVOR_STAGES.findIndex((s) => s.toLowerCase() === $page.url.searchParams.get('stage'))
		)
	);
	/** @param {number} i */
	const pick = (i) =>
		goto(i ? `/work/endeavors?stage=${ENDEAVOR_STAGES[i].toLowerCase()}` : '/work/endeavors', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	/** @type {Record<string, string>} */
	const EMPTY = {
		Now: 'Nothing under way.',
		Soon: 'Nothing coming up soon.',
		Later: 'Nothing set aside for later.',
		Done: 'Nothing finished yet.'
	};
	/** The endeavor just added, brought into view and ringed. */
	const added = $derived($page.url.searchParams.get('added') ?? '');
	let keep = $state(0);
	const view = $derived($page.url.searchParams.get('state') ?? 'default');
	const stage = $derived(ENDEAVOR_STAGES[active]);
	/** @param {import('$lib/work.js').Endeavor} e */
	const ofEndeavor = (e) => spheresOf(e, work.orgs);
	const inStage = $derived(work.endeavors.filter((e) => e.stage === stage));
	/* One step out (step 6): an endeavor of an organization owned or
	   managed from here, or led from here, stays in, quiet, saying how. */
	const list = $derived(inFocus(inStage, ofEndeavor, endeavorThrough));
	const none = $derived(kept() && work.endeavors.length === 0);
	const tabs = $derived(
		ENDEAVOR_STAGES.map((s) => {
			const n = inFocus(
				work.endeavors.filter((e) => e.stage === s),
				ofEndeavor,
				endeavorThrough
			).length;
			return s === 'Done' || !n ? s : `${s} ${n}`;
		})
	);

	/**
	 * What to act on, not just how far along: the share done, then the
	 * next task. Both come from the endeavor's own tasks.
	 * @param {import('$lib/work.js').Endeavor} e
	 */
	function line(e) {
		const p = progressOf(e.id, work.tasks);
		const next = nextOn(e.id, work.tasks);
		return [
			orgOf(e.organization)?.name,
			p.share === null ? 'no tasks yet' : `${p.done} of ${p.total} done`,
			e.stage !== 'Done' && next ? `next: ${next.name}` : ''
		]
			.filter(Boolean)
			.join(' · ');
	}
</script>

<svelte:head><title>Endeavors · Chief</title></svelte:head>

<Screen>
	<LensSwitch label="Action view" items={ACTION_LENSES} at="/work/endeavors" />

	{#if view === 'empty' || none}
		<!-- The empty state is the glossary: this is where the word
		     "endeavor" is finally introduced, with right and wrong phrasing. -->
		<Hero
			t="cool"
			title="No endeavors yet"
			meta="An endeavor is a thing you want to be true — “the site is live”, not “website”."
		/>
		<Banner t="cool" title="Good" meta="“Customers can buy without emailing us”" />
		<Btn t="cool" href="/work/endeavors/new" label="Name one outcome" />
		{#if !none}
			<Btn primary={false} href="/work/endeavors" label="See an example" />
		{/if}
	{:else if view === 'conflict'}
		<!-- A conflict is a choice, not an error dialog. One bad row does
		     not lock the screen. -->
		<Alert
			title="One endeavor is out of sync"
			meta="“Build pilot” changed on another device while you were offline."
		/>
		<Row
			t="cool"
			title="Build pilot"
			meta="Two versions · edited 4 hours apart"
			trailing="Review"
		/>
		<Seg t="cool" a="Keep mine" b="Keep theirs" bind:active={keep} />
		<Row
			t="cool"
			href="/work/endeavors/website"
			title="Website launch"
			meta="68% · next: approve homepage"
			trailing="›"
		/>
		<Note>Nothing is overwritten until you choose. Both versions stay in placement history.</Note>
	{:else}
		<Tabs items={tabs} {active} onpick={pick} />
		<Btn
			t="cool"
			href={stage === 'Now' || stage === 'Done'
				? '/work/endeavors/new'
				: `/work/endeavors/new?stage=${stage.toLowerCase()}`}
			label={stage === 'Now' || stage === 'Done'
				? 'New endeavor'
				: `New endeavor for ${stage.toLowerCase()}`}
		/>
		<FocusNote
			what="endeavors here"
			quiet={list.filter((x) => x.quiet).length}
			hidden={outOfView(inStage, ofEndeavor, endeavorThrough)}
		/>
		{#each list as { item: e, quiet, through } (e.id)}
			<Row
				t="cool"
				href="/work/endeavors/{e.id}"
				title={e.name}
				meta={quiet ? `${through} · ${line(e)}` : line(e)}
				trailing="›"
				{quiet}
				marked={e.id === added}
			/>
		{:else}
			{#if work.source !== 'error'}
				<Blank>
					{EMPTY[stage]}
				</Blank>
			{/if}
		{/each}
		<SourceNote source={work.source} error={work.error} onretry={load} />
	{/if}
</Screen>
