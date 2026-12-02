<script>
	/**
	 * Sphere.
	 *
	 * Opens on the spheres themselves, not on a door to them (Robert,
	 * 19 Nov, of the Asset tab: Asset, Assets, All assets "to finally see
	 * assets" was one layer too many, and this tab had the same shape).
	 *
	 * Headline: the sphere you are looking through and what it is for.
	 * Main action: add a sphere. Content: each sphere, with what it is
	 * for and what is in it, opening its own page, drawn as a tree with
	 * each sphere's branches under it (Robert, 2 Dec: Family with Kid1–
	 * Kid4 inside); then the other places this tab holds, as tiles. The
	 * note on what a sphere is goes at the foot.
	 *
	 * What a sphere holds counts its branches too, as looking through it
	 * does. The 50% / 25% overlaps are retired: an organization in two
	 * spheres shows in both, and that is the overlap.
	 *
	 * Choosing which sphere to look through is the switcher at the top of
	 * every screen. This tab is where spheres are made, read and changed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Btn, Lead, Note, Row, SectionHead, SourceNote, Tiles } from '$lib/kit';
	import { page } from '$app/state';
	import { listPeople } from '$lib/pb.js';
	import { branchesWithin, kept, load, placeable, sphereOf, spheres } from '$lib/spheres.svelte.js';
	import { shell } from '$lib/state.svelte.js';
	import { inSphere } from '$lib/work.js';
	import { work } from '$lib/work.svelte.js';

	const people = listPeople();
	const here = $derived(sphereOf(shell.sphere));
	const mine = $derived(placeable().filter(([k]) => k !== 'all'));
	/** The sphere just added, ringed. */
	const added = $derived(page.url.searchParams.get('added') ?? '');

	/** @param {number} n @param {string} one @param {string} [many] */
	const n = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

	/**
	 * One line on what a sphere holds, leaving out what it has none of.
	 * @param {string} key
	 * @param {any[]} folk
	 */
	function holds(key, folk) {
		const c = inSphere(
			key,
			{
				people: folk,
				orgs: work.orgs,
				endeavors: work.endeavors,
				tasks: work.tasks
			},
			branchesWithin(key)
		);
		const parts = [
			c.people.length && n(c.people.length, 'person', 'people'),
			c.orgs.length && n(c.orgs.length, 'organization'),
			c.now.length && n(c.now.length, 'task') + ' now'
		].filter(Boolean);
		return parts.length ? parts.join(' · ') : 'Nothing in it yet';
	}

	const PLACES = [
		{
			key: 'plans',
			href: '/sphere/plans',
			title: 'Business plans',
			line: 'Plans that push out endeavors, tasks and assets'
		},
		{ key: 'notes', href: '/notes', title: 'Notes', line: 'An outline per thought' },
		{ key: 'docs', href: '/documents', title: 'Documents', line: 'Files, wherever they live' }
	];
</script>

<svelte:head><title>Sphere · Chief</title></svelte:head>

<Screen>
	<Lead
		figure={here.name}
		label={shell.sphere === 'all'
			? 'Every sphere at once'
			: here.blurb || 'What it is for is not said yet'}
		meta="The sphere you are looking through · {n(mine.length, 'sphere')} in all"
		href={shell.sphere === 'all' ? null : `/sphere/${shell.sphere}`}
		more={shell.sphere === 'all' ? '' : `Open ${here.label}`}
	/>

	<Btn t="cool" label="Add a sphere" href={kept() ? '/sphere/new' : null} disabled={!kept()} />
	{#if !kept() && spheres.loaded && spheres.source !== 'error'}
		<p class="why">
			{spheres.source === 'anon' ? 'Sign in' : 'Connect a server'} to add your own. These are stand-ins.
		</p>
	{/if}

	{#if spheres.source === 'error'}
		<SourceNote source="error" error={spheres.error} onretry={load} />
	{/if}

	<SectionHead label="Your spheres" count={mine.length} />
	{#await people}
		{#each mine as [key, s] (key)}
			<div class="branch" style="--depth:{s.depth}">
				<Row
					title={s.name}
					meta={s.blurb}
					swatch={s.swatch}
					href="/sphere/{key}"
					trailing="›"
					marked={key === added}
				/>
			</div>
		{/each}
	{:then { data }}
		{#each mine as [key, s] (key)}
			<div class="branch" style="--depth:{s.depth}">
				<Row
					title={s.name}
					meta={[s.blurb, holds(key, data)].filter(Boolean).join(' — ')}
					swatch={s.swatch}
					href="/sphere/{key}"
					trailing="›"
					marked={key === added}
				/>
			</div>
		{:else}
			<Blank
				>No spheres yet. Add the areas your life is divided into: Family, Business, Church.</Blank
			>
		{/each}
	{/await}

	<Tiles label="Also under Sphere" items={PLACES} />

	<Note>
		A sphere is how you look at your life, named for what it is for. Only people and organizations
		are placed in a sphere; everything else is wherever its organization is. A sphere can sit inside
		another as a branch, and looking through it takes in its branches. An organization in two
		spheres shows in both. To look through a sphere, choose it at the top of any screen.
	</Note>
</Screen>

<style>
	.branch {
		margin-left: calc(var(--depth, 0) * 22px);
	}
	.why {
		margin: -4px 4px 0;
		font-size: 14px;
		color: var(--label-ink, rgba(255, 255, 255, 0.86));
	}
</style>
