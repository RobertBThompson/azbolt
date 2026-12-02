<script>
	/**
	 * B3 Work & Calendar — W4 Work queue.
	 * A mobile list beats three narrow Kanban columns.
	 *
	 * Decision 8: a task is Now, Soon, Later or Done. Waiting is not a
	 * fifth pile — a task being waited on is still a Now or a Soon, and
	 * says on whom in its own line, so blocked work stays in the list it
	 * belongs to instead of out of sight.
	 *
	 * Each task is shown under the endeavor it belongs to, the objective
	 * under its goal (Robert, 19 Nov). The endeavor heads a panel with its
	 * organization and how far along it is; the group with the most
	 * pressing task leads. Every sphere starts with an endeavor to build
	 * it, so most tasks have one; those that do not come last.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { Tabs, Row, Btn, Blank, FocusNote, Group, SectionHead, SourceNote } from '$lib/kit';
	import { ASSETS } from '$lib/assets.js';
	import { inFocus, outOfView } from '$lib/spheres.svelte.js';
	import { taskThrough } from '$lib/inSight.js';
	import {
		TASK_STATES,
		byEndeavor,
		inOrder,
		isLate,
		progressOf,
		spheresOf,
		taskLine,
		taskSpheresOf,
		doerOf,
		ACTION_LENSES
	} from '$lib/work.js';
	import { work, kept, load, orgOf } from '$lib/work.svelte.js';

	/* The tab is kept in the address, so coming back from a task
	   returns to the tab it was opened from. */
	const active = $derived(
		Math.max(
			0,
			TASK_STATES.findIndex((s) => s.toLowerCase() === $page.url.searchParams.get('state'))
		)
	);
	/** @param {number} i */
	const pick = (i) =>
		goto(i ? `/work?state=${TASK_STATES[i].toLowerCase()}` : '/work', {
			replaceState: true,
			noScroll: true,
			keepFocus: true
		});
	const when = $derived(TASK_STATES[active]);
	/** The task just added, brought into view and ringed. */
	const added = $derived($page.url.searchParams.get('added') ?? '');
	/* A task is in the spheres of its endeavor, or, under none, of who
	   it is for. */
	/** @param {import('$lib/work.js').Task} t */
	const taskSpheres = (t) => taskSpheresOf(t, work.endeavors, work.orgs);
	const inState = $derived(inOrder(work.tasks.filter((t) => t.state === when)));
	/* One step out (step 6): the tasks under an endeavor of an
	   organization owned or managed from here stay in, quiet, saying how. */
	const list = $derived(inFocus(inState, taskSpheres, taskThrough));
	/**
	 * Grouped under their endeavors and sorted by organization, yours
	 * first; within one organization a sphere's Build endeavor leads
	 * (UX levels, Action, Level 2). On Now, a Build endeavor in view shows
	 * even with no tasks yet (Level 3: "visible even before they have
	 * tasks"). Tasks under no endeavor come last.
	 */
	const groups = $derived.by(() => {
		const quiet = new Map(list.filter((x) => x.quiet).map((x) => [x.item.id, x.through]));
		const found = byEndeavor(
			list.map((x) => x.item),
			work.endeavors
		).map((g) => ({
			...g,
			rows: g.tasks.map((t) => ({ t, quiet: quiet.has(t.id), through: quiet.get(t.id) ?? '' }))
		}));
		if (when === 'Now') {
			const shown = new Set(found.map((g) => g.endeavor?.id));
			const builds = inFocus(
				work.endeavors.filter((e) => e.sphere && e.stage !== 'Done' && !shown.has(e.id)),
				(e) => spheresOf(e, work.orgs)
			).filter((x) => !x.quiet);
			for (const { item: e } of builds) found.push({ endeavor: e, tasks: [], rows: [] });
		}
		/** @param {(typeof found)[number]} g */
		const rank = (g) => {
			const o = g.endeavor ? orgOf(g.endeavor.organization) : null;
			return [g.endeavor ? 0 : 1, o?.self ? 0 : 1, o?.name ?? '', g.endeavor?.sphere ? 0 : 1];
		};
		return found
			.map((g, at) => ({ g, at, r: rank(g) }))
			.sort((a, b) => {
				for (let i = 0; i < a.r.length; i++) {
					const x = a.r[i];
					const y = b.r[i];
					if (x === y) continue;
					return typeof x === 'number' && typeof y === 'number'
						? x - y
						: String(x).localeCompare(String(y));
				}
				return a.at - b.at;
			})
			.map(({ g }) => g);
	});

	/** Under its endeavor, a task's line need not name the endeavor again; it names the asset.
	 * @param {import('$lib/work.js').Task} t */
	const line = (t) =>
		[
			doerOf(t, work.orgs) ? `Done by ${doerOf(t, work.orgs)?.name}` : '',
			taskLine(t, []),
			t.asset ? ASSETS[t.asset]?.name : ''
		]
			.filter(Boolean)
			.join(' · ');

	/** @param {import('$lib/work.js').Endeavor} e */
	const caption = (e) => {
		const p = progressOf(e.id, work.tasks);
		return p.total ? `${p.done} of ${p.total} done` : 'No tasks yet';
	};
	/** Whose the endeavor is, said on the right. @param {import('$lib/work.js').Endeavor} e */
	const whose = (e) => {
		const o = orgOf(e.organization);
		return o ? (o.self ? 'You' : o.name) : '';
	};
	const tabs = $derived(
		TASK_STATES.map((s) => {
			const n = inFocus(
				work.tasks.filter((t) => t.state === s),
				taskSpheres,
				taskThrough
			).length;
			return s === 'Done' || !n ? s : `${s} ${n}`;
		})
	);

	const EMPTY = {
		Now: 'Nothing to do now.',
		Soon: 'Nothing lined up for soon.',
		Later: 'Nothing put off for later.',
		Done: 'Nothing done yet.'
	};
</script>

<svelte:head><title>Work · Chief</title></svelte:head>

{#snippet task(
	/** @type {import('$lib/work.js').Task} */ t,
	/** @type {boolean} */ quiet,
	/** @type {string} */ through
)}
	<Row
		t={isLate(t) ? 'alert' : 'cool'}
		href="/work/tasks/{t.id}"
		title={t.name}
		meta={quiet && through ? `${through} · ${line(t)}` : line(t)}
		trailing="›"
		{quiet}
		marked={t.id === added}
	/>
{/snippet}

<Screen>
	<LensSwitch label="Action view" items={ACTION_LENSES} at="/work" />
	<Tabs items={tabs} {active} onpick={pick} />
	<Btn
		t="cool"
		href={when === 'Now' || when === 'Done'
			? '/work/tasks/new'
			: `/work/tasks/new?state=${when.toLowerCase()}`}
		label={when === 'Now' || when === 'Done' ? 'New task' : `New task for ${when.toLowerCase()}`}
	/>
	<FocusNote
		what="tasks here"
		quiet={list.filter((x) => x.quiet).length}
		hidden={outOfView(inState, taskSpheres, taskThrough)}
	/>
	{#each groups as g (g.endeavor?.id ?? '')}
		{#if g.endeavor}
			<Group
				title={g.endeavor.name}
				caption={caption(g.endeavor)}
				aside={whose(g.endeavor)}
				icon="action"
				hue="blue"
				href="/work/endeavors/{g.endeavor.id}"
			>
				{#each g.rows as { t, quiet, through } (t.id)}
					{@render task(t, quiet, through)}
				{:else}
					<Row
						t="cool"
						href="/work/tasks/new?endeavor={g.endeavor.id}"
						title="Add a task"
						meta="Nothing under it yet"
						trailing="+"
					/>
				{/each}
			</Group>
		{:else}
			<SectionHead label="Not part of an endeavor" count={g.rows.length} />
			{#each g.rows as { t, quiet, through } (t.id)}
				{@render task(t, quiet, through)}
			{/each}
		{/if}
	{:else}
		{#if work.source !== 'error'}
			<Blank>{EMPTY[/** @type {keyof typeof EMPTY} */ (when)]}</Blank>
		{/if}
	{/each}

	<SourceNote source={work.source} error={work.error} onretry={load} />
</Screen>
