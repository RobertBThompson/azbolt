<script>
	/**
	 * Work — Calendar.
	 *
	 * Day, week and month views of the account's own dates: tasks,
	 * milestones, tied payments and income, uncovered liability
	 * schedules, and money accounts due for a balance update. Tapping
	 * a row opens that record. Sphere focus (decision 10) hides records
	 * in spheres with no overlap. External calendar sync is not built.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Tabs, Row, Btn, Banner } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { shell, work } from '$lib/state.svelte.js';
	import { focusView } from '$lib/focus.js';
	import { sphereOf } from '$lib/spheres.js';
	import {
		calendarItems,
		groupByDay,
		isoDay,
		kindLabel,
		monthGrid,
		startOfMonth,
		startOfWeek,
		viewRange
	} from '$lib/calendar.js';

	const VIEWS = /** @type {const} */ (['day', 'week', 'month']);
	const VIEW_LABELS = ['Day', 'Week', 'Month'];
	let viewAt = $state(0);
	let cursor = $state(new Date());
	const view = $derived(VIEWS[viewAt] ?? 'day');
	const range = $derived(viewRange(view, cursor));
	const book = $derived(currentBook());
	const now = $derived(new Date());

	const raw = $derived(calendarItems({ book, work, from: range.from, to: range.to, now }));
	const focused = $derived(focusView(raw, (item) => item.spheres, shell.sphere, shell.overlaps));
	const items = $derived(focused.map((r) => r.item));
	/** @type {Record<string, { opacity: number, scale: number }>} */
	const looks = $derived(Object.fromEntries(focused.map((r) => [r.item.id, r.look])));
	const days = $derived(groupByDay(items));

	const title = $derived(heading(view, cursor));
	const focusLine = $derived(shell.sphere === 'all' ? '' : `In ${sphereOf(shell.sphere).name}`);

	/** @param {number} step */
	function move(step) {
		const d = new Date(cursor);
		if (view === 'week') d.setDate(d.getDate() + step * 7);
		else if (view === 'month') d.setMonth(d.getMonth() + step);
		else d.setDate(d.getDate() + step);
		cursor = d;
	}

	function today() {
		cursor = new Date();
	}

	/**
	 * @param {'day'|'week'|'month'} v
	 * @param {Date} d
	 */
	function heading(v, d) {
		const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
		const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
		if (v === 'month') return `${months[d.getMonth()]} ${d.getFullYear()}`;
		if (v === 'week') {
			const from = startOfWeek(d);
			const to = new Date(from);
			to.setDate(to.getDate() + 6);
			const sameMonth = from.getMonth() === to.getMonth();
			return sameMonth
				? `${months[from.getMonth()]} ${from.getDate()}–${to.getDate()}, ${from.getFullYear()}`
				: `${months[from.getMonth()]} ${from.getDate()} – ${months[to.getMonth()]} ${to.getDate()}, ${to.getFullYear()}`;
		}
		return `${weekdays[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
	}

	/** @param {Date} d */
	function dayLabel(d) {
		const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
		return `${weekdays[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()}`;
	}

	const grid = $derived(view === 'month' ? monthGrid(cursor) : []);
	const counts = $derived(Object.fromEntries(days.map((g) => [g.key, g.items.length])));
	const todayKey = $derived(isoDay(now));
</script>

<svelte:head><title>Calendar · Chief</title></svelte:head>

<Screen back="/work">
	<Tabs items={VIEW_LABELS} active={viewAt} onpick={(i) => (viewAt = i)} />
	<Banner t="cool" title={title} meta={focusLine} />
	<div class="nav">
		<button type="button" class="nav-btn" onclick={() => move(-1)}>Previous {view}</button>
		<button type="button" class="nav-btn" onclick={today}>Today</button>
		<button type="button" class="nav-btn" onclick={() => move(1)}>Next {view}</button>
	</div>
	{#if view === 'month'}
		<div class="month" aria-hidden="true">
			{#each ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as w}
				<span class="dow">{w}</span>
			{/each}
			{#each grid as cell (isoDay(cell.date))}
				<span class="cell" class:out={!cell.inMonth} class:today={isoDay(cell.date) === todayKey} class:has={counts[isoDay(cell.date)]}>
					{cell.date.getDate()}{#if counts[isoDay(cell.date)]}<sup>{counts[isoDay(cell.date)]}</sup>{/if}
				</span>
			{/each}
		</div>
	{/if}

	{#each days as group (group.key)}
		{#if view !== 'day'}
			<Banner t="cool" title={dayLabel(group.date)} meta="" />
		{/if}
		{#each group.items as item (item.id)}
			<div style="opacity: {looks[item.id]?.opacity ?? 1}; transform: scale({looks[item.id]?.scale ?? 1})">
				<Row
					t={item.kind === 'task' || item.kind === 'milestone' ? 'cool' : 'warm'}
					href={item.href}
					title={item.title}
					meta="{kindLabel(item.kind)} · {item.meta}"
					trailing="›"
				/>
			</div>
		{/each}
	{:else}
		<div class="empty">
			<p>Nothing dated this {view}. Tasks with a date and scheduled payments show here.</p>
			<Btn t="cool" href="/work/tasks/new" label="Add a task with a date" />
		</div>
	{/each}
</Screen>

<style>
	.empty {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.empty p {
		margin: 4px 2px 0;
		font-size: 15px;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.nav {
		display: flex;
		gap: 8px;
		margin: 0 0 11px;
	}
	.nav-btn {
		flex: 1;
		min-height: 44px;
		border: 1px solid var(--glass-line);
		border-radius: 999px;
		padding: 8px 12px;
		background: var(--glass);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 6px 14px -6px rgba(30, 20, 90, 0.5);
		color: var(--ink);
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 700;
		cursor: pointer;
		text-shadow: none;
	}
	.nav-btn:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.month {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 4px;
		margin: 0 0 14px;
		text-align: center;
		font-size: 12px;
	}
	.dow {
		opacity: 0.6;
		font-weight: 600;
	}
	.cell {
		padding: 6px 0;
		border-radius: 6px;
	}
	.cell.out {
		opacity: 0.35;
	}
	.cell.today {
		outline: 1px solid color-mix(in srgb, currentColor 40%, transparent);
	}
	.cell.has {
		background: color-mix(in srgb, currentColor 10%, transparent);
		font-weight: 600;
	}
	.cell sup {
		font-size: 9px;
		margin-left: 1px;
	}
</style>
