<script module>
	/**
	 * The last list read, kept while the app is open: coming back to People
	 * shows it at once and refreshes underneath, instead of "Loading…"
	 * every time.
	 * @type {any|null}
	 */
	let cached = null;
</script>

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
	import { AddButton, Alert, Field, Level, Row, SourceNote, EmptyLive, StageChip } from '$lib/kit';
	import { sphereOf } from '$lib/spheres.js';
	import { work } from '$lib/state.svelte.js';
	import { stateOf, taskOrg, taskRows } from '$lib/tasks.js';
	import { ranked, stageStrength, stageSummary } from '$lib/stages.js';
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

	/** Reads the list and keeps it for the next visit. */
	const fetchPeople = () =>
		listPeople().then((r) => {
			cached = r;
			return r;
		});
	let load = $state(cached ? Promise.resolve(cached) : fetchPeople());
	if (cached) fetchPeople().then((r) => (load = Promise.resolve(r)), () => {});

	// Cards are drawn a batch at a time as you scroll, not all at once.
	const BATCH = 30;
	let limit = $state(BATCH);
	/** Grows the list when its end comes into view. @param {HTMLElement} node */
	function more(node) {
		const io = new IntersectionObserver(
			(es) => {
				if (es.some((e) => e.isIntersecting)) limit += BATCH;
			},
			{ rootMargin: '600px 0px' }
		);
		io.observe(node);
		return { destroy: () => io.disconnect() };
	}
	let query = $state('');
	let showDone = $state(false);
	let moving = $state(false);

	/** Open tasks on a Person Org: its own and those it does for others. */
	const openTasks = $derived(taskRows(work.tasks).filter((t) => stateOf(t) !== 'done'));
	/** @param {string|null} org */
	const tasksOf = (org) =>
		org ? openTasks.filter((t) => taskOrg(t, work.endeavors) === org || t.doneBy === org).length : 0;
	/**
	 * The card's left edge takes the colour of the person's first sphere
	 * (no sphere tags on the card: the sphere switcher is the filter), faded
	 * by stage.
	 * @param {any} p
	 */
	const edgeOf = (p) => {
		const key = (p.spheres ?? [])[0];
		const ink = key ? sphereOf(key).swatch : 'var(--tone-cool)';
		return `color-mix(in srgb, ${ink} ${stageStrength(p.stage)}%, transparent)`;
	};

	/** @param {string} id @param {import('$lib/stages.js').Stage} stage */
	async function move(id, stage) {
		moving = true;
		if (await saveStage('people', id, stage)) load = fetchPeople();
		moving = false;
	}

	async function seed() {
		await seedDirectory();
		load = fetchPeople();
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
	<div class="top">
		<LensSwitch label="Directory view" items={LENSES} at="/people" />
		<AddButton href="/people/add" label="Add person" />
	</div>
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
				{@const n = tasksOf(assoc)}
				<div
					class="person edged"
					class:dim={look.weight < 1}
					style="--look-o:{look.opacity}; --look-s:{look.scale}; --edge-ink:{edgeOf(p)}"
				>
					<a class="who" href="/people/{p.id}">
						<span class="nm">{p.name}</span>
						{#if p.meta}<span class="mt">{p.meta}</span>{/if}
					</a>
					<!-- Friend | Associate: one name, two sides. Left opens the person, right their Person Org. -->
					<!-- With no associate side yet, the friend side takes the full
					     width and a small link offers the other (audit M17). -->
					<div class="halves" class:solo={!assoc}>
						<div class="half" aria-label="{BRANCHES.contact.label} side">
							<a class="lv" href="/people/{p.id}" aria-label="Friendship with {p.name}">
								<Level label="Friendship" value={p.friendship} />
							</a>
							<ContactActions phone={p.phone} email={p.email} name={p.name} emailLabel="Personal email" show={['phone', 'email']} />
						</div>
						{#if assoc}
						<div class="half assoc" aria-label="{BRANCHES.associate.label} side">
								<a class="lv" href="/organizations/{assoc}" aria-label="Associate level with {p.name}">
									<Level label="Associate" value={ao?.associateLevel} />
								</a>
								<div class="assoc-foot">
									<ContactActions email={ao?.workEmail ?? ''} name={p.name} emailLabel="Work email" show={['email']} />
									{#if n}<a class="tasks" href="/organizations/{assoc}">{n} {n === 1 ? 'task' : 'tasks'}</a>{/if}
								</div>
						</div>
						{/if}
					</div>
					{#if !assoc}<a class="add-assoc" href="/people/{p.id}">Add associate</a>{/if}
					{#if source === 'live'}
						<div class="foot">
							<StageChip t="cool" stage={p.stage} name={p.name} busy={moving} onpick={(s) => move(p.id, s)} />
						</div>
					{/if}
				</div>
			{/snippet}

			<div class="grid">
				{#each order.open.slice(0, limit) as entry (entry.item.id)}
					{@render card(entry)}
				{/each}
			</div>
			{#if order.open.length > limit}
				<div class="more" use:more aria-hidden="true"></div>
			{/if}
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
	{:catch e}
		<!-- Say what the server said, so a problem other than the connection
		     (a rule, a missing field) can be told apart. -->
		<Alert
			title="Could not load people"
			meta={[
				'Your records could not be reached. Check the connection, then reload.',
				e?.status ? `Server said ${e.status}: ${e?.response?.message || e?.message || ''}` : e?.message && e.message !== 'Your records could not be reached.' ? e.message : ''
			]
				.filter(Boolean)
				.join(' ')}
		/>
	{/await}

</Screen>

<style>
	.more {
		height: 1px;
	}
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
	/* The stage chip sits at the lower right, as on every ranked card. */
	.foot {
		display: flex;
		justify-content: flex-end;
	}
	.foot :global(.stage) {
		justify-content: flex-end;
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
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.halves.solo {
		grid-template-columns: minmax(0, 1fr);
	}
	.add-assoc {
		align-self: flex-start;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--tone-cool);
		text-decoration: none;
		padding: 6px 2px;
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
		gap: 8px;
		min-width: 0;
		padding-right: 12px;
	}
	.lv {
		display: inline-flex;
		align-items: center;
		min-height: 32px;
		color: inherit;
		text-decoration: none;
	}
	.assoc-foot {
		display: flex;
		align-items: center;
		gap: 10px;
		flex-wrap: wrap;
	}
	.tasks {
		font-size: 13.5px;
		font-weight: 700;
		color: var(--tone-cool);
		text-decoration: none;
	}
	.tasks:hover {
		text-decoration: underline;
	}
	.half.assoc {
		padding: 0 0 0 12px;
		border-left: 1px solid var(--glass-line);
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
