<script>
	/**
	 * B3 Work — W2 Endeavor.
	 * One record with four tabs, replacing v2's two screens. The outcome
	 * sentence is the headline because it is what the endeavor is for.
	 *
	 * It belongs to one organization (decision 16), which is where its
	 * spheres come from; its tasks are the ones that name it. It can move
	 * to another organization, and its tasks go with it (decision 17).
	 *
	 * Progress, the milestones and the next action are worked out from its
	 * milestones and tasks (decision 20), never typed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, PageHead, Prog, Tabs, Row, Stats, SphereTags, Btn, Blank, ConfirmDelete, Field, Select, Note } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo, withNext } from '$lib/nav.js';
	import { activeAssets, controllingOrgs, currentBook, orgSpheres } from '$lib/assets.js';
	import { status, work } from '$lib/state.svelte.js';
	import { ENDEAVOR_STATES, endeavorStateOf, endeavorStatus, stateLabel, stateOf, taskRows } from '$lib/tasks.js';
	import { addMilestone, moveEndeavor, removeEndeavor, removeMilestone, saveEndeavorState, toggleMilestone } from '$lib/live.js';

	let active = $state(0);
	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const id = $derived($page.params.id ?? '');
	const e = $derived(work.endeavors[id] ?? data.endeavor);
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const stage = $derived(endeavorStateOf(e.state));
	let staging = $state(false);
	/** @param {import('$lib/tasks.js').EndeavorState} s */
	async function setStage(s) {
		if (staging || s === stage) return;
		staging = true;
		const ok = await saveEndeavorState(id, s);
		staging = false;
		failed = !ok;
	}
	const spheres = $derived(orgSpheres(e.org));
	const tasks = $derived(taskRows(work.tasks).filter((t) => t.endeavor === id));
	const how = $derived(endeavorStatus(id, e, work.tasks, work.milestones));
	// People: everyone a task of it is with. Assets: what its organization holds.
	const people = $derived(
		[...new Set(tasks.map((t) => t.person).filter(Boolean))].map((p) => ({
			id: /** @type {string} */ (p),
			name: work.people[/** @type {string} */ (p)]?.name ?? tasks.find((t) => t.person === p)?.who ?? 'Someone',
			open: tasks.filter((t) => t.person === p && stateOf(t) !== 'done').length
		}))
	);
	const held = $derived(activeAssets().filter((a) => controllingOrgs(a.id).includes(e.org)));
	const stats = $derived(
		e.stats.length
			? e.stats
			: /** @type {[string, string][]} */ ([
					[String(how.open), how.open === 1 ? 'Open task' : 'Open tasks'],
					[String(how.people), how.people === 1 ? 'Person' : 'People']
				])
	);

	let step = $state('');
	let stepDue = $state('');
	let moving = $state(false);
	let to = $state('');
	let busy = $state(false);
	let failed = $state(false);
	let deleting = $state(false);
	async function remove(opts = {}) {
		if (deleting) return;
		deleting = true;
		const ok = await removeEndeavor(id, opts);
		deleting = false;
		failed = !ok;
		if (ok) goto(returnTo($page.url, '/work/endeavors'));
	}
	async function dropStep(/** @type {string} */ stepId) {
		if (busy) return;
		busy = true;
		const ok = await removeMilestone(stepId);
		busy = false;
		failed = !ok;
	}
	const orgOptions = $derived(
		Object.entries(ORGS)
			.filter(([key]) => key !== e.org)
			.map(([value, o]) => ({ value, label: o.name }))
	);

	async function addStep() {
		if (!step.trim() || busy) return;
		busy = true;
		const ok = await addMilestone(id, step, stepDue);
		busy = false;
		failed = !ok;
		if (ok) {
			step = '';
			stepDue = '';
		}
	}

	async function move() {
		if (!to || busy) return;
		busy = true;
		const ok = await moveEndeavor(id, to);
		busy = false;
		failed = !ok;
		if (ok) {
			moving = false;
			to = '';
		}
	}
</script>

<svelte:head><title>{e.name} · Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/work/endeavors')} backLabel={crumbLabel(returnTo($page.url, '/work/endeavors'), 'Back to Endeavors')} nav={false}>
	<PageHead plain title={e.name} eyebrow="Endeavor" meta={e.outcome || 'No outcome written yet.'} />
	<div class="stage" role="group" aria-label="Stage">
		{#each ENDEAVOR_STATES as s (s.key)}
			<button type="button" class:on={stage === s.key} aria-pressed={stage === s.key} disabled={staging} onclick={() => setStage(s.key)}>{s.label}</button>
		{/each}
	</div>
	<Btn t="cool" href={withNext(`/work/tasks/new?endeavor=${id}`, `/work/endeavors/${id}`)} label="New task here" />
	<Row
		t="cool"
		href="/organizations/{e.org}"
		title="Organization"
		meta={ORGS[e.org]?.name ?? 'Not found'}
		trailing="↗"
	/>
	{#if spheres.length}<SphereTags keys={spheres} size="sm" />{/if}
	{#if moving}
		<Select label="Move to" options={orgOptions} bind:value={to} placeholder="Choose an organization" />
		<Note>
			{tasks.length === 0
				? 'It has no tasks, so only the endeavor moves.'
				: `Its ${tasks.length} task${tasks.length === 1 ? '' : 's'} move${tasks.length === 1 ? 's' : ''} with it.`}
		</Note>
		<Btn t="cool" label={busy ? 'Moving…' : 'Move it'} onclick={move} disabled={!to || busy} />
		<Btn primary={false} label="Keep it here" onclick={() => (moving = false)} />
	{:else}
		<Btn primary={false} label="Move to another organization" onclick={() => (moving = true)} />
	{/if}
	<Prog t="cool" title="Progress" value={how.progress} meta={how.label} />
	<Tabs items={['Overview', 'Tasks', 'People', 'Assets']} {active} onpick={(i) => (active = i)} />
	{#if active === 1}
		{#each tasks as t (t.id)}
			<Row t="cool" href="/work/tasks/{t.id}" title={t.name} meta="{stateLabel(stateOf(t))} · {t.when}" trailing="›" />
		{:else}
			<Blank>No tasks in this endeavor yet.</Blank>
		{/each}
		<Btn t="cool" href={withNext(`/work/tasks/new?endeavor=${id}`, `/work/endeavors/${id}`)} label="New task here" />
	{:else if active === 2}
		{#each people as p (p.id)}
			<Row t="cool" href="/people/{p.id}" title={p.name} meta="{p.open} open task{p.open === 1 ? '' : 's'} here" trailing="›" />
		{:else}
			<Blank>No one is on a task here yet. Tasks name who they are with.</Blank>
		{/each}
	{:else if active === 3}
		{#each held as a (a.id)}
			<Row t="cool" href="/records/assets/{a.id}" title={a.name} meta="Held by {ORGS[e.org]?.name ?? 'its organization'}" trailing="›" />
		{:else}
			<Blank>{ORGS[e.org]?.name ?? 'Its organization'} holds no assets yet.</Blank>
		{/each}
	{:else}
		{#if how.next}
			<Row
				t="cool"
				href={how.nextTask ? `/work/tasks/${how.nextTask}` : null}
				title={how.next}
				meta={how.nextMeta}
				trailing={how.nextWhen}
			/>
		{/if}
		{#if stats.length}<Stats items={stats} />{/if}
		{#if how.steps.length || !e.milestones}
			<ul class="steps" aria-label="Milestones">
				{#each how.steps as m (m.id)}
					<li class="step-row">
						<button type="button" class="step" class:done={m.done} aria-pressed={m.done} onclick={() => toggleMilestone(m.id)}>
							<span class="box" aria-hidden="true">{m.done ? '✓' : ''}</span>
							<span>{m.title}{#if m.due} · due {m.due instanceof Date ? m.due.toLocaleDateString() : m.due}{/if}</span>
						</button>
						<button type="button" class="drop" onclick={() => dropStep(m.id)}>Delete</button>
					</li>
				{:else}
					<li><Blank>No milestones yet. Progress is counted from its tasks until there are.</Blank></li>
				{/each}
			</ul>
			<Field label="New milestone" placeholder="A step on the way" bind:value={step} />
			<Field label="Due (optional)" type="date" hint="When this milestone should be done. Leave blank if there is no date yet." bind:value={stepDue} />
			<Btn primary={false} label={busy ? 'Adding…' : 'Add milestone'} onclick={addStep} disabled={!step.trim() || busy} />
		{/if}
		<Btn primary={false} label="Show all {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}" onclick={() => (active = 1)} />
	{/if}
	<ConfirmDelete
		label="Delete endeavor"
		title="Delete {e.name}?"
		meta="Its milestones go with it. If tasks still belong to it, Chief will say so."
		busy={deleting}
		error={status.error}
		blocked={status.blocked}
		onunlink={() => remove({ unlink: true })}
		onconfirm={remove}
	/>
	{#if failed}<Alert title="Could not save" meta={status.error || 'Try again.'} />{/if}
</Screen>

<style>
	.stage {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.stage button {
		min-height: 34px;
		padding: 0 13px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-display);
		font-size: 14px;
		font-weight: 600;
		color: var(--ink-3);
		cursor: pointer;
	}
	.stage button.on {
		border-color: color-mix(in srgb, var(--tone-cool) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-cool-tint) 100%);
		color: var(--tone-cool);
		font-weight: 700;
	}
	.stage button:disabled {
		opacity: 0.6;
	}
	.stage button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.steps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 7px;
	}
	.step {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: var(--tap-min);
		padding: 0 14px;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: inherit;
		font-size: 16px;
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}
	.step.done span:last-child {
		color: var(--ink-3);
		text-decoration: line-through;
	}
	.box {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		flex: none;
		border-radius: 6px;
		border: 1.5px solid var(--ink-3);
		font-size: 13px;
		font-weight: 700;
	}
	.step-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.step-row .step {
		flex: 1;
	}
	.drop {
		flex: none;
		min-height: var(--tap-min);
		padding: 0 12px;
		border: 0;
		background: transparent;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		color: var(--tone-alert);
		cursor: pointer;
	}
</style>
