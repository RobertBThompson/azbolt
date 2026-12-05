<script>
	/**
	 * One business plan, by UX level.
	 *
	 *   2. Two points: a title and a short purpose.
	 *   3. Build it out further: paragraphs, each under a usual section if
	 *      wanted. Still in the plan, not yet work.
	 *   4. "Push that to an endeavor or create an asset which will begin
	 *      to get acted upon." It goes to an organization, never straight
	 *      to the sphere, and the paragraph shows what it became.
	 *
	 * A plan made by Kingdom Trail's Make it real says so, with how many of
	 * its near-term goals are done. All done is Proven, and the game then
	 * gives that scenario more strength in every run (game/proven.js).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, ConfirmDelete, Field, Select, SectionHead, SourceNote } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { currentBook } from '$lib/assets.js';
	import { sphereLabel as capsName } from '$lib/rows.js';
	import { PLAN_SECTIONS, orgsInSphere, planOrg, sectionLabel } from '$lib/plans.js';
	import { sphereOf } from '$lib/spheres.js';
	import { status, work } from '$lib/state.svelte.js';
	import { addParagraph, pushParagraph, removeParagraph, removePlan, savePlan } from '$lib/live.js';
	import { endeavorStateOf } from '$lib/tasks.js';
	import { progressOf, scenarioOfPlan } from '$lib/game/proven.js';
	import { scenarioById } from '$lib/game/scenarios.js';

	const id = $derived(String($page.params.id ?? ''));
	const plan = $derived(work.plans[id]);
	const book = $derived(currentBook());
	const live = $derived(status.source === 'live');
	const sphereLabel = $derived(plan?.sphere ? capsName(sphereOf(plan.sphere).name) : 'All spheres');
	const target = $derived(plan ? planOrg(plan, book) : '');
	// Made from the game: which scenario, and how close to Proven.
	const fromGame = $derived(plan ? scenarioById(scenarioOfPlan(plan) ?? '') : null);
	const progress = $derived(plan && fromGame ? progressOf(plan, work.endeavors, book.assets) : null);
	const orgChoices = $derived(
		plan
			? [
					...new Set([...(plan.sphere ? orgsInSphere(plan.sphere, book) : []), ...(target ? [target] : [])])
				].map((value) => ({ value, label: book.orgs[value]?.name ?? 'Organization' }))
			: []
	);

	let title = $state('');
	let purpose = $state('');
	let known = $state('');
	let text = $state('');
	let section = $state('');
	let busy = $state(false);
	let saved = $state(false);
	let org = $state('');

	$effect(() => {
		if (!plan || known === id) return;
		title = plan.title;
		purpose = plan.purpose;
		org = plan.org ?? '';
		known = id;
	});

	async function saveBasics() {
		if (!plan || !title.trim() || busy) return;
		busy = true;
		status.error = '';
		saved = await savePlan(id, { title, purpose });
		busy = false;
	}
	async function add() {
		if (!text.trim() || busy) return;
		busy = true;
		status.error = '';
		if (await addParagraph(id, text, section)) text = '';
		busy = false;
	}
	/** @param {string} pid @param {'endeavor'|'asset'} kind */
	async function push(pid, kind) {
		if (busy) return;
		busy = true;
		status.error = '';
		await pushParagraph(id, pid, kind);
		busy = false;
	}
	// Saving the organization choice when it changes.
	$effect(() => {
		if (!plan || known !== id) return;
		const want = org || null;
		if (want !== (plan.org ?? null)) savePlan(id, { org: want });
	});
	async function remove() {
		if (await removePlan(id)) goto('/sphere');
	}
	const sectionOptions = PLAN_SECTIONS.map((s) => ({ value: s.key, label: s.label }));
</script>

<svelte:head><title>{plan ? plan.title : 'Perfection Plan'} · Chief</title></svelte:head>

<Screen back="/sphere" backLabel="Back to Sphere" nav={false}>
	{#if !plan}
		<Banner title="This plan is not here" meta="It may have been removed, or it belongs to another account." />
		<Btn t="cool" href="/sphere" label="Back to Sphere" />
	{:else}
		<p class="eyebrow">Perfection Plan · {sphereLabel}</p>
		<Field label="Plan title" bind:value={title} />
		<Field label="Purpose" lines={2} placeholder="One or two sentences" bind:value={purpose} />
		<Btn t="warm" primary={false} label={busy ? 'Saving…' : saved ? 'Saved' : 'Save'} onclick={saveBasics} disabled={!title.trim() || busy} />

		{#if fromGame && progress}
			<section class="game" class:proven={progress.proven} aria-label="From Kingdom Trail">
				<p class="game-h">{progress.proven ? '✓ Proven' : 'From Kingdom Trail'} · {fromGame.title}</p>
				{#if progress.proven}
					<p class="game-t">Every near-term goal is done. In the game you now face this scenario stronger, in every run.</p>
				{:else if progress.total}
					<p class="game-t">
						{progress.done} of {progress.total} near-term goals done{progress.pushed < progress.total ? `; ${progress.total - progress.pushed} not pushed yet` : ''}.
						Push each one to an endeavor and finish it, and the game marks this lesson Proven.
					</p>
				{:else}
					<p class="game-t">Add a near-term goal and push it to an endeavor. When every goal is done, the game marks this lesson Proven.</p>
				{/if}
				<a class="game-a" href="/game">Back to Kingdom Trail ›</a>
			</section>
		{/if}

		<SectionHead label="Build it out" t="warm" count={plan.paragraphs.length || null} />
		{#each plan.paragraphs as p (p.id)}
			<article class="para">
				{#if p.section}<p class="sec">{sectionLabel(p.section)}</p>{/if}
				<p class="txt">{p.text}</p>
				<div class="acts">
					{#if p.pushed}
						{@const href = p.pushed.kind === 'endeavor' ? `/work/endeavors/${p.pushed.id}` : `/records/assets/${p.pushed.id}`}
						{@const name = p.pushed.kind === 'endeavor' ? work.endeavors[p.pushed.id]?.name : book.assets[p.pushed.id]?.name}
						{@const finished = p.pushed.kind === 'endeavor' && endeavorStateOf(work.endeavors[p.pushed.id]?.state) === 'done'}
						<a class="done" {href}>{finished ? '✓ Done: ' : 'Pushed to '}{p.pushed.kind === 'endeavor' ? 'endeavor' : 'asset'}{name ? `: ${name}` : ''} ›</a>
					{:else}
						<button type="button" class="push" disabled={busy} onclick={() => push(p.id, 'endeavor')}>Push to an endeavor</button>
						{#if live}
							<button type="button" class="push" disabled={busy} onclick={() => push(p.id, 'asset')}>Create an asset</button>
						{/if}
						<button type="button" class="drop" disabled={busy} aria-label="Remove this paragraph" onclick={() => removeParagraph(id, p.id)}>Remove</button>
					{/if}
				</div>
			</article>
		{:else}
			<p class="hint">Write the plan out a paragraph at a time: a summary, what it does, who runs it, ownership, operations, near-term goals. Any paragraph can later be pushed to an endeavor or an asset.</p>
		{/each}
		<form
			class="new"
			onsubmit={(e) => {
				e.preventDefault();
				add();
			}}
		>
			<Field label="New paragraph" lines={3} placeholder="For example: Plant two maples along the back fence this spring." bind:value={text} />
			<Select label="Section" options={sectionOptions} bind:value={section} placeholder="No section" />
			<Btn t="warm" type="submit" label={busy ? 'Adding…' : '+ Add paragraph'} disabled={!text.trim() || busy} />
		</form>

		{#if plan.paragraphs.length}
			<p class="hint">
				Pushed work goes to {book.orgs[target]?.name ?? 'the Chief organization'}, never straight to the sphere.
			</p>
			{#if orgChoices.length > 1}
				<Select label="Push to organization" options={orgChoices} bind:value={org} placeholder="Let Chief choose" />
			{/if}
		{/if}

		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<ConfirmDelete title="Delete this plan?" meta={`${plan.title} will be removed. Anything already pushed stays.`} onconfirm={remove} />
		<SourceNote source={status.source} />
	{/if}
</Screen>

<style>
	.eyebrow {
		margin: 0 4px;
		font-size: 12.5px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.para {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px 14px;
		border-radius: 16px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.sec {
		margin: 0;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--tone-clay);
	}
	.txt {
		margin: 0;
		font-size: 15.5px;
		line-height: 1.45;
		color: var(--ink);
		white-space: pre-wrap;
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		align-items: center;
	}
	.push,
	.drop {
		min-height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass-dim);
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.drop {
		color: var(--ink-3);
		font-weight: 600;
		border-color: transparent;
		background: none;
	}
	.done {
		font-size: 13.5px;
		font-weight: 700;
		color: var(--tone-cool);
		text-decoration: none;
	}
	.push:focus-visible,
	.drop:focus-visible,
	.done:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.game {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px;
		border-radius: 16px;
		border: 1.5px solid var(--tone-alert);
		background: var(--tone-alert-tint);
	}
	.game.proven {
		border-color: #2e8b57;
		background: color-mix(in srgb, #2e8b57 12%, #ffffff);
	}
	.game-h {
		margin: 0;
		font-size: 12.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--tone-alert-ink);
	}
	.game.proven .game-h {
		color: #2e7a4f;
	}
	.game-t {
		margin: 0;
		font-size: 14.5px;
		line-height: 1.45;
		color: var(--ink);
	}
	.game-a {
		align-self: flex-start;
		min-height: 36px;
		display: inline-flex;
		align-items: center;
		font-size: 14px;
		font-weight: 700;
		color: var(--tone-cool);
		text-decoration: none;
	}
	.new {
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
</style>
