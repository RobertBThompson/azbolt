<script>
	/**
	 * Throw history (Homepage spec §05, phase 2): every throw, newest first,
	 * with what it became — a task, asset, person, organization or link, a
	 * thought kept as it is, or still waiting in Update it. Find narrows it
	 * by its words. Reopen puts a finished throw back into Update it; what
	 * it made is not touched. Discarded throws wait here 30 days, where
	 * Restore brings them back, before they are deleted for good.
	 *
	 * The words are always shown exactly as thrown.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { currentBook } from '$lib/assets.js';
	import { discardJot, finishJot, reopenJot } from '$lib/live.js';
	import { goneOn } from '$lib/rows.js';
	import { status, work } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';

	const book = /** @type {any} */ (currentBook());

	const SHOWS = /** @type {const} */ ([
		['all', 'All'],
		['made', 'Made something'],
		['kept', 'Kept as thoughts'],
		['open', 'In Update it'],
		['gone', 'Discarded']
	]);
	let show = $state(/** @type {'all'|'made'|'kept'|'open'|'gone'} */ ('all'));
	let find = $state('');

	/** @param {import('$lib/rows.js').Jot} j */
	const stateOf = (j) =>
		j.stage === 'discarded' ? 'gone' : j.stage !== 'tasked' ? 'open' : j.result || j.task ? 'made' : 'kept';
	/** @param {Date} d */
	const day = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

	/**
	 * What a throw became, and where it is, if it is still there.
	 * @param {import('$lib/rows.js').Jot} j
	 * @returns {{ text: string, href: string|null }}
	 */
	function became(j) {
		if (j.pending) return { text: 'Saved on this device · waits to sync', href: null };
		if (j.stage === 'discarded') {
			const gone = goneOn(j);
			return { text: gone ? `Discarded · deleted for good ${day(gone)}` : 'Discarded', href: null };
		}
		if (j.stage !== 'tasked') return { text: 'Waiting in Update it', href: '/?view=jot' };
		const r = j.result ?? (j.task ? { type: 'task', id: j.task } : null);
		if (!r) return { text: 'Kept as a thought', href: null };
		/** @type {Record<string, [any, string, string]>} */
		const where = {
			task: [work.tasks[r.id], `/work/tasks/${r.id}`, 'Task'],
			asset: [book.assets?.[r.id], `/records/assets/${r.id}`, 'Asset'],
			person: [work.people[r.id], `/people/${r.id}`, 'Person'],
			organization: [book.orgs?.[r.id], `/organizations/${r.id}`, 'Organization']
		};
		if (r.type === 'link') return { text: 'Linked two records', href: null };
		const w = where[r.type];
		if (!w) return { text: `Became a ${r.type}`, href: null };
		return w[0] ? { text: `${w[2]}: ${w[0].name ?? ''}`, href: w[1] } : { text: `${w[2]}, since removed`, href: null };
	}

	const all = $derived(Object.entries(work.jots));
	const counts = $derived({
		all: all.filter(([, j]) => stateOf(j) !== 'gone').length,
		made: all.filter(([, j]) => stateOf(j) === 'made').length,
		kept: all.filter(([, j]) => stateOf(j) === 'kept').length,
		open: all.filter(([, j]) => stateOf(j) === 'open').length,
		gone: all.filter(([, j]) => stateOf(j) === 'gone').length
	});
	const shown = $derived.by(() => {
		const q = find.trim().toLowerCase();
		return all.filter(
			([, j]) => (show === 'all' ? stateOf(j) !== 'gone' : stateOf(j) === show) && (!q || j.text.toLowerCase().includes(q))
		);
	});

	/** @param {string} id */
	async function reopen(id) {
		const before = work.jots[id];
		if (!before) return;
		status.error = '';
		if (!(await reopenJot(id))) {
			say(status.error || 'Could not reopen it.');
			return;
		}
		if (before.stage === 'discarded') {
			say('Restored to Update it.', { undo: () => discardJot(id) });
			return;
		}
		const result = before.result ?? (before.task ? { type: 'task', id: before.task } : null);
		say('Back in Update it.', { undo: () => finishJot(id, /** @type {any} */ (result)) });
	}
</script>

<svelte:head><title>Throw history · Chief</title></svelte:head>

<Screen back="/?view=jot" backLabel="Back to Jot" nav={false}>
	<h1 class="title">Throw history</h1>
	<section class="pane" aria-label="Throws">
		<div class="tools">
			<input type="search" bind:value={find} placeholder="Find by words" aria-label="Find a throw by its words" />
			<div class="shows" role="radiogroup" aria-label="Show">
				{#each SHOWS as [key, label] (key)}
					<button type="button" role="radio" aria-checked={show === key} onclick={() => (show = key)}>
						{label}<span class="c">{counts[key]}</span>
					</button>
				{/each}
			</div>
		</div>
		<ul class="list">
			{#each shown as [id, j] (id)}
				{@const b = became(j)}
				<li>
					<div class="words">
						<span class="w">{j.text}</span>
						<span class="m">
							{#if b.href}<a href={b.href}>{b.text}</a>{:else}{b.text}{/if}{j.thrown ? ` · ${j.thrown}` : ''}
						</span>
					</div>
					{#if stateOf(j) !== 'open'}
						<button type="button" class="reopen" onclick={() => reopen(id)}>{stateOf(j) === 'gone' ? 'Restore' : 'Reopen'}</button>
					{/if}
				</li>
			{:else}
				<li class="none">{find.trim() ? 'No throw has those words.' : 'Nothing here yet.'}</li>
			{/each}
		</ul>
	</section>
</Screen>

<style>
	.title {
		margin: 0 2px;
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 800;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.pane {
		display: flex;
		flex-direction: column;
		border-radius: 18px;
		background: #fcfbff;
		color: var(--ink);
		box-shadow: 0 20px 44px -26px rgba(8, 4, 36, 0.95);
		overflow: hidden;
	}
	.tools {
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 12px 14px;
		background: #f1eef9;
		border-bottom: 1px solid #e4dff2;
	}
	.tools input {
		min-height: 40px;
		padding: 0 12px;
		border: 1.5px solid #d9d3ee;
		border-radius: 12px;
		background: #ffffff;
		font: inherit;
		font-size: 16px;
		color: var(--ink);
	}
	.shows {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.shows button {
		min-height: 32px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 10px;
		border: 1px solid #dcd5f0;
		border-radius: 9px;
		background: #ffffff;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}
	.shows button[aria-checked='true'] {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.c {
		font-weight: 600;
		opacity: 0.7;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 4px 14px 8px;
	}
	.list li {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 9px 0;
	}
	.list li + li {
		border-top: 1px solid #ece8f5;
	}
	.words {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.w {
		font-size: 14.5px;
		font-weight: 600;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.m {
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.m a {
		font-weight: 700;
		color: var(--tone-cool);
		text-decoration: none;
	}
	.reopen {
		flex: none;
		min-height: 32px;
		padding: 0 10px;
		border: 1px solid #dcd5f0;
		border-radius: 9px;
		background: #ffffff;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-2);
		cursor: pointer;
	}
	.none {
		font-size: 13.5px;
		color: var(--ink-3);
	}
	.tools input:focus-visible,
	.shows button:focus-visible,
	.reopen:focus-visible,
	.m a:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
