<script>
	/**
	 * One sphere: what it is for, and what is in it.
	 *
	 * Headline: its name and its purpose. A sphere is defined by what it
	 * is for, not by who is in it (the model, S1–S2), so the purpose is
	 * the first thing read and the first thing asked for when missing.
	 *
	 * Main action: look through it. Content follows the UX levels
	 * (Robert, 2 Dec): first who is in it, the organizations and people
	 * attached to it (Level 2: "Organizations attached as children"), with
	 * a way to attach one; then what is Now in it and the endeavors that
	 * reach it (Level 4); its Build endeavor last of those, there to open
	 * but never needing to be filled in. Changing its name and purpose,
	 * and deleting it, come last, as on every record's page; deleting says
	 * first what is in it.
	 *
	 * Branches (Robert, 2 Dec: "Sub Spheres just become Spheres and you
	 * can branch these"): the sphere it sits inside, if any, is a link
	 * under the headline, and its own branches are listed with "Add a
	 * branch". Who is placed in it is this sphere's own; what is going on
	 * (Now, endeavors, rules) takes in its branches, as looking through
	 * it does. Deleting it moves its branches up a level.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Btn, Delete, Lead, Row, SectionHead } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { listPeople, listPlans } from '$lib/pb.js';
	import {
		branchesOf,
		branchesWithin,
		kept,
		lineageOf,
		placeable,
		retire,
		sphereOf,
		spheres
	} from '$lib/spheres.svelte.js';
	import { setSphere, shell } from '$lib/state.svelte.js';
	import { buildOf, inSphere, progressOf, taskLine } from '$lib/work.js';
	import { orgType } from '$lib/orgtypes.js';
	import { needsAction, ruleLine, ruleSpheres, rulesInOrder } from '$lib/rules.js';
	import { planLine } from '$lib/plans.js';
	import { work } from '$lib/work.svelte.js';

	const key = $derived(page.params.key ?? '');
	const known = $derived(placeable().some(([k]) => k === key && k !== 'all'));
	const s = $derived(sphereOf(key));
	const people = listPeople();
	const build = $derived(buildOf(key, work.endeavors));
	/** Who was just attached or added, ringed. */
	const added = $derived(page.url.searchParams.get('added') ?? '');
	/** @type {any[]|null} */
	let folk = $state(null);
	people.then((r) => (folk = r.data));
	/* What deleting it would touch, said before it is done. */
	const uses = $derived.by(() => {
		if (!folk) return '';
		const c = contents(folk);
		const parts = [
			c.people.length && n(c.people.length, 'person', 'people'),
			c.orgs.length && n(c.orgs.length, 'organization')
		].filter(Boolean);
		const moving = branches.length
			? ` ${branches.map(([, b]) => b.label).join(', ')} ${branches.length === 1 ? 'moves' : 'move'} up a level.`
			: '';
		return (
			(parts.length ? `${parts.join(' and ')} stop being in it.` : 'Nothing is placed in it.') +
			moving
		);
	});

	/** Who is placed in this sphere itself. @param {any[]} folk */
	const contents = (folk) =>
		inSphere(key, { people: folk, orgs: work.orgs, endeavors: work.endeavors, tasks: work.tasks });
	/** What is going on in it, its branches included. @param {any[]} folk */
	const reach = (folk) =>
		inSphere(
			key,
			{ people: folk, orgs: work.orgs, endeavors: work.endeavors, tasks: work.tasks },
			branchesWithin(key)
		);

	/** The sphere it sits inside, and its own branches. */
	const above = $derived(lineageOf(key)[0] ?? '');
	const branches = $derived(branchesOf(key));

	/** @type {import('$lib/plans.js').Plan[]} */
	let plans = $state([]);
	let planFault = $state('');
	listPlans().then((r) => {
		plans = r.data;
		planFault = r.source === 'error' ? (r.error ?? '') : '';
	});
	const plansHere = $derived(plans.filter((pl) => pl.sphere === key));

	const rulesHere = $derived.by(() => {
		const inside = branchesWithin(key);
		return rulesInOrder(
			work.rules.filter((rl) => ruleSpheres(rl, work.orgs).some((k) => inside.has(k)))
		);
	});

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
				label={s.blurb || 'What is it for? Say so under Change name, purpose or place.'}
			/>
		{:then { data }}
			{@const c = reach(data)}
			<Lead
				figure={s.name}
				label={s.blurb || 'What is it for? Say so under Change name, purpose or place.'}
				meta="{n(c.people.length, 'person', 'people')} · {n(c.orgs.length, 'organization')} · {n(
					c.endeavors.length,
					'endeavor'
				)}{branches.length ? ', its branches included' : ''}"
			/>
		{/await}
		{#if above}
			<Row
				title="Inside {sphereOf(above).label}"
				meta="A branch: looking through {sphereOf(above).label} takes this in"
				swatch={sphereOf(above).swatch}
				href="/sphere/{above}"
				trailing="›"
			/>
		{/if}

		<Btn
			t="cool"
			label={looking ? `You are looking through ${s.label}` : `Look through ${s.label}`}
			onclick={() => setSphere(key)}
			disabled={looking}
		/>
		{#if looking}
			<p class="why">Choose All spheres at the top of any screen to see everything again.</p>
		{/if}

		{#await people}
			<Row title="Reading what is in it…" dot={false} />
		{:then { data }}
			{@const c = { ...reach(data), people: contents(data).people, orgs: contents(data).orgs }}
			{@const others = c.endeavors.filter((e) => e.id !== build?.id)}
			{#if branches.length || kept()}
				<SectionHead label="Branches" count={branches.length} />
				{#each branches as [bk, b] (bk)}
					<Row
						title={b.name}
						meta={b.blurb || `Inside ${s.label}`}
						swatch={b.swatch}
						href="/sphere/{bk}"
						trailing="›"
						marked={bk === added}
					/>
				{/each}
				{#if kept()}
					<Btn
						primary={false}
						label="Add a branch to {s.label}"
						href="/sphere/new?parent={encodeURIComponent(key)}"
					/>
				{/if}
			{/if}

			<SectionHead label="Organizations" count={c.orgs.length} />
			{#each c.orgs as o (o.id)}
				<Row
					title={o.name}
					meta={o.self ? 'You, as an organization' : orgType(o.code).name}
					href="/organizations/{o.id}"
					trailing="›"
					marked={o.id === added}
				/>
			{:else}
				<Blank>No organization is attached to {s.label} yet.</Blank>
			{/each}
			<SectionHead label="People" count={c.people.length} />
			{#each c.people as p (p.id)}
				<Row
					title={p.name}
					meta={p.meta}
					href="/people/{p.id}"
					trailing="›"
					marked={p.id === added || (!!p.organization && p.organization === added)}
				/>
			{:else}
				<Blank>Nobody is attached to {s.label} yet.</Blank>
			{/each}
			{#if kept()}
				<Btn t="cool" label="Attach an organization or person" href="/sphere/{key}/attach" />
				<Btn
					label="Add someone new to {s.label}"
					primary={false}
					href="/people/add?sphere={encodeURIComponent(key)}"
				/>

				<!-- UX Level 2: "A Business Plan in two points, and a way to
				     start one." None is needed: the sphere is enough. -->
				<SectionHead label="Business plan" count={plansHere.length} />
				{#each plansHere as pl (pl.id)}
					<Row
						t="warm"
						title={pl.title}
						meta={planLine(pl)}
						href="/sphere/{key}/plans/{pl.id}"
						trailing="›"
						marked={pl.id === added}
					/>
				{/each}
				{#if planFault}<Blank>{planFault}</Blank>{/if}
				<Btn
					t="warm"
					primary={plansHere.length === 0}
					label={plansHere.length ? 'Start another plan' : 'Start a plan in two points'}
					href="/sphere/{key}/plans/new"
				/>
			{/if}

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

			<SectionHead label="Endeavors" count={others.length + (build ? 1 : 0)} />
			{#each others as e (e.id)}
				<Row title={e.name} meta={endeavorLine(e.id)} href="/work/endeavors/{e.id}" trailing="›" />
			{/each}
			{#if build}
				<Row
					title={build.name}
					meta="{endeavorLine(build.id)} · made with the sphere"
					href="/work/endeavors/{build.id}"
					trailing="›"
				/>
			{/if}
			{#if !others.length && !build}
				<Blank>No endeavor reaches {s.label}. An endeavor is here when its organization is.</Blank>
			{/if}

			<!-- A sphere gathers rules through the organizations they are tied to. -->
			{#if rulesHere.length}
				<SectionHead label="Rules" count={rulesHere.length} />
				{#each rulesHere as rl (rl.id)}
					<Row
						t={needsAction(rl) ? 'alert' : 'neutral'}
						title={rl.text}
						meta={ruleLine(rl, work.tasks, work.orgs)}
						href="/work/rules/{rl.id}"
						trailing="›"
					/>
				{/each}
			{/if}
		{/await}

		<SectionHead label="This sphere" />
		<Btn
			label="Change name, purpose or place"
			primary={false}
			href={kept() ? `/sphere/${key}/edit` : null}
			disabled={!kept()}
		/>
		{#if kept()}
			<Delete
				what={s.label}
				warn="{uses}{plansHere.length
					? ` Its business ${plansHere.length === 1 ? 'plan goes' : 'plans go'} with it; what they pushed out stays.`
					: ''} Its Build endeavor stays, under your own organization."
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
