<script>
	/**
	 * Action — every open task in one ranked list, Now → Soon → Later
	 * (4 Dec 2026, plan section 2, option B). Each row shows its stage on
	 * its left edge and names its endeavor; there are no tabs, so Soon and
	 * Later are never out of sight. Done is behind "Show done". An endeavor
	 * belongs to an organization; a task that needs one gets a default on
	 * its organization (wave 16).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { showDays } from '$lib/dates.js';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { AddButton, Blank, SourceNote, StageCard } from '$lib/kit';
	import { saveTask } from '$lib/live.js';
	import { ranked, stageSummary, STAGES } from '$lib/stages.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { focusView } from '$lib/focus.js';
	import { ACTION_LENSES } from '$lib/work-nav.js';
	import {
		stateCounts,
		stateLabel,
		stateOf,
		withState,
		taskRows,
		viewTaskSpheres,
		waitingLine,
		waitingTasks,
		forBy
	} from '$lib/tasks.js';
	import { currentBook } from '$lib/assets.js';
	import { pendingEffect } from '$lib/valuelog.js';
	import { repeatMark } from '$lib/repeat.js';

	let waitingOnly = $state(false);
	let moving = $state(false);
	/** @param {string} id @param {import('$lib/stages.js').Stage} st */
	async function move(id, st) {
		const t = work.tasks[id];
		if (!t || moving) return;
		moving = true;
		await saveTask(id, withState(t, st));
		moving = false;
	}
	let showDone = $state(false);

	const rows = $derived(taskRows(work.tasks));
	const counts = $derived(stateCounts(rows));
	const listed = $derived(waitingOnly ? waitingTasks(rows) : rows);
	const shown = $derived(
		focusView(listed, (t) => viewTaskSpheres(t, work.endeavors), shell.sphere, shell.overlaps).map(
			(r) => r.item
		)
	);
	const order = $derived(ranked(shown, stateOf));
	const summary = $derived(stageSummary(order.counts));

	/** @param {import('$lib/tasks.js').TaskRow} t */
	const toRecord = (t) => pendingEffect(/** @type {any} */ (t), currentBook());
	/** @param {import('$lib/tasks.js').TaskRow} t */
	const meta = (t) => {
		const p = toRecord(t);
		const st = stateOf(t);
		return [
			st === 'now' ? '' : stateLabel(st),
			(t.endeavor && work.endeavors[t.endeavor]?.name) || '',
			showDays(t.when),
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
	<div class="lens-top">
		<LensSwitch label="Action view" items={ACTION_LENSES} at="/work" />
		<AddButton href="/work/tasks/new" label="New task" />
	</div>
	{#if counts.waiting || waitingOnly}
		<button
			type="button"
			class="waiting"
			aria-pressed={waitingOnly}
			onclick={() => (waitingOnly = !waitingOnly)}
		>
			{counts.waiting} waiting on someone{waitingOnly ? ' · showing all of them' : ''}
		</button>
	{/if}
	<!-- Still one ranked list, read as groups: Now, Soon and Later each on
	     their own surface with a tinted head (Robert, 5 Dec 2026). -->
	<div class="surfaces">
		{#each STAGES.filter((s) => s.key !== 'done') as s (s.key)}
			{@const rows = order.open.filter((t) => stateOf(t) === s.key)}
			{#if rows.length}
				<section class="surface stage-{s.key}" aria-label={s.label}>
					<div class="surface-head"><span class="name">{s.label}</span><span class="meta">{rows.length}</span></div>
					<div class="surface-body">
						{#each rows as t (t.id)}
							<StageCard
								t="cool"
								stage={stateOf(t)}
								href="/work/tasks/{t.id}"
								title={t.name}
								meta={meta(t)}
								flag={flagOf(t)}
								busy={moving}
								onpick={(st) => move(t.id, st)}
							/>
						{/each}
					</div>
				</section>
			{/if}
		{/each}
		{#if !order.open.length}
			<Blank>{waitingOnly ? 'Nothing is waiting on anyone.' : 'Nothing open. Add a task, or jot one.'}</Blank>
		{/if}
		{#if order.done.length}
			<button type="button" class="show-done" aria-expanded={showDone} onclick={() => (showDone = !showDone)}>
				{showDone ? 'Hide done' : `Show done (${order.done.length})`}
			</button>
			{#if showDone}
				<section class="surface stage-done" aria-label="Done">
					<div class="surface-head"><span class="name">Done</span><span class="meta">{order.done.length}</span></div>
					<div class="surface-body">
						{#each order.done as t (t.id)}
							<StageCard t="cool" stage="done" href="/work/tasks/{t.id}" title={t.name} meta={meta(t)} busy={moving} onpick={(st) => move(t.id, st)} />
						{/each}
					</div>
				</section>
			{/if}
		{/if}
	</div>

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
