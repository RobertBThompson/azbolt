<script>
	/**
	 * B3 Work — W8 Calendar item.
	 * A scheduled task and an external event share the calendar but keep
	 * their identity visible. Removing this block from time never deletes
	 * the task it came from.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { showDays } from '$lib/dates.js';
	import { Banner, Row, Btn } from '$lib/kit';
	import { TASKS } from '$lib/data.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	// The load has already refused an id that is not on the calendar.
	const c = $derived(data.item);
	const task = $derived(c.task && Object.hasOwn(TASKS, c.task) ? TASKS[c.task] : null);
</script>

<svelte:head><title>Calendar item · Chief</title></svelte:head>

<Screen back="/work/calendar" nav={false}>
	<Banner t="cool" title={c.name} meta={c.kind} />
	<Row t="cool" title="When" meta={showDays(c.when)} trailing="›" />
	<Row t="cool" title="Calendar" meta={c.calendar} trailing="›" />
	{#if task}
		<Row t="cool" href="/work/tasks/{c.task}" title="Linked task" meta={task.name} trailing="↗" />
		<Btn t="cool" href="/work/tasks/{c.task}" label="Open task" />
	{:else}
		<Row t="cool" title="Linked task" meta="Not linked to a task" />
	{/if}
	<Btn primary={false} href="/work/calendar" label="Remove from calendar" />
</Screen>
