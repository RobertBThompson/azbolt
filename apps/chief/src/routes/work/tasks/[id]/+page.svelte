<script>
	/**
	 * B3 Work — W5 Task.
	 * Editing in place rather than opening an edit form. Every row is a 45pt
	 * target and opens a sheet, not a screen.
	 *
	 * The state is one of Now, Soon, Later, Done (decision 8). Waiting
	 * on… is set separately and leaves the state alone; marking a task
	 * complete takes the tag off.
	 *
	 * Where it belongs (decision 16): an endeavor, which is in an
	 * organization, or straight in an organization. Picking an endeavor
	 * puts the task in that endeavor's organization; the spheres come from
	 * the organization, never from the task.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Chips, ConfirmDelete, Facts, Field, PageHead, Row, Btn, Select, SectionHead, Tabs, SphereTags, Note } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { status, work } from '$lib/state.svelte.js';
	import { removeTask, saveTask } from '$lib/live.js';
	import { REPEATS, repeatLabel } from '$lib/repeat.js';
	import { parseEffect } from '$lib/valuelog.js';
	import Effect from './Effect.svelte';
	import { activeAssets, assetOf, currentBook } from '$lib/assets.js';
	import {
		TASK_STATES,
		EFFORT_LEVELS,
		endeavorRows,
		stateOf,
		taskLinks,
		taskOrg,
		taskSpheres,
		waitingLine,
		withState,
		withWaiting
	} from '$lib/tasks.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const id = $derived($page.params.id ?? '');
	// The load has already refused an id that is not a task.
	const task = $derived(work.tasks[id] ?? data.task);
	const at = $derived(TASK_STATES.findIndex((s) => s.key === stateOf(task)));
	// The task's own person and endeavor, or no link at all.
	const to = $derived(taskLinks(task));
	const endeavorName = $derived(
		task.endeavor ? (work.endeavors[task.endeavor]?.name ?? 'Not found') : 'Not linked'
	);
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const org = $derived(taskOrg(task, work.endeavors));
	const orgLink = $derived(taskLinks({ org }).org);
	const spheresOf = $derived(taskSpheres(task, work.endeavors));

	// Changing where it belongs: an endeavor, or just an organization.
	const orgOptions = Object.entries(ORGS).map(([value, o]) => ({ value, label: o.name }));
	const endeavorOptions = $derived(
		endeavorRows(work.endeavors).map((e) => ({ value: e.id, label: `${e.name} · ${ORGS[e.org]?.name ?? ''}` }))
	);
	let placing = $state(false);
	let pickOrg = $state('');
	let pickEndeavor = $state('');
	let pickDoneBy = $state('');
	function startPlacing() {
		pickOrg = org ?? '';
		pickEndeavor = task.endeavor ?? '';
		pickDoneBy = task.doneBy ?? '';
		placing = true;
	}
	async function place() {
		const home = pickEndeavor ? work.endeavors[pickEndeavor]?.org : pickOrg || null;
		const next = { ...task, endeavor: pickEndeavor, org: home, doneBy: pickDoneBy && pickDoneBy !== home ? pickDoneBy : null };
		if (await saveTask(id, next)) placing = false;
	}

	let waitingText = $state('');
	let taskName = $state('');
	let due = $state('');
	/** @type {import('$lib/tasks.js').EffortImpact | ''} */
	let effort = $state('');
	/** @type {import('$lib/tasks.js').EffortImpact | ''} */
	let impact = $state('');
	let asset = $state('');
	// Comes round again, and what a missed one costs (wave 16).
	let repeat = $state(/** @type {''|'daily'|'weekly'|'monthly'} */ (''));
	let missText = $state('');
	const missNum = $derived(repeat && asset && missText.trim() ? parseEffect(missText) : null);
	const assetOptions = $derived(activeAssets().map((a) => ({ value: a.id, label: a.name })));

	let deleting = $state(false);
	/** @param {Date|string|null|undefined} d */
	function dueISO(d) {
		if (!d) return '';
		if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
		if (d instanceof Date && !Number.isNaN(d.getTime()))
			return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
		return '';
	}
	$effect(() => {
		taskName = task.name;
		due = dueISO(task.due);
		effort = task.effort || '';
		impact = task.impact || '';
		asset = task.asset || '';
		repeat = task.repeat || '';
		missText = task.miss ? String(Math.abs(task.miss)) : '';
	});
	async function saveRepeat() {
		if (Number.isNaN(missNum)) return;
		await saveTask(id, {
			...task,
			repeat,
			repeatSpawned: repeat === task.repeat ? task.repeatSpawned : false,
			miss: repeat && missNum ? -Math.abs(missNum) : null
		});
	}
	async function saveRating() {
		await saveTask(id, {
			...task,
			effort,
			impact,
			asset: asset || null
		});
	}
	async function saveName() {
		if (!taskName.trim()) return;
		await saveTask(id, { ...task, name: taskName.trim() });
	}
	async function saveDue() {
		const d = due
			? new Date(Number(due.slice(0, 4)), Number(due.slice(5, 7)) - 1, Number(due.slice(8, 10)))
			: null;
		await saveTask(id, { ...task, due: d, when: due ? `Due ${due}` : 'No date yet' });
	}
	async function remove(opts = {}) {
		if (deleting) return;
		deleting = true;
		const ok = await removeTask(id, opts);
		deleting = false;
		if (ok) goto(returnTo($page.url, '/work'));
	}

	/** @param {import('$lib/tasks.js').TaskState} s */
	const move = (s) => saveTask(id, withState(task, s));
	/** @param {string} what */
	const wait = (what) => {
		saveTask(id, withWaiting(task, what));
		waitingText = '';
	};

	const stateLabel = $derived(TASK_STATES[at]?.label ?? 'Now');
	const dueLabel = $derived(
		due
			? new Date(
					Number(due.slice(0, 4)),
					Number(due.slice(5, 7)) - 1,
					Number(due.slice(8, 10))
				).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
			: task.when && task.when !== 'No date yet'
				? task.when
				: 'No date yet'
	);
	const whoHref = $derived(to.who ?? '');
	const summary = $derived([
		{ label: 'Status', value: waitingLine(task) ? `${stateLabel} · waiting` : stateLabel },
		{ label: 'Due date', value: dueLabel },
		...(task.repeat ? [{ label: 'Repeats', value: repeatLabel(task.repeat) }] : []),
		{ label: 'Who', value: task.who || 'Not assigned', href: whoHref || undefined }
	]);
</script>

<svelte:head><title>{task.name} · Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/work')} backLabel={crumbLabel(returnTo($page.url, '/work'), 'Back to Work')} nav={false}>
	<PageHead plain title={task.name} eyebrow="Task" meta={waitingLine(task) ? `${stateLabel} · waiting` : stateLabel} />
	{#if task.tags.length}<Chips t="cool" items={task.tags} />{/if}
	<Facts items={summary} />
	{#if stateOf(task) !== 'done'}
		<Btn t="cool" label="Mark complete" onclick={() => move('done')} />
	{:else}
		<Effect {id} {task} live={status.source === 'live'} mode="confirm" />
	{/if}

	<SectionHead label="The task" t="cool" size="large" />
	<Field label="Task" hint="What needs to happen, in a few words." bind:value={taskName} />
	<Btn primary={false} label="Save task" onclick={saveName} disabled={!taskName.trim()} />
	<Tabs items={TASK_STATES.map((s) => s.label)} active={at} onpick={(i) => move(TASK_STATES[i].key)} />
	<Field label="Due date" type="date" hint="Optional. Leave blank if there is no date yet." bind:value={due} />
	<Btn primary={false} label="Save due date" onclick={saveDue} />
	<Select label="Asset" options={assetOptions} bind:value={asset} placeholder="Not tied to an asset" />
	{#if asset && assetOf(asset)}
		<Row t="warm" href="/records/assets/{asset}" title="Tied to" meta={assetOf(asset)?.name} trailing="›" />
	{/if}
	<Select label="Effort" options={EFFORT_LEVELS.map((x) => ({ value: x.key, label: x.label }))} bind:value={effort} />
	<Select label="Impact" options={EFFORT_LEVELS.map((x) => ({ value: x.key, label: x.label }))} bind:value={impact} />
	<Note>Effort and impact are optional. They start blank, and they sort quick wins and big wins on the Asset board.</Note>
	<Btn primary={false} label="Save effort, impact and asset" onclick={saveRating} />
	{#if stateOf(task) !== 'done'}
		<Effect {id} {task} live={status.source === 'live'} mode="edit" />
	{/if}
	<Select
		label="Repeat"
		options={REPEATS.map((x) => ({ value: x.key, label: x.label }))}
		bind:value={repeat}
		placeholder="Does not repeat"
	/>
	{#if repeat && asset && assetOf(asset)}
		<Field
			label="If missed, take off {assetOf(asset)?.name}"
			placeholder="1"
			hint="Optional, in its own unit. When a date goes by undone, this is written to its log with the reason."
			bind:value={missText}
		/>
		{#if Number.isNaN(missNum)}<Note>Use a number, like 1.</Note>{/if}
	{/if}
	<Note>When a repeating task is marked complete, the next one is made for the next date.</Note>
	<Btn primary={false} label="Save repeat" onclick={saveRepeat} disabled={Number.isNaN(missNum)} />

	<SectionHead label="Waiting" t="cool" size="large" />
	{#if waitingLine(task)}
		<Row t="cool" title="Waiting on" meta={task.waitingOn?.what} flag="Waiting" />
		<Btn primary={false} label="No longer waiting" onclick={() => wait('')} />
	{:else if stateOf(task) !== 'done'}
		<Field label="Waiting on…" placeholder="Who or what it is held up by" hint="A person or a thing that is holding this up. Leave blank if nothing is." bind:value={waitingText} />
		{#if waitingText.trim()}
			<Btn primary={false} label="Mark as waiting" onclick={() => wait(waitingText)} />
		{/if}
	{:else}
		<Note>This task is done, so it is not waiting on anything.</Note>
	{/if}

	<SectionHead label="Where it belongs" t="cool" size="large" />
	<Row t="cool" href={to.who} title="Who" meta={task.who} trailing={to.who ? '›' : ''} />
	<Row t="cool" href={to.endeavor} title="Endeavor" meta={endeavorName} trailing={to.endeavor ? '›' : ''} />
	<Row
		t="cool"
		href={orgLink}
		title="Organization"
		meta={org ? (ORGS[org]?.name ?? 'Not found') : 'Not placed yet'}
		trailing={orgLink ? '›' : ''}
	/>
	{#if task.doneBy && task.doneBy !== org}
		<Row
			t="cool"
			href="/organizations/{task.doneBy}"
			title="Done by"
			meta={ORGS[task.doneBy]?.name ?? 'Not found'}
			trailing="›"
		/>
	{/if}
	{#if spheresOf.length}<SphereTags keys={spheresOf} size="sm" />{/if}
	{#if placing}
		<Select label="Endeavor" options={endeavorOptions} bind:value={pickEndeavor} placeholder="No endeavor" />
		{#if pickEndeavor}
			<Row t="cool" title="Organization" meta="{ORGS[work.endeavors[pickEndeavor]?.org]?.name ?? ''} · from the endeavor" />
		{:else}
			<Select label="Organization" options={orgOptions} bind:value={pickOrg} placeholder="Choose one" />
		{/if}
		<Select label="Done by" options={orgOptions} bind:value={pickDoneBy} placeholder="The organization it is for" />
		<Btn t="cool" label="Save where it belongs" onclick={place} disabled={!pickEndeavor && !pickOrg} />
	{:else}
		<Btn primary={false} label={org ? 'Change where it belongs' : 'Place it in an organization'} onclick={startPlacing} />
	{/if}
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<ConfirmDelete
		label="Delete task"
		title="Delete {task.name}?"
		meta="This cannot be undone."
		busy={deleting}
		error={status.error}
		blocked={status.blocked}
		onunlink={() => remove({ unlink: true })}
		onconfirm={remove}
	/>
</Screen>
