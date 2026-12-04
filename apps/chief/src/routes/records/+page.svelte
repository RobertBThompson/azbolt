<script>
	/**
	 * The Asset home, by UX level.
	 *
	 * Level 1 is a calm list of names and a way to add one by name.
	 * Level 2 ranks them in one list, Now → Soon → Later, each row with
	 * its stage on its left edge and a small chip to change it; Done is
	 * kept apart behind "Show done" (4 Dec 2026, plan section 2, option B).
	 *
	 * The order down the page (plan 7a): Money set apart, then Groups, then
	 * Categories, then what is in focus. Level 3 shows the
	 * organization and category as quiet chips. Level 4 brings Open
	 * tasks and Recent changes in only once they have something to
	 * show. Value, Owed and Equity stay a small line to the Dash.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { AddButton, Alert, Blank, Expander, Row, SectionHead, SourceNote } from '$lib/kit';
	import { assetOf, currentBook, short, stageOf, valueWithUnit } from '$lib/assets.js';
	import { stageSummary } from '$lib/stages.js';
	import { groupList } from '$lib/groups.js';
	import { categoryUse } from '$lib/asset-board.js';
	import { status, shell, work } from '$lib/state.svelte.js';
	import { focusView } from '$lib/focus.js';
	import { assetHomeList, sphereEquity, tokenTotals, workHint } from '$lib/asset-board.js';
	import { withNext } from '$lib/nav.js';
	import { sphereName } from '$lib/rows.js';
	import AssetHomeRow from './AssetHomeRow.svelte';

	let showDone = $state(false);
	let moreTasks = $state(false);
	let moreRecent = $state(false);
	const PEEK = 4;

	const book = $derived(currentBook());
	const groups = $derived(groupList(book));
	const cats = $derived(categoryUse(book));
	const home = $derived(
		assetHomeList(book, work.tasks, {
			sphere: shell.sphere,
			overlaps: shell.overlaps,
			stage: 'ranked',
			now: new Date(),
			focusView
		})
	);
	const summary = $derived(stageSummary(/** @type {any} */ (home.stageCounts)));
	// Inside a sphere each asset counts by its share (step 5); tokens apart.
	const nowIds = $derived(home.inSphere.filter((id) => stageOf(assetOf(id, book)) === 'now'));
	const fig = $derived(sphereEquity(nowIds, shell.sphere, new Date(), book));
	const tokens = $derived(
		tokenTotals(nowIds, shell.sphere, book)
			.map((t) => valueWithUnit({ unit: t.unit, value: t.total }))
			.join(', ')
	);
	const taskRows = $derived(moreTasks ? home.todo : home.todo.slice(0, PEEK));
	const recentRows = $derived(moreRecent ? home.recent : home.recent.slice(0, PEEK));
	const where = $derived(shell.sphere && shell.sphere !== 'all' ? sphereName(shell.sphere) : '');

	/** @param {import('$lib/tasks.js').Task & { id: string }} t */
	const taskMeta = (t) => [t.when, workHint(t)].filter(Boolean).join(' · ');
</script>

<svelte:head><title>Asset · Chief</title></svelte:head>

<Screen>
	<AddButton href={withNext('/records/assets/new', '/records')} label="Add asset" />

	{#if status.error}
		<Alert title={status.error} />
	{/if}

	<!-- The total first (design audit H1), then Money set apart and the ways into the rest. -->
	<a class="equity" href="/?view=dash">
		<span class="eq-lb">Equity{where ? ' · by share' : ''}</span>
		<span class="eq-fig">{short(fig.equity)}</span>
		<span class="eq-meta">Value {short(fig.value.total)} · Owed {short(fig.owed)}{tokens ? ` · ${tokens}` : ''} · Open the Dash ›</span>
	</a>

	<div class="tiles">
		<Row t="warm" icon="cash" hue="green" href="/records/money" title="Money" meta="Accounts, balances, payments" trailing="›" />
		<Row t="warm" icon="asset" hue="clay" href="/records/ownership" title="Ownership" meta="Who holds what" trailing="›" />
	</div>

	<SectionHead label="Groups" t="warm" count={groups.length || null} />
	{#each groups as g (g.id)}
		<Row t="warm" href="/records/groups/{g.id}" title={g.name} meta={[g.kind, `${g.count} ${g.count === 1 ? 'asset' : 'assets'}`].filter(Boolean).join(' · ')} trailing="›" />
	{:else}
		<p class="aside">A group gathers the assets of one whole across categories: a book, an app, a property. Each asset keeps its own category and owners.</p>
	{/each}
	{#if status.source === 'live'}
		<a class="new-group" href="/records/groups/new">+ New group</a>
	{/if}

	{#if cats.length}
		<Expander label="Categories" t="warm" count={cats.length} open={false}>
			{#each cats as c (c.id)}
				<Row t="warm" href={c.id === 'money' ? '/records/money' : `/records/assets/in/${c.id}`} title={c.name} meta="{c.count} {c.count === 1 ? 'asset' : 'assets'}" trailing="›" />
			{/each}
		</Expander>
	{/if}

	<SectionHead label="In focus" t="warm" />
	{#if home.emptySphere}
		<Blank>Name your first asset. A name is enough.</Blank>
	{:else}
		{#if summary}<p class="stage-counts">{summary}</p>{/if}
		{#if !home.listed.length}
			<Blank>Nothing open. Everything here is done.</Blank>
		{:else}
			<div class="list">
				{#each home.listed as id (id)}
					<AssetHomeRow {id} {book} focus={shell.sphere} />
				{/each}
			</div>
		{/if}
		{#if home.done.length}
			<button type="button" class="show-done" aria-expanded={showDone} onclick={() => (showDone = !showDone)}>
				{showDone ? 'Hide done' : `Show done (${home.done.length})`}
			</button>
			{#if showDone}
				<div class="list">
					{#each home.done as id (id)}
						<AssetHomeRow {id} {book} focus={shell.sphere} />
					{/each}
				</div>
			{/if}
		{/if}
	{/if}

	{#if where && home.hidden > 0}
		<p class="aside">{home.hidden} more {home.hidden === 1 ? 'asset is' : 'assets are'} in other spheres.</p>
	{/if}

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

	<SourceNote source={status.source} />
</Screen>

<style>
	.equity:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.equity {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 14px 18px;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
		color: var(--ink);
		text-decoration: none;
	}
	.eq-lb {
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.eq-fig {
		font-family: var(--font-display);
		font-size: 34px;
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
	}
	.eq-meta {
		font-size: 14px;
		color: var(--ink-2);
	}
	.tiles {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 8px;
	}
	.new-group {
		align-self: flex-start;
		padding: 6px 4px;
		font-size: 14px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.list {
		display: flex;
		flex-direction: column;
		gap: 8px;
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
</style>
