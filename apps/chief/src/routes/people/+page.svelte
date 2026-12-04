<script>
	/**
	 * F1 Directory — D1 People.
	 *
	 * Filtered by sphere, not by a fixed set of labels. "All / Personal /
	 * Work" was a guess at how a life divides; the spheres are the Chief's
	 * own answer to that, and a person can be in several of them — Carmen
	 * is Business and Career, June is Spouse and Family.
	 *
	 * There is no second sphere filter on this page (4 Dec 2026): the
	 * sphere switcher at the top of every screen already weighs and
	 * filters the list.
	 *
	 * Every person is an Organization — type C in the Build vocabulary —
	 * so this is not a different kind of record from the Organizations
	 * lens beside it. It is the Directory filtered to the individuals.
	 *
	 * The sphere in focus (the switcher at the top) weighs the list
	 * (decision 10): people in it first at full weight, people in a close
	 * sphere dimmer and smaller, people only in unrelated spheres out of
	 * the way. All life shows everyone equally.
	 *
	 * Reads from PocketBase when one is reachable and a session is live,
	 * and falls back to the design fixtures otherwise, saying which it used.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { Alert, Field, Level, Row, Btn, SourceNote, EmptyLive, SphereTags, StageChip } from '$lib/kit';
	import { ranked, stageEdge, stageSummary } from '$lib/stages.js';
	import { saveStage } from '$lib/live.js';
	import ContactActions from '$lib/ContactActions.svelte';
	import { listPeople, seedDirectory } from '$lib/pb.js';
	import { shell } from '$lib/state.svelte.js';
	import { focusView } from '$lib/focus.js';
	import { currentBook } from '$lib/assets.js';
	import { BRANCHES, personOrgOf } from '$lib/personorg.js';
	import { rollUp } from '$lib/reach.js';

	const book = $derived(currentBook());

	const LENSES = [
		{ label: 'People', href: '/people', icon: 'people' },
		{ label: 'Organizations', href: '/organizations', icon: 'sphere' }
	];

	let load = $state(listPeople());
	let query = $state('');
	let showDone = $state(false);
	let moving = $state(false);

	/** @param {string} id @param {import('$lib/stages.js').Stage} stage */
	async function move(id, stage) {
		moving = true;
		if (await saveStage('people', id, stage)) load = listPeople();
		moving = false;
	}

	async function seed() {
		await seedDirectory();
		load = listPeople();
	}

	/** @param {any[]} people */
	function visible(people) {
		const q = query.trim().toLowerCase();
		// A parent sphere includes its sub-spheres (step 5).
		const focused = focusView(people, (p) => rollUp(p.spheres ?? [], currentBook()), shell.sphere, shell.overlaps);
		return focused.filter(({ item: p }) => {
			if (!q) return true;
			return `${p.name} ${p.meta ?? ''} ${(p.spheres ?? []).join(' ')}`.toLowerCase().includes(q);
		});
	}
</script>

<svelte:head><title>People · Chief</title></svelte:head>

<Screen search>
	<LensSwitch label="Directory view" items={LENSES} at="/people" />
	<Btn t="cool" href="/people/add" label="+ Add person" />
	<Field label="Search people" placeholder="Name, role, sphere" bind:value={query} />

	{#await load}
		<Row t="cool" title="Loading people…" dot={false} />
	{:then { data, source }}
		{#if source === 'live' && data.length === 0}
			<EmptyLive what="people" onseed={seed} />
		{:else}
			{@const shown = visible(data)}
			{@const order = ranked(shown, (x) => x.item.stage)}
			{#if stageSummary(order.counts)}<p class="stage-counts">{stageSummary(order.counts)}</p>{/if}

			{#snippet card(/** @type {{ item: any, look: any }} */ { item: p, look })}
				{@const assoc = personOrgOf(p.id, book)}
				{@const ao = assoc ? /** @type {any} */ (book.orgs[assoc]) : null}
				<div
					class="person edged"
					class:dim={look.weight < 1}
					style="--look-o:{look.opacity}; --look-s:{look.scale}; --edge-ink:{stageEdge(p.stage, 'var(--tone-cool)')}"
				>
					<!-- Friend | Associate (plan section 6): two halves, each opens its own side. -->
					<div class="halves">
						<div class="half">
							<a class="who" href="/people/{p.id}">
								<span class="side-lb">{BRANCHES.contact.label}</span>
								<span class="nm">{p.name}</span>
								{#if p.meta}<span class="mt">{p.meta}</span>{/if}
							</a>
							<Level label="Friendship" value={p.friendship} />
							<ContactActions phone={p.phone} email={p.email} name={p.name} emailLabel="Personal email" />
						</div>
						<div class="half assoc">
							{#if assoc}
								<a class="who" href="/organizations/{assoc}">
									<span class="side-lb">{BRANCHES.associate.label}</span>
									<span class="nm sm">{ao?.name ?? p.name}</span>
								</a>
								<Level label="Associate" value={ao?.associateLevel} />
								<ContactActions email={ao?.workEmail ?? ''} name={p.name} emailLabel="Work email" />
							{:else}
								<span class="side-lb">{BRANCHES.associate.label}</span>
								<span class="mt">No associate side yet. Open {p.first || p.name} to add it.</span>
							{/if}
						</div>
					</div>
					<div class="foot">
						<SphereTags keys={p.spheres ?? []} size="sm" />
						{#if source === 'live'}
							<StageChip t="cool" stage={p.stage} name={p.name} busy={moving} onpick={(s) => move(p.id, s)} />
						{/if}
					</div>
				</div>
			{/snippet}

			<div class="grid">
				{#each order.open as entry (entry.item.id)}
					{@render card(entry)}
				{/each}
			</div>
			{#if order.done.length}
				<button type="button" class="show-done" aria-expanded={showDone} onclick={() => (showDone = !showDone)}>
					{showDone ? 'Hide done' : `Show done (${order.done.length})`}
				</button>
				{#if showDone}
					<div class="grid">
						{#each order.done as entry (entry.item.id)}
							{@render card(entry)}
						{/each}
					</div>
				{/if}
			{/if}

			{#if shown.length === 0}
				<p class="none">{query.trim() ? 'Nobody matches that search.' : 'Nobody in this sphere yet.'}</p>
			{/if}
			{#if shell.sphere !== 'all' && shown.length < data.length}
				<p class="none">
					{data.length - shown.length} in spheres with no overlap with this one. All spheres shows everyone.
				</p>
			{/if}

			<SourceNote {source} />
		{/if}
	{:catch}
		<Alert
			title="Could not load people"
			meta="Your records could not be reached. Check the connection, then reload."
		/>
	{/await}

</Screen>

<style>
	.person {
		display: flex;
		flex-direction: column;
		gap: 7px;
		padding: 14px 16px 14px 20px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
		text-decoration: none;
		--edge-ink: var(--tone-cool);
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
	}
	/* Close but not in focus: dimmer and smaller, by how close. */
	.person.dim {
		opacity: var(--look-o);
		padding: 10px 14px 10px 18px;
	}
	.person.dim .nm {
		font-size: calc(18px * var(--look-s));
	}
	.person.dim .mt {
		font-size: calc(14.5px * var(--look-s));
	}
	.halves {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 0;
	}
	.half {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 6px;
		min-width: 0;
		padding-right: 12px;
	}
	.half.assoc {
		padding: 0 0 0 12px;
		border-left: 1px solid var(--glass-line);
	}
	.side-lb {
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--tone-cool);
	}
	.nm.sm {
		font-size: 16px;
	}
	.who {
		max-width: 100%;
		overflow-wrap: anywhere;
		min-height: 44px;
		display: flex;
		flex-direction: column;
		gap: 2px;
		text-decoration: none;
		color: inherit;
	}
	.who:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
		border-radius: 6px;
	}
	.nm {
		font-size: 18px;
		font-weight: 700;
		color: var(--ink);
		font-family: var(--font-display);
		letter-spacing: -0.005em;
	}
	.mt {
		font-size: 14.5px;
		color: var(--ink-3);
	}
	.grid {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.none {
		margin: 0;
		padding: 14px 2px;
		text-align: center;
		font-size: 14.5px;
		color: var(--on-field-2);
	}
	/* Desktop. The cards pair up rather than each stretching to a
	   full-width band with one name in it. */
	@media (min-width: 900px) {
		.grid {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}
	}
</style>
