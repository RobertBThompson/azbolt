<script>
	/**
	 * One sphere: what it is for, and what is in it.
	 *
	 * Headline: its name and its purpose. A sphere is defined by what it
	 * is for, not by who is in it (the model, S1–S2), so the purpose is
	 * the first thing read and the first thing asked for when missing.
	 *
	 * Main action: look through it. Content, in the order a Chief would
	 * act on it: its Build endeavor, what is Now in it, the other
	 * endeavors that reach it, then the people and organizations placed
	 * in it. Changing its name and purpose, and deleting it, come last,
	 * as on every record's page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Btn, Delete, Lead, Row, SectionHead } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { listPeople } from '$lib/pb.js';
	import { kept, placeable, retire, sphereOf, spheres } from '$lib/spheres.svelte.js';
	import { setSphere, shell } from '$lib/state.svelte.js';
	import { buildOf, inSphere, progressOf, taskLine } from '$lib/work.js';
	import { work } from '$lib/work.svelte.js';

	const key = $derived(page.params.key ?? '');
	const known = $derived(placeable().some(([k]) => k === key && k !== 'all'));
	const s = $derived(sphereOf(key));
	const people = listPeople();
	const build = $derived(buildOf(key, work.endeavors));

	/** @param {any[]} folk */
	const contents = (folk) =>
		inSphere(key, { people: folk, orgs: work.orgs, endeavors: work.endeavors, tasks: work.tasks });

	/** @param {number} n @param {string} one @param {string} [many] */
	const n = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

	/** @param {string} id */
	function endeavorLine(id) {
		const p = progressOf(id, work.tasks);
		const now = work.tasks.filter((t) => t.endeavor === id && t.state === 'Now').length;
		if (!p.total) return 'No tasks yet';
		return [now && `${now} now`, `${p.done} of ${p.total} done`].filter(Boolean).join(' · ');
	}

	const looking = $derived(shell.sphere === key);
</script>

<svelte:head><title>{s.name} · Chief</title></svelte:head>

<Screen back="/sphere">
	{#if spheres.loaded && !known}
		<Lead
			figure="Not found"
			label="Sphere"
			meta="This sphere is not in your list. It may have been deleted."
		/>
		<Btn label="Your spheres" href="/sphere" />
	{:else}
		{#await people}
			<Lead
				figure={s.name}
				label={s.blurb || 'What is it for? Say so under Change name and purpose.'}
			/>
		{:then { data }}
			{@const c = contents(data)}
			<Lead
				figure={s.name}
				label={s.blurb || 'What is it for? Say so under Change name and purpose.'}
				meta="{n(c.people.length, 'person', 'people')} · {n(c.orgs.length, 'organization')} · {n(
					c.endeavors.length,
					'endeavor'
				)}"
			/>
		{/await}

		<Btn
			t="cool"
			label={looking ? `You are looking through ${s.label}` : `Look through ${s.label}`}
			onclick={() => setSphere(key)}
			disabled={looking}
		/>
		{#if looking}
			<p class="why">Choose All spheres at the top of any screen to see everything again.</p>
		{/if}

		<SectionHead label="Its Build endeavor" />
		{#if build}
			<Row
				title={build.name}
				meta={endeavorLine(build.id)}
				href="/work/endeavors/{build.id}"
				trailing="›"
			/>
		{:else}
			<Blank>No Build endeavor. It was deleted, or the sphere was made before they were.</Blank>
		{/if}

		{#await people}
			<Row title="Reading what is in it…" dot={false} />
		{:then { data }}
			{@const c = contents(data)}
			{@const others = c.endeavors.filter((e) => e.id !== build?.id)}

			<SectionHead label="Now in {s.label}" count={c.now.length} />
			{#each c.now as t (t.id)}
				<Row
					title={t.name}
					meta={taskLine(t, work.endeavors)}
					href="/work/tasks/{t.id}"
					trailing="›"
				/>
			{:else}
				<Blank>Nothing in {s.label} is Now.</Blank>
			{/each}

			<SectionHead label="Endeavors" count={others.length} />
			{#each others as e (e.id)}
				<Row title={e.name} meta={endeavorLine(e.id)} href="/work/endeavors/{e.id}" trailing="›" />
			{:else}
				<Blank
					>No other endeavor reaches {s.label}. An endeavor is here when its organization is.</Blank
				>
			{/each}

			<SectionHead label="People" count={c.people.length} />
			{#each c.people as p (p.id)}
				<Row title={p.name} meta={p.meta} href="/people/{p.id}" trailing="›" />
			{:else}
				<Blank>Nobody is placed in {s.label} yet.</Blank>
			{/each}
			<Btn
				label="Add a person to {s.label}"
				primary={false}
				href={kept() ? `/people/add?sphere=${encodeURIComponent(key)}` : null}
				disabled={!kept()}
			/>

			<SectionHead label="Organizations" count={c.orgs.length} />
			{#each c.orgs as o (o.id)}
				<Row
					title={o.name}
					meta={[o.code, o.self ? 'You' : ''].filter(Boolean).join(' · ')}
					href="/organizations/{o.id}"
					trailing="›"
				/>
			{:else}
				<Blank>No organization is placed in {s.label} yet.</Blank>
			{/each}
		{/await}

		<SectionHead label="This sphere" />
		<Btn
			label="Change name and purpose"
			primary={false}
			href={kept() ? `/sphere/${key}/edit` : null}
			disabled={!kept()}
		/>
		{#if kept()}
			<Delete
				what={s.label}
				warn="People and organizations in it stop being in it. Its Build endeavor stays, under your own organization."
				ondelete={async () => {
					await retire(key);
					if (shell.sphere === key) setSphere('all');
					await goto('/sphere', { replaceState: true });
				}}
			/>
		{:else}
			<p class="why">Sign in to change or delete a sphere. These are stand-ins.</p>
		{/if}
	{/if}
</Screen>

<style>
	.why {
		margin: -4px 4px 0;
		font-size: 14px;
		color: var(--label-ink, rgba(255, 255, 255, 0.86));
	}
</style>
