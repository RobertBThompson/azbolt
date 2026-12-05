<script>
	/**
	 * The Asset home (4 Dec 2026): group cards.
	 *
	 * "Assets" with its "+" beside it, then a card for each whole: Money
	 * first and in green, set apart from everything else; then each group
	 * (a book, an app, a property) with its assets inside; then the assets
	 * in no group. Inside a card the assets are ranked Now → Soon → Later,
	 * each with its stage chip at the lower right; Done is behind "Show
	 * done". The sphere switcher at the top is the filter. Open tasks and
	 * Recent changes come in only once they have something to show.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { AddButton, Alert, Blank, Expander, Row, SourceNote, StageCard } from '$lib/kit';
	import { assetOf, categoryName, currentBook, isMoneyUnit, stageOf, valueWithUnit } from '$lib/assets.js';
	import { holderOf, assetHomeList, workHint } from '$lib/asset-board.js';
	import { assetHomeCards } from '$lib/groups.js';
	import { isMoneyCategory } from '$lib/money.js';
	import { saveAssetStage } from '$lib/live.js';
	import { status, shell, work } from '$lib/state.svelte.js';
	import { focusView } from '$lib/focus.js';
	import { withNext } from '$lib/nav.js';
	import { sphereName } from '$lib/rows.js';

	let showDone = $state(false);
	let moreTasks = $state(false);
	let moreRecent = $state(false);
	let moving = $state(false);
	const PEEK = 4;

	const book = $derived(currentBook());
	const live = $derived(status.source === 'live');
	const home = $derived(
		assetHomeList(book, work.tasks, {
			sphere: shell.sphere,
			overlaps: shell.overlaps,
			stage: 'ranked',
			now: new Date(),
			focusView
		})
	);
	const cards = $derived(
		assetHomeCards(home.inSphere, book, (id) => stageOf(assetOf(id, book)), (c) => isMoneyCategory(c))
	);
	const doneCount = $derived(cards.reduce((n, c) => n + c.done.length, 0));
	const taskRows = $derived(moreTasks ? home.todo : home.todo.slice(0, PEEK));
	const recentRows = $derived(moreRecent ? home.recent : home.recent.slice(0, PEEK));
	const where = $derived(shell.sphere && shell.sphere !== 'all' ? sphereName(shell.sphere) : '');

	/** @param {string} id */
	function metaOf(id) {
		const a = assetOf(id, book);
		if (!a) return '';
		const holder = holderOf(id, book);
		return [
			holder ? `Held by ${holder.name}` : 'Needs an owner',
			isMoneyCategory(a.category) ? '' : categoryName(a.category, book),
			a.value != null ? valueWithUnit(a) : ''
		]
			.filter(Boolean)
			.join(' · ');
	}
	/** @param {string} id @param {import('$lib/stages.js').Stage} st */
	async function move(id, st) {
		moving = true;
		await saveAssetStage(id, st);
		moving = false;
	}

	/** @param {import('$lib/tasks.js').Task & { id: string }} t */
	const taskMeta = (t) => [t.when, workHint(t)].filter(Boolean).join(' · ');
</script>

<svelte:head><title>Asset · Chief</title></svelte:head>

{#snippet assetCard(/** @type {string} */ id, /** @type {boolean} */ money)}
	<StageCard
		compact
		t="warm"
		ink={money ? 'var(--tone-ok)' : ''}
		href={money ? `/records/money/accounts/${id}` : `/records/assets/${id}`}
		title={assetOf(id, book)?.name ?? 'Asset'}
		meta={metaOf(id)}
		stage={stageOf(assetOf(id, book))}
		busy={moving}
		onpick={live ? (st) => move(id, st) : null}
	/>
{/snippet}

<Screen>
	<AddButton title="Assets" href={withNext('/records/assets/new', '/records')} label="Add asset" />

	{#if status.error}
		<Alert title={status.error} />
	{/if}

	<div class="gcards">
	{#each cards as c (c.key)}
		{#if c.key === 'none'}
			<!-- Assets in no group stand on their own, each its own card, not
			     inside a "Not in a group" box (Robert, 5 Dec 2026). -->
			{#each c.open as id (id)}
				<div class="solo">{@render assetCard(id, false)}</div>
			{/each}
			{#if showDone}
				{#each c.done as id (id)}
					<div class="solo">{@render assetCard(id, false)}</div>
				{/each}
			{/if}
		{:else}
		<section class="gcard" class:money={c.money} aria-label={c.name}>
			{#if c.href}
				<a class="ghead" href={c.href}>
					<span class="gname">{c.name}</span>
					<span class="gmeta">{[c.kind, `${c.open.length} ${c.open.length === 1 ? 'asset' : 'assets'}`].filter(Boolean).join(' · ')} ›</span>
				</a>
			{:else}
				<div class="ghead">
					<span class="gname">{c.name}</span>
					<span class="gmeta">{c.open.length} {c.open.length === 1 ? 'asset' : 'assets'}</span>
				</div>
			{/if}
			{#each c.open as id (id)}
				{@render assetCard(id, c.money)}
			{:else}
				<p class="gempty">Nothing here yet. Open an asset and choose this group.</p>
			{/each}
			{#if showDone}
				{#each c.done as id (id)}
					{@render assetCard(id, c.money)}
				{/each}
			{/if}
		</section>
		{/if}
	{:else}
		<Blank>Name your first asset. A name is enough.</Blank>
	{/each}
	</div>

	<div class="actions">
		{#if live}<a class="quiet" href="/records/groups/new">+ New group</a>{/if}
		{#if doneCount}
			<button type="button" class="show-done" aria-expanded={showDone} onclick={() => (showDone = !showDone)}>
				{showDone ? 'Hide done' : `Show done (${doneCount})`}
			</button>
		{/if}
	</div>

	{#if where && home.hidden > 0}
		<p class="aside">{home.hidden} more {home.hidden === 1 ? 'asset is' : 'assets are'} in other spheres.</p>
	{/if}

	<!-- Tasks, recent changes and the jumps are the screen's summary: a
	     column of their own on a wide screen (audit M8), at the end here
	     on anything narrower. -->
	{#snippet aside()}
		{#if home.todo.length}
			<Expander label="Open tasks" t="cool" count={home.todo.length} open={true}>
				{#each taskRows as t (t.id)}
					<Row t="cool" href="/work/tasks/{t.id}" title={t.name} meta={taskMeta(t)} trailing="›" />
				{/each}
				{#if home.todo.length > PEEK && !moreTasks}
					<button type="button" class="more" onclick={() => (moreTasks = true)}>
						{home.todo.length - PEEK} more
					</button>
				{/if}
			</Expander>
		{/if}

		{#if home.recent.length}
			<Expander label="Recent changes" t="warm" count={home.recent.length} open={false}>
				{#each recentRows as row (row.id)}
					<Row t={row.kind === 'task' ? 'cool' : 'warm'} href={row.href} title={row.line} trailing={row.when} />
				{/each}
				{#if home.recent.length > PEEK && !moreRecent}
					<button type="button" class="more" onclick={() => (moreRecent = true)}>
						{home.recent.length - PEEK} more
					</button>
				{/if}
			</Expander>
		{/if}

		<nav class="jumps" aria-label="More in Asset">
			<a href="/records/money">Money accounts</a>
			<a href="/records/ownership">Ownership</a>
			<a href="/records/assets">Categories and totals</a>
		</nav>
	{/snippet}
	<SourceNote source={status.source} />
</Screen>

<style>
	.solo {
		display: flex;
		flex-direction: column;
	}
	.gcards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 24rem), 1fr));
		gap: 11px;
		align-items: start;
	}
	/* A whole, as one card with its assets inside. Money is green. */
	.gcard {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px;
		border-radius: var(--r-md);
		border: 1px solid rgba(255, 255, 255, 0.28);
		background: rgba(255, 255, 255, 0.1);
		--pane-line: rgba(30, 20, 90, 0.08);
		--pane-shadow: none;
	}
	.gcard.money {
		background: linear-gradient(180deg, rgba(39, 111, 68, 0.55), rgba(34, 96, 59, 0.35));
		border-color: rgba(160, 230, 190, 0.45);
	}
	.ghead {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		padding: 2px 4px 4px;
		color: var(--on-field);
		text-decoration: none;
		text-shadow: var(--on-field-shade);
	}
	.gname {
		font-family: var(--font-display);
		font-size: 19px;
		font-weight: 700;
	}
	.gmeta {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--on-field-2);
		white-space: nowrap;
	}
	a.ghead:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
		border-radius: 6px;
	}
	.gempty {
		margin: 0 4px;
		font-size: 13.5px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
	}
	.quiet {
		padding: 6px 4px;
		font-size: 14px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.aside {
		margin: 2px 4px 0;
		font-size: 13px;
		font-weight: 600;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.more {
		display: block;
		margin: 4px 0 0;
		padding: 8px 4px;
		border: 0;
		background: transparent;
		font-family: var(--font-display);
		font-size: 14.5px;
		font-weight: 700;
		color: var(--ink-2);
		cursor: pointer;
		text-align: left;
	}
	.more:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.jumps {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		padding: 8px 4px 0;
	}
	.jumps a {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
