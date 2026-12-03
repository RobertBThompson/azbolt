<script>
	/**
	 * Action — Now tasks grouped under their endeavor (goal). An endeavor
	 * belongs to an organization; a task that needs one gets a default on its
	 * organization (wave 16).
	 * Soon, Later and Done stay reachable but secondary.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { Tabs, Row, Btn, Blank, SourceNote, SectionHead } from '$lib/kit';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { focusView } from '$lib/focus.js';
	import { ACTION_LENSES } from '$lib/work-nav.js';
	import {
		TASK_STATES,
		stateCounts,
		stateLabel,
		stateOf,
		taskRows,
		viewTaskSpheres,
		tasksIn,
		waitingLine,
		waitingTasks,
		groupByEndeavor,
		forBy
	} from '$lib/tasks.js';
	import { currentBook } from '$lib/assets.js';
	import { pendingEffect } from '$lib/valuelog.js';
	import { repeatMark } from '$lib/repeat.js';

	let active = $state(0);
	let waitingOnly = $state(false);

	const rows = $derived(taskRows(work.tasks));
	const counts = $derived(stateCounts(rows));
	const tabs = $derived(TASK_STATES.map((s) => `${s.label} · ${counts[s.key]}`));
	const current = $derived(TASK_STATES[active].key);
	const listed = $derived(waitingOnly ? waitingTasks(rows) : tasksIn(rows, current));
	const shown = $derived(
		focusView(listed, (t) => viewTaskSpheres(t, work.endeavors), shell.sphere, shell.overlaps).map(
			(r) => r.item
		)
	);
	const groups = $derived(
		groupByEndeavor(shown, work.endeavors, {
			sphere: shell.sphere !== 'all' ? shell.sphere : ''
		})
	);

	/** @param {import('$lib/tasks.js').TaskRow} t */
	const toRecord = (t) => pendingEffect(/** @type {any} */ (t), currentBook());
	/** @param {import('$lib/tasks.js').TaskRow} t */
	const meta = (t) => {
		const p = toRecord(t);
		return [
			waitingOnly ? stateLabel(stateOf(t)) : '',
			t.when,
			repeatMark(t.repeat),
			forBy(t, work.endeavors, currentBook().orgs),
			waitingLine(t),
			p ? `${p.label} on ${p.name} to record` : ''
		]
			.filter(Boolean)
			.join(' · ');
	};
	/** @param {import('$lib/tasks.js').TaskRow} t */
	const flagOf = (t) => (waitingLine(t) ? 'Waiting' : toRecord(t) ? 'To record' : '');
</script>

<svelte:head><title>Action · Chief</title></svelte:head>

<Screen>
	<LensSwitch label="Action view" items={ACTION_LENSES} at="/work" />
	<Btn t="cool" href="/work/tasks/new" label="New task" />
	<Tabs
		items={tabs}
		active={waitingOnly ? -1 : active}
		onpick={(i) => {
			active = i;
			waitingOnly = false;
		}}
	/>
	<button
		type="button"
		class="waiting"
		aria-pressed={waitingOnly}
		onclick={() => (waitingOnly = !waitingOnly)}
	>
		{counts.waiting} waiting on someone{waitingOnly ? ' · showing all of them' : ''}
	</button>

	{#if current === 'now' && !waitingOnly}
		{#each groups as group (group.id || 'none')}
			<SectionHead label={group.name} t="cool" count={group.tasks.length} />
			{#each group.tasks as t (t.id)}
				<Row
					t="cool"
					href="/work/tasks/{t.id}"
					title={t.name}
					meta={meta(t)}
					flag={flagOf(t)}
					trailing="›"
				/>
			{/each}
		{:else}
			<Blank>Nothing in Now.</Blank>
		{/each}
	{:else}
		{#each shown as t (t.id)}
			<Row
				t="cool"
				href="/work/tasks/{t.id}"
				title={t.name}
				meta={meta(t)}
				flag={flagOf(t)}
				trailing="›"
			/>
		{:else}
			<Blank>
				{waitingOnly ? 'Nothing is waiting on anyone.' : `Nothing in ${stateLabel(current)}.`}
			</Blank>
		{/each}
	{/if}

	{#if shell.sphere !== 'all' && shown.length < listed.length}
		<p class="hidden">
			{listed.length - shown.length} more in organizations whose spheres have no overlap with this one.
		</p>
	{/if}
	<SourceNote source={status.source} />
	<p class="cal"><a href="/work/calendar">Day &amp; week calendar</a></p>
</Screen>

<style>
	.hidden {
		margin: 0;
		font-size: 14px;
		color: var(--ink-3);
	}
	.waiting {
		align-self: flex-start;
		min-height: 40px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.06em;
		color: var(--ink-3);
		cursor: pointer;
	}
	.waiting[aria-pressed='true'] {
		color: var(--tone-cool);
		border-color: color-mix(in srgb, var(--tone-cool) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-cool-tint) 100%);
	}
	.cal {
		margin: 8px 4px 0;
		font-size: 15px;
		font-weight: 600;
	}
	.cal a {
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.cal a:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
</style>
