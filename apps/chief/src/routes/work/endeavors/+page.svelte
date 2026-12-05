<script>
	/**
	 * B3 Work — W1 Endeavors.
	 * Each row carries the next action, not just a percentage. A list of
	 * progress bars tells you nothing you can act on.
	 *
	 * Each endeavor belongs to one organization (decision 16), named on
	 * its row, and its open tasks are counted from the tasks themselves.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { AddButton, Hero, Banner, Row, Seg, Alert, Btn, Note, SourceNote, Blank, StageCard } from '$lib/kit';
	import { ranked, stageSummary, STAGES } from '$lib/stages.js';
	import { saveEndeavorState } from '$lib/live.js';
	import { page } from '$app/stores';
	import { currentBook } from '$lib/assets.js';
	import { focusView } from '$lib/focus.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { ENDEAVOR_STATES, endeavorRows, viewEndeavorSpheres, endeavorStateOf, endeavorStatus, sortByOrgName } from '$lib/tasks.js';
	import { ACTION_LENSES } from '$lib/work-nav.js';
	import { reachNote } from '$lib/reach.js';

	const book = $derived(currentBook());
	const ORGS = $derived(/** @type {Record<string, any>} */ (book.orgs));
	// Now, Soon, Later and Done: the same stages as tasks and assets.
	const rows = $derived(endeavorRows(work.endeavors));
	// The header sphere switcher is the filter (decision 10). This page
	// used to ignore it, so the list never changed.
	const focused = $derived(
		focusView(rows, (e) => viewEndeavorSpheres(e, book), shell.sphere, shell.overlaps).map((r) => r.item)
	);
	// One ranked list, Now → Soon → Later, Done apart (plan section 2, option B).
	const order = $derived(ranked(sortByOrgName(focused, ORGS), (e) => endeavorStateOf(e.state)));
	const summary = $derived(stageSummary(order.counts));
	let showDone = $state(false);
	let moving = $state(false);
	/** @param {string} id @param {import('$lib/stages.js').Stage} st */
	async function move(id, st) {
		moving = true;
		await saveEndeavorState(id, /** @type {any} */ (st));
		moving = false;
	}
	const hidden = $derived(rows.length - focused.length);
	/** @param {import('$lib/tasks.js').Endeavor & { id: string }} e */
	const meta = (e) => {
		// Worked out from its milestones and tasks (decision 20).
		const how = endeavorStatus(e.id, e, work.tasks, work.milestones);
		const n = how.open;
		return [
			how.progress ? `${Math.round(how.progress * 100)}%` : '',
			how.next ? `next: ${how.next.toLowerCase()}` : '',
			`${n} open task${n === 1 ? '' : 's'}`,
			// Reached through ownership (step 5): "through Child2's 1/6".
			e.org ? reachNote({ cls: 'organization', id: e.org }, shell.sphere, book) : ''
		]
			.filter(Boolean)
			.join(' · ');
	};

	let keep = $state(0);
	const view = $derived($page.url.searchParams.get('state') ?? 'default');
</script>

<svelte:head><title>Endeavors · Chief</title></svelte:head>

<Screen>
	<div class="lens-top">
		<LensSwitch label="Action view" items={ACTION_LENSES} at="/work/endeavors" />
		<AddButton href="/work/endeavors/new" label="New endeavor" />
	</div>

	{#if view === 'empty'}
		<!-- The empty state is the glossary: this is where the word
		     "endeavor" is finally introduced, with right and wrong phrasing. -->
		<Hero
			t="cool"
			title="No endeavors yet"
			meta="An endeavor is a thing you want to be true — “the site is live”, not “website”."
		/>
		<Banner t="cool" title="Good" meta="“Customers can buy without emailing us”" />
		<Btn t="cool" href="/work/endeavors/new" label="Name one outcome" />
		<Btn primary={false} href="/work/endeavors" label="See an example" />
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
		<div class="surfaces">
			{#each STAGES.filter((s) => s.key !== 'done') as s (s.key)}
				{@const rows = order.open.filter((e) => endeavorStateOf(e.state) === s.key)}
				{#if rows.length}
					<section class="surface stage-{s.key}" aria-label={s.label}>
						<div class="surface-head"><span class="name">{s.label}</span><span class="meta">{rows.length}</span></div>
						<div class="surface-body">
							{#each rows as e (e.id)}
								<StageCard
									t="cool"
									stage={endeavorStateOf(e.state)}
									href="/work/endeavors/{e.id}"
									title={e.name}
									meta={[ORGS[e.org]?.name ?? '', meta(e)].filter(Boolean).join(' · ')}
									busy={moving}
									onpick={(st) => move(e.id, st)}
								/>
							{/each}
						</div>
					</section>
				{/if}
			{/each}
			{#if !order.open.length}
				<Blank>Nothing open yet.</Blank>
			{/if}
			{#if order.done.length}
				<button type="button" class="show-done" aria-expanded={showDone} onclick={() => (showDone = !showDone)}>
					{showDone ? 'Hide done' : `Show done (${order.done.length})`}
				</button>
				{#if showDone}
					<section class="surface stage-done" aria-label="Done">
						<div class="surface-head"><span class="name">Done</span><span class="meta">{order.done.length}</span></div>
						<div class="surface-body">
							{#each order.done as e (e.id)}
								<StageCard t="cool" stage="done" href="/work/endeavors/{e.id}" title={e.name} meta={ORGS[e.org]?.name ?? ''} busy={moving} onpick={(st) => move(e.id, st)} />
							{/each}
						</div>
					</section>
				{/if}
			{/if}
		</div>
		{#if shell.sphere !== 'all' && hidden}
			<Note>
				{hidden} more in organizations whose spheres have no overlap with this one. All spheres shows everyone.
			</Note>
		{/if}
		<SourceNote source={status.source} />
	{/if}
</Screen>
