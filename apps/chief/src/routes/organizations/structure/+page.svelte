<script>
	/**
	 * B4 Structure & Ownership — R1 Team structure.
	 * Cool tone: arranging a diagram, reversible, low stakes.
	 * List is the default on mobile and the tree is the second tab, not the
	 * other way round. Each row reads as a sentence.
	 *
	 * Signed in, these are the account's own reporting links (decision 20);
	 * otherwise the sample's. With ?org= it is one organization's.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Tabs, Row, Btn, Blank, SourceNote } from '$lib/kit';
	import { page } from '$app/stores';
	import { currentBook } from '$lib/assets.js';
	import { status, work } from '$lib/state.svelte.js';

	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const org = $page.url.searchParams.get('org') ?? '';
	// A link tied to no organization shows under every one.
	const rows = $derived(Object.entries(work.reporting).filter(([, r]) => !org || !r.org || r.org === org));
	/** Who reports to whom, as an indented list: the top is anyone reporting to no one here. */
	const tree = $derived.by(() => {
		const byTo = new Map();
		for (const [id, r] of rows) {
			const k = r.to ?? '';
			if (!byTo.has(k)) byTo.set(k, []);
			byTo.get(k).push([id, r]);
		}
		const people = new Set(rows.map(([, r]) => r.who));
		/** @type {{ id: string, r: import('$lib/rows.js').Report, depth: number }[]} */
		const out = [];
		const seen = new Set();
		/** @param {string} who @param {number} depth */
		const walk = (who, depth) => {
			for (const [id, r] of byTo.get(who) ?? []) {
				if (seen.has(id)) continue;
				seen.add(id);
				out.push({ id, r, depth });
				if (r.who) walk(r.who, depth + 1);
			}
		};
		for (const [id, r] of rows) {
			if (seen.has(id) || (r.to && people.has(r.to))) continue;
			seen.add(id);
			out.push({ id, r, depth: 0 });
			if (r.who) walk(r.who, 1);
		}
		for (const [id, r] of rows) if (!seen.has(id)) out.push({ id, r, depth: 0 });
		return out;
	});

	let active = $state(0);
</script>

<svelte:head><title>Team structure · Chief</title></svelte:head>

<Screen back={org ? `/organizations/${org}` : '/organizations'} nav={false}>
	{#if org && ORGS[org]}<p class="eyebrow">{ORGS[org].name}</p>{/if}
	<Tabs items={['List', 'Tree']} {active} onpick={(i) => (active = i)} />
	{#if active === 0}
		{#each rows as [id, r] (id)}
			<Row t="cool" href="/organizations/structure/{id}" title={r.name} meta={r.meta} trailing="›" />
		{:else}
			<Blank>No reporting links yet.</Blank>
		{/each}
	{:else}
		{#each tree as n (n.id)}
			<div style="padding-left: {n.depth * 18}px">
				<Row t="cool" href="/organizations/structure/{n.id}" title={n.r.name} meta={n.r.as || n.r.meta} trailing="›" />
			</div>
		{:else}
			<Blank>No reporting links yet.</Blank>
		{/each}
	{/if}
	<SourceNote source={status.source} />
	<Btn t="cool" href="/organizations/structure/add{org ? `?org=${org}` : ''}" label="Add a reporting link" />
</Screen>
