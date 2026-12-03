<script>
	/**
	 * F2 Capture — Q9 Placement history.
	 * Grouped by what happened to the proposal, not by date. "Changed" is the
	 * most useful tab because it is where the model's blind spots show up.
	 *
	 * Signed in, it is the account's own jots by what became of them
	 * (decision 19): made into a task, sphered, or still in All life. The
	 * model's proposals have no records yet, so the sample shows those.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Tabs, Row, Btn, Blank } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { status, work } from '$lib/state.svelte.js';

	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const live = status.source === 'live';
	const STAGES = /** @type {const} */ (['tasked', 'sphered', 'thrown']);
	let active = $state(0);
	const shown = $derived(Object.entries(work.jots).filter(([, j]) => j.stage === STAGES[active]));
	/** @param {import('$lib/rows.js').Jot} j */
	const meta = (j) =>
		[
			j.org ? (ORGS[j.org]?.name ?? 'An organization') : 'All life',
			j.thrown,
			j.stage === 'tasked' && !taskThere(j) ? 'Task removed' : ''
		]
			.filter(Boolean)
			.join(' · ');
	/** A task a jot became may have been deleted since (the jot then keeps no link to it). @param {import('$lib/rows.js').Jot} j */
	const taskThere = (j) => Boolean(j.task && work.tasks[j.task]);
	/** The task if it is still there, else the jot itself, so a link never leads to Not found. @param {string} id @param {import('$lib/rows.js').Jot} j */
	const href = (id, j) => (taskThere(j) ? `/work/tasks/${j.task}` : `/jot/${id}/sphere`);
</script>

<svelte:head><title>Placement history · Chief</title></svelte:head>

<Screen back="/jot" nav={false}>
	{#if live}
		<Tabs items={['Became tasks', 'Sphered', 'In All life']} {active} onpick={(i) => (active = i)} />
		{#each shown as [id, j] (id)}
			<Row t="ai" href={href(id, j)} title={j.text} meta={meta(j)} trailing="›" />
		{:else}
			<Blank>No jots here yet.</Blank>
		{/each}
		<Row t="ai" href="/jot/unfiled" title="Unfiled jots" meta="Jots still in All life" trailing="›" />
	{:else}
		<Tabs items={['Approved', 'Changed', 'Undone']} {active} onpick={(i) => (active = i)} />
		<Row t="ai" title="Call my daughter" meta="Task + calendar" trailing="Approved" />
		<Row t="ai" title="Talk to Carmen" meta="Time changed, then approved" trailing="Changed" />
		<Row t="ai" title="Tire receipt" meta="Cash entry" trailing="Undone" />
		<Row
			t="ai"
			href="/jot/unfiled"
			title="Unfiled jots"
			meta="2 notes still need one answer"
			trailing="›"
		/>
		<Btn primary={false} label="Undo the last approval" />
	{/if}
</Screen>
