<script>
	/**
	 * Sphere It — the compact form for grouping a jot.
	 *
	 * Organization first. The sphere picker stays hidden until an
	 * organization is chosen, then shows only that organization's spheres
	 * (every sphere when it has none). A single tied sphere is selected
	 * for you. People and assets stay behind "+ Add" links until they are
	 * wanted, so the form stays short.
	 *
	 * Used on Home and on the jot's own Sphere It page, so the two stay
	 * the same form.
	 */
	import { untrack } from 'svelte';
	import { Alert, Btn } from '$lib/kit';
	import { activeAssets, assetSpheres, controllingOrgs, currentBook, orgSpheres } from '$lib/assets.js';
	import { noteDecision, sphereJot, suggestionsFor } from '$lib/live.js';
	import { keyOf } from '$lib/jotrules.js';
	import {
		preselectSphere,
		spheresForOrg,
		splitPicks,
		usageScores
	} from '$lib/jot-picks.js';
	import { SPHERES, sphereOf } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';

	/**
	 * @type {{
	 *   id: string,
	 *   jot: import('$lib/rows.js').Jot,
	 *   ondone?: (next: 'home'|'task') => void
	 * }}
	 */
	let { id, jot, ondone } = $props();

	/** @typedef {import('$lib/jotrules.js').Suggestion} Suggestion */

	const book = currentBook();
	const ORGS = /** @type {Record<string, { name: string, members?: { who: string }[], spheres?: string[] }>} */ (
		book.orgs
	);
	const PEOPLE = $derived(work.people);
	const ASSET_NAMES = $derived(new Map(activeAssets().map((a) => [a.id, a.name])));

	// Prefer the account's own spheres; fall back to the starter set.
	const sphereKeys = $derived(
		(shell.spheres.length ? shell.spheres : Object.keys(SPHERES).filter((k) => k !== 'all')).filter(
			(k) => k && k !== 'all'
		)
	);

	let org = $state('');
	let sphere = $state('');
	/** @type {string[]} */
	let who = $state([]);
	/** @type {string[]} */
	let assets = $state([]);
	let saving = $state(false);
	let failed = $state(false);
	let moreOrg = $state(false);
	let moreWho = $state(false);
	let moreAssets = $state(false);
	let qOrg = $state('');
	let qWho = $state('');
	let qAssets = $state('');
	let addWho = $state(false);
	let addAssets = $state(false);

	// Re-seed when the jot on the form changes (Home can switch between
	// waiting jots without remounting, and the dedicated page can too).
	$effect(() => {
		const j = jot;
		id;
		untrack(() => {
			org = j.org && Object.hasOwn(ORGS, j.org) ? j.org : '';
			who = [...(j.people ?? [])];
			assets = [...(j.assets ?? [])];
			const stored = j.sphere || '';
			const tied = org ? orgSpheres(org, book) : [];
			sphere = preselectSphere(tied, stored && stored !== 'all' ? stored : '');
			moreOrg = false;
			moreWho = false;
			moreAssets = false;
			qOrg = '';
			qWho = '';
			qAssets = '';
			addWho = who.length > 0;
			addAssets = assets.length > 0;
			failed = false;
		});
	});

	const tiedSpheres = $derived(org ? orgSpheres(org, book) : []);
	const offeredSpheres = $derived(spheresForOrg(tiedSpheres, sphereKeys));

	/** @param {string} nextOrg */
	function pickOrg(nextOrg) {
		org = org === nextOrg ? '' : nextOrg;
		const tied = org ? orgSpheres(org, book) : [];
		sphere = preselectSphere(tied, sphere);
	}

	/** @param {string} key */
	function pickSphere(key) {
		sphere = sphere === key ? '' : key;
	}

	const scores = $derived(usageScores({ jots: work.jots, tasks: work.tasks }));

	/** @param {string} oid */
	const orgInFocus = (oid) => {
		if (sphere) return orgSpheres(oid, book).includes(sphere);
		return true;
	};
	/** @param {string} pid */
	const personInFocus = (pid) => {
		const p = PEOPLE[pid];
		const spheres = p?.spheres ?? [];
		if (sphere && spheres.includes(sphere)) return true;
		if (org) {
			const members = ORGS[org]?.members ?? [];
			if (members.some((m) => m.who === pid)) return true;
		}
		if (sphere) {
			for (const [oid, o] of Object.entries(ORGS)) {
				if (!orgSpheres(oid, book).includes(sphere)) continue;
				if ((o.members ?? []).some((m) => m.who === pid)) return true;
			}
			return false;
		}
		return true;
	};
	/** @param {string} aid */
	const assetInFocus = (aid) => {
		if (org) return controllingOrgs(aid).includes(org);
		if (sphere) return assetSpheres(aid, book).includes(sphere);
		return true;
	};

	// The chips offer your own organizations. Person Orgs (one per person)
	// and outside ones would bury them, so they are reached by search
	// (Robert, 5 Dec 2026: "too many organizations to scroll through").
	const allOrgIds = $derived(Object.keys(ORGS));
	const orgIds = $derived(
		allOrgIds.filter((oid) => {
			const o = /** @type {any} */ (ORGS[oid]);
			return oid === org || (!o?.person && !o?.outside);
		})
	);
	const peopleIds = $derived(Object.keys(PEOPLE));
	const assetIds = $derived(activeAssets().map((a) => a.id));

	/** @param {string} q @param {string} name */
	const matches = (q, name) => !q.trim() || name.toLowerCase().includes(q.trim().toLowerCase());

	const orgPicks = $derived(splitPicks({ ids: orgIds, selected: org ? [org] : [], inFocus: orgInFocus, scores, kind: 'org' }));
	const whoPicks = $derived(splitPicks({ ids: peopleIds, selected: who, inFocus: personInFocus, scores, kind: 'person' }));
	const assetPicks = $derived(
		splitPicks({ ids: assetIds, selected: assets, inFocus: assetInFocus, scores, kind: 'asset' })
	);

	/** @param {{ shown: string[], rest: string[] }} picks @param {boolean} more @param {string} q @param {(id: string) => string} nameOf */
	function visible(picks, more, q, nameOf) {
		const pool = more || q.trim() ? [...picks.shown, ...picks.rest] : picks.shown;
		return q.trim() ? pool.filter((id) => matches(q, nameOf(id))) : pool;
	}

	const shownOrgs = $derived(
		qOrg.trim()
			? allOrgIds.filter((oid) => matches(qOrg, ORGS[oid]?.name ?? '')).slice(0, 24)
			: visible(orgPicks, moreOrg, qOrg, (oid) => ORGS[oid]?.name ?? '')
	);
	const shownPeople = $derived(visible(whoPicks, moreWho, qWho, (pid) => PEOPLE[pid]?.name ?? ''));
	const shownAssets = $derived(visible(assetPicks, moreAssets, qAssets, (aid) => ASSET_NAMES.get(aid) ?? ''));

	/* ── Chief's suggestions, kept compact ───────────────────────────── */
	let offers = $state(/** @type {Suggestion[]} */ ([]));
	let taken = $state(/** @type {Suggestion[]} */ ([]));
	$effect(() => {
		id;
		offers = suggestionsFor(id);
		taken = [];
	});
	/** @param {Suggestion} s */
	const offerName = (s) =>
		s.kind === 'organization'
			? (ORGS[s.target]?.name ?? 'An organization')
			: s.kind === 'person'
				? (PEOPLE[s.target]?.name ?? 'Someone')
				: (ASSET_NAMES.get(s.target) ?? 'An asset');
	/** @param {Suggestion} s */
	const inPicks = (s) =>
		s.kind === 'organization' ? org === s.target : s.kind === 'person' ? who.includes(s.target) : assets.includes(s.target);
	/** @param {Suggestion} s */
	function take(s) {
		if (s.kind === 'organization') {
			org = s.target;
			sphere = preselectSphere(orgSpheres(org, book), sphere);
		} else if (s.kind === 'person' && !who.includes(s.target)) who = [...who, s.target];
		else if (s.kind === 'asset' && !assets.includes(s.target)) assets = [...assets, s.target];
		if (!taken.some((t) => keyOf(t.kind, t.target) === keyOf(s.kind, s.target))) taken = [...taken, s];
	}
	/** @param {Suggestion} s */
	async function decline(s) {
		const k = keyOf(s.kind, s.target);
		offers = offers.filter((o) => keyOf(o.kind, o.target) !== k);
		taken = taken.filter((t) => keyOf(t.kind, t.target) !== k);
		await noteDecision(id, s, 'declined');
	}

	/** @param {string[]} list @param {string} key */
	function toggle(list, key) {
		return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
	}

	const placed = $derived(Boolean(org || sphere));

	/** @param {'home'|'task'} next */
	async function save(next) {
		if (saving) return;
		saving = true;
		const ok = await sphereJot(id, { org: org || null, people: who, assets, sphere: sphere || null });
		saving = false;
		failed = !ok;
		if (!ok) return;
		for (const s of taken) if (inPicks(s)) await noteDecision(id, s, 'accepted');
		ondone?.(next);
	}
</script>

<div class="sphere-it">
	<header class="focus">
		<p class="words">{jot.text}</p>
		<span class="said">Your words, kept exactly{jot.thrown ? ` · thrown ${jot.thrown}` : ''}</span>
	</header>

	{#if offers.length}
		<div class="offers">
			{#each offers as s (keyOf(s.kind, s.target))}
				{@const on = inPicks(s)}
				<div class="offer">
					<span class="ot">
						<span class="nm">{offerName(s)}</span>
						<span class="why">{s.reason}</span>
					</span>
					<button type="button" class="pick" class:on aria-pressed={on} onclick={() => take(s)}>{on ? 'Added' : 'Add'}</button>
					<button type="button" class="pick" onclick={() => decline(s)}>Not this</button>
				</div>
			{/each}
		</div>
	{/if}

	<p class="label">Which organization</p>
	{#if allOrgIds.length > 8}
		<input class="find" type="search" bind:value={qOrg} placeholder="Search all organizations, people's included" aria-label="Search organizations" />
	{/if}
	<div class="grid">
		{#each shownOrgs as key (key)}
			{@const first = orgSpheres(key, book)[0]}
			<button type="button" class="pick" class:on={org === key} aria-pressed={org === key} onclick={() => pickOrg(key)}>
				{#if first}<span class="swatch" style="background:{sphereOf(first).swatch}"></span>{/if}
				<span class="nm">{ORGS[key]?.name ?? 'Organization'}</span>
			</button>
		{/each}
	</div>
	<div class="more">
		{#if (moreOrg || qOrg) && allOrgIds.length <= 8}
			<input type="search" bind:value={qOrg} placeholder="Search organizations" aria-label="Search organizations" />
		{/if}
		{#if orgPicks.rest.length && !qOrg}
			<button type="button" class="more-btn" onclick={() => (moreOrg = !moreOrg)}>
				{moreOrg ? 'Fewer' : `More (${orgPicks.rest.length})`}
			</button>
		{/if}
	</div>

	{#if org}
		<p class="label">Which sphere</p>
		<div class="grid">
			{#each offeredSpheres as key (key)}
				{@const s = sphereOf(key)}
				<button type="button" class="pick" class:on={sphere === key} aria-pressed={sphere === key} onclick={() => pickSphere(key)}>
					<span class="swatch" style="background:{s.swatch}"></span>
					<span class="nm">{s.name}</span>
				</button>
			{/each}
		</div>
		{#if tiedSpheres.length === 0}
			<p class="hint">This organization has no sphere tied to it yet, so all of them are shown.</p>
		{/if}
	{/if}

	{#if addWho}
		<p class="label">Any people</p>
		<div class="grid">
			{#each shownPeople as key (key)}
				<button type="button" class="pick" class:on={who.includes(key)} aria-pressed={who.includes(key)} onclick={() => (who = toggle(who, key))}>
					<span class="nm">{PEOPLE[key]?.name ?? 'Someone'}</span>
				</button>
			{/each}
		</div>
		<div class="more">
			{#if moreWho || qWho}
				<input type="search" bind:value={qWho} placeholder="Search people" aria-label="Search people" />
			{/if}
			{#if whoPicks.rest.length && !qWho}
				<button type="button" class="more-btn" onclick={() => (moreWho = !moreWho)}>
					{moreWho ? 'Fewer' : `More (${whoPicks.rest.length})`}
				</button>
			{/if}
			<button type="button" class="more-btn" onclick={() => (addWho = false)}>Hide people</button>
		</div>
	{:else}
		<button type="button" class="add-link" onclick={() => (addWho = true)}>+ Add people</button>
	{/if}

	{#if addAssets}
		<p class="label">Any assets</p>
		<div class="grid">
			{#each shownAssets as key (key)}
				<button type="button" class="pick" class:on={assets.includes(key)} aria-pressed={assets.includes(key)} onclick={() => (assets = toggle(assets, key))}>
					<span class="nm">{ASSET_NAMES.get(key) ?? 'An asset'}</span>
				</button>
			{/each}
		</div>
		<div class="more">
			{#if moreAssets || qAssets}
				<input type="search" bind:value={qAssets} placeholder="Search assets" aria-label="Search assets" />
			{/if}
			{#if assetPicks.rest.length && !qAssets}
				<button type="button" class="more-btn" onclick={() => (moreAssets = !moreAssets)}>
					{moreAssets ? 'Fewer' : `More (${assetPicks.rest.length})`}
				</button>
			{/if}
			<button type="button" class="more-btn" onclick={() => (addAssets = false)}>Hide assets</button>
		</div>
	{:else}
		<button type="button" class="add-link" onclick={() => (addAssets = true)}>+ Add assets</button>
	{/if}

	<div class="done">
		<Btn t="warm" onclick={() => save('home')} disabled={saving} label={placed ? 'Sphere it' : 'Keep it in all spheres'} />
		{#if jot.task}
			<Btn primary={false} href="/work/tasks/{jot.task}" label="Open its task" />
		{:else}
			<Btn primary={false} onclick={() => save('task')} disabled={saving} label="Task it" />
		{/if}
	</div>
	{#if failed}<Alert title="Could not save" meta={status.error || 'Try again.'} />{/if}
</div>

<style>
	.sphere-it {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.focus {
		margin: 0;
		padding: 12px 14px;
		border-radius: var(--r-sm);
		border: 1px solid color-mix(in srgb, var(--tone-clay) 45%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-clay-tint) 100%);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0 0 3px color-mix(in srgb, var(--tone-clay) 16%, transparent),
			0 8px 16px -10px color-mix(in srgb, var(--tone-clay) 50%, transparent);
	}
	.focus .words {
		margin: 0 0 4px;
		font-family: var(--font-display);
		font-size: 18px;
		font-weight: 700;
		line-height: 1.3;
		color: var(--ink);
	}
	.said {
		font-family: var(--font-label);
		font-size: 12.5px;
		letter-spacing: 0.05em;
		color: var(--ink-3);
		font-weight: 600;
	}
	.add-link {
		align-self: flex-start;
		border: 0;
		background: none;
		padding: 0;
		min-height: 36px;
		font-family: inherit;
		font-size: 14.5px;
		font-weight: 600;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.label {
		margin: 4px 0 0;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.hint {
		margin: 0;
		font-size: 13px;
		line-height: 1.4;
		color: var(--ink-3);
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: 40px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: inherit;
		font-size: 15px;
		color: var(--ink-2);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 6px 14px -6px rgba(30, 20, 90, 0.5);
		font-weight: 500;
	}
	.pick.on {
		border-color: color-mix(in srgb, var(--tone-clay) 60%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-clay-tint) 100%);
		color: var(--ink);
		font-weight: 700;
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 0 0 1.5px color-mix(in srgb, var(--tone-clay) 60%, transparent),
			0 0 0 3px color-mix(in srgb, var(--tone-clay) 18%, transparent),
			0 8px 16px -8px color-mix(in srgb, var(--tone-clay) 70%, transparent);
	}
	.swatch {
		width: 12px;
		height: 12px;
		border-radius: 50%;
		flex: none;
		box-shadow:
			inset 0 1px 1px rgba(255, 255, 255, 0.55),
			0 1px 3px rgba(30, 20, 90, 0.35);
	}
	.nm {
		white-space: nowrap;
	}
	.more {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
	}
	.more input,
	.find {
		min-height: 44px;
		flex: 1;
		min-width: 10rem;
		border: 1.5px solid var(--input-line);
		border-radius: 999px;
		padding: 0 14px;
		font-family: inherit;
		font-size: 16px;
		background: var(--input-bg);
		color: var(--ink);
		box-shadow: var(--input-shade);
	}
	.more-btn {
		border: 0;
		background: none;
		padding: 0;
		font-family: inherit;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--tone-cool);
		cursor: pointer;
		min-height: 36px;
	}
	.offer {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.ot {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-width: 0;
	}
	.why {
		font-family: var(--font-label);
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.offers {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.done {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding-top: 4px;
	}
</style>
