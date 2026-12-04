<script>
	/**
	 * F1 Directory — D4 Organizations.
	 *
	 * An Organization is the canonical actor: anything that can hold
	 * Asset Rights, exercise Action Stewardship, or be addressed as Me,
	 * You, Us or Them. People are Organizations too — type C — and live
	 * under the People lens; this one shows the bodies they are tied
	 * together by.
	 *
	 * Filtered by type rather than by sphere, because a type answers the
	 * question this list is for: what kind of body is this. The sphere
	 * each one operates in is shown on the card, since an Organization
	 * of any type may work across several.
	 *
	 * Ranked Now → Soon → Later in one list (wave 19, plan section 2,
	 * option B): each card's left edge shows its stage and a small chip
	 * changes it. Done is behind "Show done".
	 *
	 * Person Orgs (reached through People) and outside organizations
	 * (lenders, payees) are left out by default, each behind its own
	 * "Show … (n)" (plan 5a, 5b), so the list is the bodies you run.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { AddButton, Alert, Field, SourceNote, SphereTags, StageChip, TypeBadge } from '$lib/kit';
	import { ranked, stageEdge, stageSummary } from '$lib/stages.js';
	import { saveStage } from '$lib/live.js';
	import { currentBook } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { orgType, perspective } from '$lib/orgtypes.js';
	import { personOfOrg } from '$lib/personorg.js';

	// The signed-in account's organizations once loaded, the sample ones
	// otherwise. Derived, so a stage change shows as soon as it is saved.
	const ORGS = $derived(/** @type {Record<string, any>} */ (currentBook().orgs));
	const live = $derived(status.source === 'live');
	let showDone = $state(false);
	let moving = $state(false);

	/** @param {string} id @param {import('$lib/stages.js').Stage} stage */
	async function move(id, stage) {
		moving = true;
		await saveStage('organizations', id, stage);
		moving = false;
	}

	const LENSES = [
		{ label: 'People', href: '/people', icon: 'people' },
		{ label: 'Organizations', href: '/organizations', icon: 'sphere' }
	];

	let query = $state('');
	let code = $state('all');
	let showPersonOrgs = $state(false);
	let showOutside = $state(false);

	/** @type {[string, any][]} */
	const every = $derived(Object.entries(ORGS));
	/** @param {string} id */
	const isPersonOrg = (id) => !ORGS[id]?.isChief && Boolean(personOfOrg(id, currentBook()));
	const personOrgCount = $derived(every.filter(([id]) => isPersonOrg(id)).length);
	const outsideCount = $derived(every.filter(([, o]) => o.outside).length);
	/** @type {[string, any][]} */
	const all = $derived(
		every.filter(([id, o]) => (showOutside || !o.outside) && (showPersonOrgs || !isPersonOrg(id)))
	);
	const codes = $derived([...new Set(all.map(([, o]) => String(o.code)))]);

	const shown = $derived(
		all.filter(([, o]) => {
			if (code !== 'all' && o.code !== code) return false;
			const q = query.trim().toLowerCase();
			if (!q) return true;
			return `${o.name} ${o.blurb} ${o.charter} ${o.spheres.join(' ')}`.toLowerCase().includes(q);
		})
	);
	const order = $derived(ranked(shown, ([, o]) => o.stage));
	const summary = $derived(stageSummary(order.counts));
</script>

<svelte:head><title>Organizations · Chief</title></svelte:head>

{#snippet card(/** @type {[string, any]} */ [id, o])}
	<div class="org edged" style="--edge-ink:{stageEdge(o.stage, 'var(--tone-cool)')}">
		<a class="open" href="/organizations/{id}">
			<span class="top">
				<TypeBadge code={o.code} showName={false} />
				<span class="nm">{o.name}</span>
				<span class="persp">{perspective(o)}</span>
			</span>
			<span class="charter">{o.charter}</span>
			<SphereTags keys={o.spheres} size="sm" />
			<span class="foot">
				{o.members.length} member{o.members.length === 1 ? '' : 's'}
				{#if o.resolution !== 'known'}· <em>{o.resolution}</em>{/if}
			</span>
		</a>
		{#if live}
			<StageChip t="cool" stage={o.stage} name={o.name} busy={moving} onpick={(s) => move(id, s)} />
		{/if}
	</div>
{/snippet}

<Screen search>
	<div class="lens-top">
		<LensSwitch label="Directory view" items={LENSES} at="/organizations" />
		<AddButton href="/organizations/new" label="Add organization" />
	</div>
	<Field label="Search organizations" placeholder="Name, purpose, sphere" bind:value={query} />

	<div class="filter" role="group" aria-label="Filter by organization type">
		<button type="button" class:on={code === 'all'} onclick={() => (code = 'all')}>All types</button
		>
		{#each codes as c (c)}
			<button type="button" class:on={code === c} onclick={() => (code = c)}>
				{c} · {orgType(c).name}
			</button>
		{/each}
	</div>


	{#if personOrgCount || outsideCount}
		<div class="more" role="group" aria-label="Also show">
			{#if personOrgCount}
				<button type="button" aria-pressed={showPersonOrgs} onclick={() => (showPersonOrgs = !showPersonOrgs)}>
					{showPersonOrgs ? 'Hide' : 'Show'} person organizations ({personOrgCount})
				</button>
			{/if}
			{#if outsideCount}
				<button type="button" aria-pressed={showOutside} onclick={() => (showOutside = !showOutside)}>
					{showOutside ? 'Hide' : 'Show'} outside organizations ({outsideCount})
				</button>
			{/if}
		</div>
	{/if}

	{#if shown.length === 0}
		<p class="none">No organizations of that type.</p>
	{:else}
		{#if summary}<p class="stage-counts">{summary}</p>{/if}
		<div class="grid">
			{#each order.open as entry (entry[0])}
				{@render card(entry)}
			{/each}
		</div>
		{#if order.done.length}
			<button type="button" class="show-done" aria-expanded={showDone} onclick={() => (showDone = !showDone)}>
				{showDone ? 'Hide done' : `Show done (${order.done.length})`}
			</button>
			{#if showDone}
				<div class="grid">
					{#each order.done as entry (entry[0])}
						{@render card(entry)}
					{/each}
				</div>
			{/if}
		{/if}
	{/if}

	<SourceNote source={status.source} />
</Screen>

<style>
	.filter {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		scrollbar-width: none;
		padding: 2px var(--shell-gutter) 8px;
		margin: -2px calc(var(--shell-gutter) * -1) -6px;
	}
	.filter::-webkit-scrollbar {
		display: none;
	}
	.filter button {
		flex: none;
		min-height: 36px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		color: var(--ink-3);
		cursor: pointer;
		white-space: nowrap;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.filter button.on {
		border-color: color-mix(in srgb, var(--tone-cool) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-cool-tint) 100%);
		color: var(--tone-cool);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0 0 3px color-mix(in srgb, var(--tone-cool) 16%, transparent),
			0 5px 12px -5px color-mix(in srgb, var(--tone-cool) 60%, transparent);
	}
	.grid {
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.org {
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
	.open {
		display: flex;
		flex-direction: column;
		gap: 7px;
		color: inherit;
		text-decoration: none;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.more button {
		min-height: 36px;
		padding: 0 12px;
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
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.nm {
		font-size: 18px;
		font-weight: 700;
		color: var(--ink);
		font-family: var(--font-display);
		letter-spacing: -0.005em;
	}
	/* Perspective is contextual, so it is shown but never stored: an
	   Organization whose membership includes Me reads as Us. */
	.persp {
		margin-left: auto;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.1em;
		color: var(--ink-3);
	}
	.charter {
		font-size: 14px;
		line-height: 1.4;
		color: var(--ink-3);
	}
	.foot {
		font-family: var(--font-label);
		font-size: 13px;
		letter-spacing: 0.06em;
		color: var(--ink-3);
		font-weight: 600;
	}
	.none {
		margin: 0;
		padding: 14px 2px;
		text-align: center;
		font-size: 14.5px;
		color: var(--on-field-2);
	}
	@media (min-width: 900px) {
		.filter {
			flex-wrap: wrap;
			overflow-x: visible;
		}
		.grid {
			display: grid;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}
	}
</style>
