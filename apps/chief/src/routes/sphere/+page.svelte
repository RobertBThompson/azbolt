<script>
	/**
	 * Sphere home, by UX level.
	 *
	 * "Spheres is mostly a planning area, a filter within the application,
	 * and a reporting and focus tool."
	 *
	 *   1. The Chief's spheres, as a tree: sub-spheres sit under their
	 *      parent. Add one by name; pick one to focus.
	 *   2. In a sphere: a business plan in two points, then its
	 *      sub-spheres, then a switch of its organizations (the 100%
	 *      children).
	 *   3. Build it out: a sub-sphere (Yard under Household) can have its
	 *      own plan.
	 *   4. Movement: the selected organization's open endeavors and
	 *      assets. "All" shows every organization in the sphere.
	 *
	 * A sphere never holds endeavors or assets itself.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Blank, Btn, Expander, Field, Filter, Row, SectionHead, SourceNote } from '$lib/kit';
	import { holderOf } from '$lib/asset-board.js';
	import { currentBook } from '$lib/assets.js';
	import { sphereLabel as capsName } from '$lib/rows.js';
	import { movementOf, sphereBranches, sphereHome } from '$lib/plans.js';
	import { reachNote } from '$lib/reach.js';
	import { sphereOf } from '$lib/spheres.js';
	import { setSphere, shell, status, work } from '$lib/state.svelte.js';
	import { addPlan, addSphere, renameSphere, saveOrgSpheres } from '$lib/live.js';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';

	const live = $derived(status.source === 'live');
	const book = $derived(currentBook());
	const focus = $derived(shell.sphere);
	/**
	 * The Sphere tab always opens this hub (/sphere?hub=1), whatever the
	 * remembered focus. Picking a sphere here opens its page and sets the
	 * focus; the focus itself stays remembered for the other screens.
	 */
	const hubAsked = $derived($page.url.searchParams.has('hub'));
	/** Each sphere's Perfection Plans, shown under it on the hub. */
	const plansBy = $derived.by(() => {
		/** @type {Record<string, { id: string, title: string }[]>} */
		const out = {};
		for (const [id, p] of Object.entries(work.plans ?? {})) {
			if (!p?.sphere) continue;
			(out[p.sphere] ??= []).push({ id, title: p.title || 'Untitled plan' });
		}
		for (const list of Object.values(out)) list.sort((a, b) => a.title.localeCompare(b.title));
		return out;
	});
	/** @param {string} key */
	const nameOf = (key) => capsName(sphereOf(key).name);
	/** Every plan, for the top of the hub: by sphere, then title. */
	const allPlans = $derived(
		Object.entries(work.plans ?? {})
			.map(([id, p]) => ({ id, title: p?.title || 'Untitled plan', sphere: p?.sphere ?? '', purpose: p?.purpose ?? '' }))
			.sort((a, b) => nameOf(a.sphere).localeCompare(nameOf(b.sphere)) || a.title.localeCompare(b.title))
	);

	const branches = $derived(sphereBranches(shell.spheres, shell.sphereParents));

	const home = $derived(
		focus === 'all'
			? null
			: sphereHome(focus, {
					book,
					endeavors: work.endeavors,
					plans: work.plans,
					parents: shell.sphereParents
				})
	);
	const hubShown = $derived(hubAsked || focus === 'all' || !home);
	/** Organizations not yet in this sphere, to attach. */
	const others = $derived(
		home
			? Object.keys(book.orgs)
					// Outside organizations (lenders, payees) are not offered (plan 5a).
					.filter((id) => !home.orgs.includes(id) && !home.reached.includes(id) && !book.orgs[id]?.outside)
					.sort((a, b) => String(book.orgs[a].name).localeCompare(String(book.orgs[b].name)))
			: []
	);

	let newSphere = $state('');
	let newSub = $state('');
	let planTitle = $state('');
	let planPurpose = $state('');
	let busy = $state(false);
	let attaching = $state(false);
	let addingSub = $state(false);
	let orgWanted = $state('all');
	let renaming = $state(false);
	let newName = $state('');

	$effect(() => {
		const orgs = [...(home?.orgs ?? []), ...(home?.reached ?? [])];
		if (orgs.length === 1) orgWanted = orgs[0];
		else if (orgWanted !== 'all' && !orgs.includes(orgWanted)) orgWanted = 'all';
		void focus;
	});

	const orgItems = $derived(
		!home
			? []
			: [
					...(home.orgs.length + home.reached.length > 1
						? [{ key: 'all', label: 'All', count: home.orgs.length + home.reached.length }]
						: []),
					...[...home.orgs, ...home.reached].map((id) => ({ key: id, label: String(book.orgs[id]?.name ?? 'Organization') }))
				]
	);
	const orgPick = $derived(
		home && (orgWanted === 'all' || home.orgs.includes(orgWanted) || home.reached.includes(orgWanted)) ? orgWanted : 'all'
	);
	/** How something here is reached, when through ownership (step 5). */
	const via = (/** @type {import('$lib/assets.js').Node} */ n) => (home ? reachNote(n, focus, home.book) : '');
	/** @param {string[]} parts */
	const metaOf = (parts) => parts.filter(Boolean).join(' · ');
	const shown = $derived(home ? movementOf(home, orgPick, book) : { endeavors: [], assets: [] });

	/** @param {string} key */
	function pick(key) {
		setSphere(key);
		attaching = false;
		addingSub = false;
		renaming = false;
		if (hubAsked && key !== 'all') goto('/sphere');
	}

	function startRename() {
		newName = nameOf(focus);
		renaming = true;
	}
	async function rename() {
		if (!newName.trim() || busy) return;
		busy = true;
		status.error = '';
		if (await renameSphere(focus, newName)) renaming = false;
		busy = false;
	}

	async function add() {
		if (!newSphere.trim() || busy) return;
		busy = true;
		status.error = '';
		if (await addSphere(newSphere)) newSphere = '';
		busy = false;
	}
	async function addSub() {
		if (!newSub.trim() || busy || focus === 'all') return;
		busy = true;
		status.error = '';
		if (await addSphere(newSub, focus)) {
			newSub = '';
			addingSub = false;
		}
		busy = false;
	}
	async function startPlan() {
		if (!planTitle.trim() || busy) return;
		busy = true;
		status.error = '';
		const id = await addPlan({ title: planTitle, purpose: planPurpose, sphere: focus });
		busy = false;
		if (id) {
			planTitle = '';
			planPurpose = '';
			goto(`/sphere/plans/${id}`);
		}
	}
	/** @param {string} org */
	async function attach(org) {
		if (busy || focus === 'all') return;
		busy = true;
		const own = /** @type {string[]} */ (book.orgs[org]?.spheres ?? []);
		await saveOrgSpheres(org, [...new Set([...own, focus])]);
		orgWanted = org;
		busy = false;
	}
</script>

<svelte:head><title>Sphere · Chief</title></svelte:head>

{#snippet sphBtn(/** @type {string} */ key, /** @type {boolean} */ nested)}
	<button type="button" class="sph" class:sub={nested} onclick={() => pick(key)}>
		<span class="sw" style="background:{sphereOf(key).swatch}"></span>
		<span class="nm">{nameOf(key)}</span>
		<span class="x" aria-hidden="true">›</span>
	</button>
{/snippet}

{#snippet branch(/** @type {{ key: string, children: any[] }} */ node, /** @type {boolean} */ nested)}
	<li class="node" class:child={nested}>
		{@render sphBtn(node.key, nested)}
		{#if hubShown && live && !(plansBy[node.key] ?? []).length}
			<ul class="plans" aria-label="Perfection Plans in {nameOf(node.key)}">
				<li><button type="button" class="plan-link quiet-add" onclick={() => pick(node.key)}>+ Perfection Plan</button></li>
			</ul>
		{/if}
		{#if node.children.length}
			<ul class="kids">
				{#each node.children as sub (sub.key)}
					{@render branch(sub, true)}
				{/each}
			</ul>
		{/if}
	</li>
{/snippet}

<Screen>
	{#if hubAsked || focus === 'all' || !home}
		<header class="head">
			<h1>Spheres</h1>
			<p class="lede">{live ? 'Your Perfection Plans first: spheres are mostly set; the plans are the work.' : 'Sample spheres and plans. Sign in to see and add your own.'}</p>
		</header>

		<!-- Plans lead the hub (Robert, 5 Dec 2026): spheres are set in place
		     most of the time, and the plans are what you come here for. -->
		<SectionHead label="Perfection Plans" t="warm" size="large" count={allPlans.length || null} />
		{#each allPlans as p (p.id)}
			<Row t="warm" href="/sphere/plans/{p.id}" title={p.title} meta={[nameOf(p.sphere), p.purpose].filter(Boolean).join(' · ')} trailing="›" />
		{:else}
			<Blank>No Perfection Plans yet. Pick a sphere below to start its plan.</Blank>
		{/each}

		<SectionHead label="Spheres" t="cool" count={shell.spheres.filter((k) => k && k !== 'all').length || null} />

		<ul class="tree">
			{#each branches as node (node.key)}
				{@render branch(node, false)}
			{:else}
				<li><Blank>No spheres yet. Name your first one. A name is enough.</Blank></li>
			{/each}
		</ul>

		{#if live}
			<form
				class="inline"
				onsubmit={(e) => {
					e.preventDefault();
					add();
				}}
			>
				<Field label="New sphere" placeholder="For example: Household" bind:value={newSphere} />
				<Btn t="cool" type="submit" label={busy ? 'Adding…' : '+ Add sphere'} disabled={!newSphere.trim() || busy} />
			</form>
		{/if}
	{:else}
		<header class="head">
			<p class="eyebrow">Sphere</p>
			{#if renaming}
				<form
					class="inline rename"
					onsubmit={(e) => {
						e.preventDefault();
						rename();
					}}
				>
					<Field label="Sphere name" placeholder="Saved in capitals" bind:value={newName} />
					<div class="row-btns">
						<Btn t="cool" type="submit" label={busy ? 'Saving…' : 'Save name'} disabled={!newName.trim() || busy} />
						<Btn primary={false} type="button" label="Cancel" onclick={() => (renaming = false)} />
					</div>
				</form>
			{:else}
				<h1>
					{nameOf(focus)}
					{#if live}
						<button type="button" class="pencil" aria-label="Rename {nameOf(focus)}" onclick={startRename}>✎</button>
					{/if}
				</h1>
			{/if}
			<p class="links">
				{#if home.parent}
					<button type="button" class="link" onclick={() => pick(/** @type {string} */ (home.parent))}>Part of {nameOf(home.parent)}</button>
					<span aria-hidden="true">·</span>
				{/if}
				<a class="link" href="/sphere?hub=1">All spheres</a>
			</p>
		</header>

		<!-- Level 2: a Perfection Plan in two points -->
		<SectionHead label="Perfection Plan" t="warm" count={home.plans.length || null} />
		{#each home.plans as p (p.id)}
			<Row t="warm" href="/sphere/plans/{p.id}" title={p.title} meta={p.purpose || 'Two points so far. Open it to build it out.'} trailing="›" />
		{:else}
			<form
				class="plan"
				onsubmit={(e) => {
					e.preventDefault();
					startPlan();
				}}
			>
				<p class="hint">Your mind mapping out {nameOf(focus)} and its future. Two points is enough to start.</p>
				<Field label="Plan title" placeholder="What {nameOf(focus)} is becoming" bind:value={planTitle} />
				<Field label="Purpose" placeholder="One or two sentences" bind:value={planPurpose} />
				<Btn t="warm" type="submit" label={busy ? 'Saving…' : 'Start the plan'} disabled={!planTitle.trim() || busy} />
			</form>
		{/each}

		<!-- Level 3: sub-spheres, in their own spot, not under Organizations -->
		{#if !home.parent}
			<section class="block">
				<SectionHead label="Sub-spheres" t="cool" count={home.subs.length || null} />
				{#if home.subs.length}
					<ul class="kids under">
						{#each sphereBranches(home.subs, shell.sphereParents) as node (node.key)}
							{@render branch(node, true)}
						{/each}
					</ul>
				{/if}
				<p class="hint">A narrower focus inside {nameOf(focus)}, with its own plan. For example: Yard, or Inside house.</p>
				{#if live}
					<button type="button" class="add" aria-expanded={addingSub} onclick={() => (addingSub = !addingSub)}>
						{addingSub ? 'Done' : '+ Add sub-sphere'}
					</button>
					{#if addingSub}
						<form
							class="inline"
							onsubmit={(e) => {
								e.preventDefault();
								addSub();
							}}
						>
							<Field label="New sub-sphere" placeholder="For example: Yard" bind:value={newSub} />
							<Btn t="cool" primary={false} type="submit" label={busy ? 'Adding…' : 'Add'} disabled={!newSub.trim() || busy} />
						</form>
					{/if}
				{/if}
			</section>
		{/if}

		<!-- Level 2 / 4: a switch of organizations, with that organization's movement under it -->
		<section class="block">
			<SectionHead label="Organizations" t="cool" count={home.orgs.length + home.reached.length || null} />
			{#if home.orgs.length || home.reached.length}
				<Filter label="Organizations" items={orgItems} bind:active={orgWanted} t="cool" />
				{#if orgPick !== 'all'}
					<a class="open" href="/organizations/{orgPick}">Open {book.orgs[orgPick]?.name} ›</a>
					{#if via({ cls: 'organization', id: orgPick })}
						<p class="none">Reached {via({ cls: 'organization', id: orgPick })}.</p>
					{/if}
				{:else if home.reached.length}
					<p class="none">
						{home.reached.map((id) => book.orgs[id]?.name).join(', ')}
						{home.reached.length === 1 ? 'is' : 'are'} here through ownership.
					</p>
				{/if}
			{:else}
				<p class="none">No organizations in {nameOf(focus)} yet.</p>
			{/if}
			{#if live && others.length}
				<button type="button" class="add" aria-expanded={attaching} onclick={() => (attaching = !attaching)}>
					{attaching ? 'Done' : '+ Attach an organization'}
				</button>
			{/if}
			{#if attaching}
				<div class="picks">
					{#each others as oid (oid)}
						<button type="button" class="pick" disabled={busy} onclick={() => attach(oid)}>{book.orgs[oid]?.name}</button>
					{/each}
				</div>
			{/if}

			{#if shown.endeavors.length}
				<Expander label="Open endeavors" t="cool" count={shown.endeavors.length} open={shown.endeavors.length <= 4}>
					{#each shown.endeavors as e (e.id)}
						<Row
							t="cool"
							href="/work/endeavors/{e.id}"
							title={e.name}
							meta={metaOf([orgPick === 'all' || orgPick !== e.org ? (book.orgs[e.org]?.name ?? '') : '', e.org ? via({ cls: 'organization', id: e.org }) : ''])}
							trailing="›"
						/>
					{/each}
				</Expander>
			{:else if home.orgs.length}
				<p class="none">No open endeavors{orgPick === 'all' ? '' : ` in ${book.orgs[orgPick]?.name}`} yet.</p>
			{/if}
			{#if shown.assets.length}
				<Expander label="Assets" t="warm" count={shown.assets.length} open={shown.assets.length <= 4}>
					{#each shown.assets as aid (aid)}
						<Row
							t="warm"
							href="/records/assets/{aid}"
							title={book.assets[aid]?.name ?? 'Asset'}
							meta={metaOf([
								orgPick === 'all' || orgPick !== holderOf(aid, book)?.id ? (holderOf(aid, book)?.name ?? '') : '',
								via({ cls: 'asset', id: aid })
							])}
							trailing="›"
						/>
					{/each}
				</Expander>
			{:else if home.orgs.length}
				<p class="none">No assets{orgPick === 'all' ? '' : ` in ${book.orgs[orgPick]?.name}`} yet.</p>
			{/if}
		</section>
	{/if}

	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}

	<nav class="quiet" aria-label="More in Sphere">
		<a href="/sphere/switch">Manage spheres</a>
	</nav>
	<SourceNote source={status.source} />
</Screen>

<style>
	.head {
		padding: 2px 2px 0;
		color: var(--on-field-2);
	}
	.head h1 {
		margin: 1px 0 0;
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 33px;
		line-height: 1.1;
		letter-spacing: 0.02em;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.eyebrow {
		margin: 0;
		font-size: 12.5px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}
	.lede,
	.links {
		margin: 4px 0 0;
		font-size: 14px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.links {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	.link {
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-weight: 700;
		color: var(--on-field);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.tree,
	.kids {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.tree {
		gap: 10px;
	}
	.node {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.node.child {
		position: relative;
		padding-left: 22px;
	}
	.node.child::before {
		content: '';
		position: absolute;
		left: 8px;
		top: -6px;
		width: 2px;
		height: calc(100% + 6px);
		border-radius: 1px;
		background: rgba(255, 255, 255, 0.42);
	}
	.node.child:last-child::before {
		height: 32px;
	}
	.node.child::after {
		content: '';
		position: absolute;
		left: 8px;
		top: 24px;
		width: 14px;
		height: 2px;
		border-radius: 1px;
		background: rgba(255, 255, 255, 0.42);
	}
	.plans {
		list-style: none;
		margin: -2px 0 0;
		padding: 0 0 0 30px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.plan-link {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 30px;
		padding: 0 6px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		color: var(--pop);
		text-shadow: var(--on-field-shade);
		text-decoration: none;
		cursor: pointer;
	}
	.plan-link:hover,
	.plan-link:focus-visible {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.quiet-add {
		font-weight: 600;
		opacity: 0.8;
	}
	.pencil {
		margin-left: 6px;
		padding: 0 6px;
		min-height: 30px;
		border: 0;
		background: none;
		font-size: 20px;
		line-height: 1;
		color: var(--on-field-2);
		vertical-align: middle;
		cursor: pointer;
	}
	.pencil:focus-visible,
	.plan-link:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.row-btns {
		display: flex;
		gap: 8px;
	}
	.rename {
		margin-top: 4px;
	}
	.kids.under {
		margin-top: 2px;
	}
	.sph {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		min-height: 52px;
		padding: 0 16px;
		border: 1px solid var(--glass-line);
		border-radius: 16px;
		background: var(--glass);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.sph.sub {
		min-height: 44px;
	}
	.sph:focus-visible,
	.link:focus-visible,
	.add:focus-visible,
	.pick:focus-visible,
	.open:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.sw {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		flex: none;
	}
	.nm {
		flex: 1;
		font-family: var(--font-display);
		font-size: 17px;
		font-weight: 700;
		color: var(--ink);
	}
	.sub .nm {
		font-size: 15.5px;
	}
	.x {
		color: var(--ink-3);
		font-size: 20px;
	}
	.inline,
	.plan {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.hint {
		margin: 0 4px;
		font-size: 13.5px;
		line-height: 1.4;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.block .hint {
		margin-top: 4px;
	}
	.block {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 10px;
		padding-top: 12px;
		border-top: 1px solid rgba(255, 255, 255, 0.22);
	}
	.none {
		margin: 0 4px;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.open,
	.add {
		align-self: flex-start;
		min-height: 30px;
		padding: 0 8px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.pick {
		display: inline-flex;
		align-items: center;
		min-height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass-dim);
		font: inherit;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
	}
	.quiet {
		display: flex;
		flex-wrap: wrap;
		gap: 16px;
		padding: 8px 4px 0;
	}
	.quiet a {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
