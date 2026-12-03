<script>
	/**
	 * F1 Directory — People and organizations, one list (Robert, 2 Dec).
	 *
	 * "Every person is a People and an Organization. The organizations
	 * are tied to spheres. That's the simple layout that needs to be clear
	 * right in the beginning." So every card is an organization: yours
	 * first, then each person's own under their name, then the rest. A
	 * card opens the organization (the top layer: spheres, work, assets,
	 * jots); a person's has their personal layer one switch below it.
	 *
	 * Tasks and assets are small stamps on the card, there only when there
	 * are some, and tapped like a call or a message: not big buttons.
	 * Everyone · People · Organizations narrows the list; it replaces the
	 * two screens there used to be, where a person's organization was one
	 * more tap away.
	 *
	 * The sphere in focus sets cards back or out of view, as everywhere.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import {
		Btn,
		EmptyLive,
		Field,
		Filter,
		FocusNote,
		Icon,
		Note,
		SourceNote,
		SphereTags,
		TypeBadge
	} from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { assetsHeldBy } from '$lib/assets.js';
	import { cardsOf, SHOWS, shown } from '$lib/directory.js';
	import { reveal } from '$lib/kit/reveal.js';
	import { orgType } from '$lib/orgtypes.js';
	import { inFocus, outOfView } from '$lib/spheres.svelte.js';
	import { orgThrough } from '$lib/inSight.js';
	import { openTasksOf } from '$lib/work.js';
	import { work } from '$lib/work.svelte.js';

	let { data } = $props();

	let query = $state('');
	/** The record just added, brought into view and ringed. */
	const added = page.url.searchParams.get('added') ?? '';
	/** A line left by the screen before, such as why an organization stayed. */
	const told = page.url.searchParams.get('note') ?? '';

	const cards = $derived(cardsOf(data.orgs.data, data.people.data));
	const show = $derived(
		SHOWS.find((s) => s.toLowerCase() === page.url.searchParams.get('show')) ?? 'Everyone'
	);
	const counts = $derived(Object.fromEntries(SHOWS.map((s) => [s, shown(cards, s).length])));

	/** @param {string} key */
	function pick(key) {
		goto(key === 'Everyone' ? '/people' : `/people?show=${key.toLowerCase()}`, {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	}

	const visible = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const found = shown(cards, show).filter(
			(c) => !q || `${c.name} ${line(c)}`.toLowerCase().includes(q)
		);
		/* One step out (step 6): an organization owned or managed from
		   here stays in, quiet, saying how. */
		return inFocus(
			found,
			(c) => c.spheres,
			(c) => (c.org && c.kind !== 'you' ? orgThrough(c.org.id) : '')
		);
	});

	/** @param {import('$lib/directory.js').Card} c */
	function line(c) {
		if (c.kind === 'you') return 'You, as an organization';
		if (c.kind === 'person') return c.person?.meta || 'Person';
		return [orgType(c.org?.code ?? '').name, c.org?.blurb].filter(Boolean).join(' · ');
	}

	/** @param {import('$lib/directory.js').Card} c */
	const tasksOf = (c) => (c.org ? openTasksOf(c.org.id, work.tasks, work.endeavors).length : 0);
	/** @param {import('$lib/directory.js').Card} c */
	const assetsOf = (c) => (c.org ? assetsHeldBy(c.org.id).length : 0);

	/** @param {number} n @param {string} one */
	const n = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
	const live = $derived(data.orgs.source === 'live');
</script>

<svelte:head><title>People · Chief</title></svelte:head>

<Screen search>
	<Field
		label="Search people and organizations"
		placeholder="Name, who they are"
		bind:value={query}
	/>
	<Btn t="cool" href="/people/add" label="Add person" />
	<Btn primary={false} href="/organizations/new" label="Add organization" />

	{#if live && cards.length === 0}
		<EmptyLive what="people" add="person" />
	{:else}
		<Filter
			label="Show"
			t="cool"
			items={SHOWS.map((s) => ({ key: s, label: s, count: counts[s] }))}
			bind:active={() => show, pick}
		/>
		<FocusNote
			what="people and organizations"
			quiet={visible.filter((x) => x.quiet).length}
			hidden={outOfView(
				shown(cards, show),
				(c) => c.spheres,
				(c) => (c.org && c.kind !== 'you' ? orgThrough(c.org.id) : '')
			)}
		/>

		<div class="grid">
			{#each visible as { item: c, quiet, through } (c.key)}
				{@const t = tasksOf(c)}
				{@const a = assetsOf(c)}
				<div
					class="card edged"
					class:quiet
					class:added={c.key === added || c.person?.id === added}
					use:reveal={c.key === added || c.person?.id === added}
				>
					<a class="open" href={c.href}>
						<span class="top">
							<TypeBadge code={c.org?.code ?? 'C'} showName={false} />
							<span class="nm">{c.name}</span>
						</span>
						<span class="mt">{quiet ? through : line(c)}</span>
					</a>
					<span class="foot">
						<SphereTags keys={c.spheres} size="sm" />
						<span class="stamps">
							{#if t}
								<a class="stamp" href="{c.href}#work" aria-label={n(t, 'open task')}
									><Icon name="task" size={15} />{t}</a
								>
							{/if}
							{#if a && c.org}
								<a
									class="stamp"
									href="/records/ownership?org={c.org.id}"
									aria-label="{n(a, 'asset')} held"><Icon name="asset" size={15} />{a}</a
								>
							{/if}
							{#if c.person?.phone}
								<a class="stamp" href="tel:{c.person.phone}" aria-label="Call {c.name}"
									><Icon name="phone" size={15} /></a
								>
								<a class="stamp" href="sms:{c.person.phone}" aria-label="Text {c.name}"
									><Icon name="message" size={15} /></a
								>
							{/if}
							{#if c.person?.email}
								<a class="stamp" href="mailto:{c.person.email}" aria-label="Email {c.name}"
									><Icon name="mail" size={15} /></a
								>
							{/if}
						</span>
					</span>
				</div>
			{/each}
		</div>

		{#if visible.length === 0}
			<p class="none">{query.trim() ? 'Nobody matches.' : 'Nobody in view.'}</p>
		{/if}

		<SourceNote source={data.orgs.source} error={data.orgs.error} />
	{/if}

	<Note>
		Every person is an organization of their own, and organizations are what spheres, tasks and
		assets are tied to. A card opens the organization; a person's has their personal side one switch
		below. The small stamps show open tasks and assets held, and reach a person directly.
	</Note>
	{#if told}<Note>{told}</Note>{/if}
</Screen>

<style>
	.grid {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.card {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 13px 16px 12px 20px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
		--edge-ink: var(--tone-cool);
	}
	.card.quiet {
		background: var(--glass-dim);
		box-shadow: none;
		--edge: 0px;
	}
	.card.added {
		box-shadow:
			0 0 0 3px color-mix(in srgb, var(--tone-cool) 55%, #ffffff),
			var(--glass-shadow);
	}
	/* The whole card opens the organization; the stamps sit above that. */
	.open {
		display: flex;
		flex-direction: column;
		gap: 3px;
		color: inherit;
		text-decoration: none;
	}
	.open::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: inherit;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.nm {
		font-family: var(--font-display);
		font-size: 18px;
		font-weight: 700;
		color: var(--ink);
	}
	.mt {
		font-size: 14px;
		color: var(--ink-3);
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		flex-wrap: wrap;
	}
	.stamps {
		position: relative;
		z-index: 1;
		display: inline-flex;
		gap: 6px;
		margin-left: auto;
	}
	.stamp {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 4px;
		min-width: 34px;
		height: 34px;
		padding: 0 9px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: #fff;
		color: var(--tone-cool);
		font-family: var(--font-label);
		font-size: 14px;
		font-weight: 800;
		text-decoration: none;
		box-shadow: 0 3px 8px -4px rgba(30, 20, 90, 0.45);
	}
	.none {
		margin: 4px;
		color: var(--on-field-2, rgba(255, 255, 255, 0.86));
	}
</style>
