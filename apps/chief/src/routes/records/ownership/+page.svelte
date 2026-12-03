<script>
	/**
	 * Ownership — who holds what.
	 *
	 * Net worth is the first glance, with space around it. Owns and
	 * Owned by are two large sections on the same page, so the
	 * connections are not hidden behind a small tab (chief-ux-rules.md).
	 *
	 * Every row is one link: an owner, something owned, and the terms
	 * between them. Either end can be an organization or an asset — an
	 * asset can hold an asset — but every chain has to end at an
	 * organization. Assets with no owner are named in a quiet note,
	 * not as an alert at the top.
	 *
	 * Owner and Control stay as two words. Control is who decides and
	 * manages a thing without holding any of it, and that difference is
	 * the point of recording the role at all.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Row, Btn, SectionHead, Stats, SourceNote, Blank, Note, PageHead } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { page } from '$app/stores';
	import {
		links,
		money,
		nodeName,
		linkValue,
		ownershipTree,
		pct,
		rootOrgs,
		short,
		chiefWorth,
		worthByOrganization
	} from '$lib/assets.js';

	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	/** Arriving from an organization or an asset narrows the view to it. */
	const org = $derived($page.url.searchParams.get('org'));
	const owned = $derived($page.url.searchParams.get('owned'));

	const scoped = $derived(
		links().filter((l) => {
			if (org) return l.owner.id === org || l.owned.id === org;
			if (owned) return l.owned.id === owned;
			return true;
		})
	);

	/** @typedef {import('$lib/assets.js').Link} Link */

	/**
	 * The same links, gathered under one end or the other.
	 * @param {Link[]} list
	 * @param {0|1} end 0 = owner (Owns), 1 = owned (Owned by)
	 */
	function grouped(list, end) {
		/** @type {Map<string, { name: string, links: Link[] }>} */
		const by = new Map();
		for (const l of list) {
			const node = end === 0 ? l.owner : l.owned;
			const key = `${node.cls}:${node.id}`;
			if (!by.has(key)) by.set(key, { name: nodeName(node), links: [] });
			/** @type {{ name: string, links: Link[] }} */ (by.get(key)).links.push(l);
		}
		return [...by.values()];
	}

	const owns = $derived(grouped(scoped, 0));
	const ownedBy = $derived(grouped(scoped, 1));

	/** @param {Link} l */
	const terms = (l) =>
		[
			l.role,
			l.units !== null ? pct(l.units) : null,
			linkValue(l) !== null ? money(linkValue(l)) : null
		]
			.filter(Boolean)
			.join(' · ');

	const loose = ownershipTree().loose;
	/**
	 * Where the chains end: organizations nobody holds, each from its own
	 * Owner shares. Nested ones would repeat their holders' figures.
	 */
	const roots = rootOrgs();
	const mine = chiefWorth();
	const mineName = ORGS[currentBook().chief]?.name ?? 'You';
	/** @type {[string, string][]} */
	const worthStats = worthByOrganization()
		.filter((w) => w.org !== null && roots.includes(w.org) && w.net !== 0)
		.slice(0, 3)
		.map((w) => [short(w.net), ORGS[w.org ?? '']?.name ?? '']);
	const scope = $derived(
		org ? (ORGS[org]?.name ?? org) : owned ? nodeName({ cls: 'asset', id: owned }) : ''
	);
	const addHref = $derived(
		owned
			? `/records/ownership/add?owned=${owned}`
			: org
				? `/records/ownership/add?org=${org}`
				: '/records/ownership/add'
	);
</script>

<svelte:head><title>Ownership · Chief</title></svelte:head>

<Screen backLabel="Back to Records" back="/records" nav={false}>
	{#if scope}
		<Row
			href="/records/ownership"
			title="Showing {scope} only"
			meta="Open the whole ownership view"
			trailing="×"
			dot={false}
		/>
	{:else}
		<div class="worth">
			<PageHead
				title={short(mine.net)}
				eyebrow={mineName}
				meta={mine.unvalued ? 'Known net worth — some assets still need a value' : 'Net worth'}
			/>
		</div>
		{#if worthStats.length}
			<Stats items={worthStats} />
		{/if}
	{/if}

	<Btn t="warm" href={addHref} label="Add ownership link" />

	<SectionHead label="Owns" t="warm" size="large" count={scoped.length} />
	<p class="hint">Grouped by who holds.</p>
	{#each owns as g (g.name)}
		<SectionHead label={g.name} t="warm" count={g.links.length} />
		{#each g.links as l (l.id)}
			<Row
				t="warm"
				href="/records/ownership/{l.id}"
				title={nodeName(l.owned)}
				meta={terms(l)}
				trailing="›"
			/>
		{/each}
	{:else}
		<Blank>Nothing held yet.</Blank>
	{/each}

	<SectionHead label="Owned by" t="cool" size="large" count={scoped.length} />
	<p class="hint">Grouped by what is held.</p>
	{#each ownedBy as g (g.name)}
		<SectionHead label={g.name} t="cool" count={g.links.length} />
		{#each g.links as l (l.id)}
			<Row
				t="cool"
				href="/records/ownership/{l.id}"
				title={nodeName(l.owner)}
				meta={terms(l)}
				trailing="›"
			/>
		{/each}
	{:else}
		<Blank>Nothing is held yet.</Blank>
	{/each}

	<Btn primary={false} href="/records/ownership/tree" label="Ownership tree" />
	{#if !scope && loose.length}
		<Note>
			{loose.length} {loose.length === 1 ? 'asset has' : 'assets have'} no owner
			({loose.map((a) => a.name).join(', ')}).
			Every asset has to end up with an organization.
			{#each loose as a (a.id)}
				<a href="/records/ownership/add?owned={a.id}">Give {a.name} an owner</a>
			{/each}
		</Note>
	{/if}
	<SourceNote source={status.source} />
</Screen>

<style>
	.worth {
		padding: 6px 0 16px;
	}
	.hint {
		margin: -4px 2px 8px;
		font-size: 14px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
</style>
