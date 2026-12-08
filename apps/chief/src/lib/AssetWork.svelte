<script>
	/**
	 * Work on an asset (Robert, 8 Dec 2026: "when I go into the Asset I
	 * don't even see how to put it in tasks with organizations").
	 *
	 * The open tasks tied to this asset, each with who does it and the
	 * organization it belongs to, a tap to finish it, and + Task to start
	 * one: it names this asset and belongs to the organization that holds
	 * it, unless another is picked, with a person if there is one.
	 */
	import { Select } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { holderOf } from '$lib/asset-board.js';
	import { orgChoices } from '$lib/org-options.js';
	import { addTaskFor, doneTask } from '$lib/now-actions.js';
	import { status, work } from '$lib/state.svelte.js';
	import { stateOf, waitingLine } from '$lib/tasks.js';
	import { say } from '$lib/toast.svelte.js';
	import { tick } from 'svelte';

	/** @type {{ id: string, name: string }} */
	let { id, name } = $props();

	const book = /** @type {any} */ (currentBook());
	const ORGS = /** @type {Record<string, any>} */ (book.orgs ?? {});
	const STAGE = { now: 'Now', soon: 'Soon', later: 'Later', done: 'Done' };
	const ORDER = { now: 0, soon: 1, later: 2, done: 3 };
	const holder = $derived(holderOf(id, book));

	const open = $derived(
		Object.entries(work.tasks)
			.filter(([, t]) => t.asset === id && stateOf(t) !== 'done')
			.sort(([, x], [, y]) => (ORDER[stateOf(x)] ?? 9) - (ORDER[stateOf(y)] ?? 9))
	);
	/** @param {any} t */
	const lineOf = (t) =>
		[
			STAGE[/** @type {keyof typeof STAGE} */ (stateOf(t))],
			t.org && ORGS[t.org] ? ORGS[t.org].name : '',
			t.person && work.people[t.person] ? `with ${work.people[t.person].name}` : t.who && t.who !== 'You' ? t.who : '',
			waitingLine(t)
		]
			.filter(Boolean)
			.join(' · ');

	const orgOptions = orgChoices(ORGS);
	const personOptions = $derived(
		Object.entries(work.people)
			.map(([value, p]) => ({ value, label: p.name }))
			.sort((x, y) => x.label.localeCompare(y.label))
	);

	let adding = $state(false);
	let taskName = $state('');
	let org = $state('');
	let person = $state('');
	let busy = $state(false);
	/** @type {HTMLInputElement|undefined} */
	let box = $state();

	async function start() {
		org = holder?.id ?? book.chief ?? '';
		person = '';
		adding = true;
		await tick();
		box?.focus();
	}
	async function add() {
		const n = taskName.trim();
		if (!n || busy) return;
		busy = true;
		status.error = '';
		const made = await addTaskFor(n, { kind: 'asset', id }, { org, person: person || null });
		busy = false;
		if (!made) {
			say(status.error || 'Could not add the task.');
			return;
		}
		taskName = '';
		say(`Added: ${n}`);
		box?.focus();
	}
	/** @param {string} tid @param {string} tname */
	async function done(tid, tname) {
		busy = true;
		status.error = '';
		const undo = await doneTask(tid);
		busy = false;
		if (undo) say(`Done: ${tname}`, { undo });
		else say(status.error || 'Could not mark it done.');
	}
</script>

<section class="work" aria-labelledby="work-h">
	<div class="wh">
		<h2 id="work-h">Work on it</h2>
		{#if open.length}<span class="n">{open.length} open</span>{/if}
	</div>
	{#if open.length}
		<ul>
			{#each open as [tid, t] (tid)}
				<li>
					<button type="button" class="tick" disabled={busy} onclick={() => done(tid, t.name)} aria-label="Mark {t.name} done">✓</button>
					<a href="/work/tasks/{tid}">
						<span class="tt">{t.name}</span>
						<span class="tm">{lineOf(t)}</span>
					</a>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="none">No open tasks on {name}. Add one to put it to work with an organization.</p>
	{/if}

	{#if adding}
		<form
			class="add"
			onsubmit={(e) => {
				e.preventDefault();
				add();
			}}
		>
			<label class="fld">
				<span>Task</span>
				<input bind:this={box} bind:value={taskName} maxlength="200" placeholder="What needs doing with {name}" />
			</label>
			<Select label="Belongs to" options={orgOptions} bind:value={org} placeholder="Choose an organization" required />
			<Select label="With a person" options={personOptions} bind:value={person} placeholder="Nobody" />
			<div class="acts">
				<button type="submit" class="go" disabled={!taskName.trim() || !org || busy}>Add task</button>
				<button type="button" onclick={() => (adding = false)}>Close</button>
			</div>
			<p class="hint">It starts at Now{holder ? `. ${holder.name} holds this asset, so the task belongs there unless you pick another` : ''}.</p>
		</form>
	{:else}
		<button type="button" class="plus" onclick={start}>+ Task</button>
	{/if}
</section>

<style>
	.work {
		--label-ink: var(--ink-2);
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 14px 16px;
		border-radius: 18px;
		background: #ffffff;
		color: var(--ink);
		box-shadow: 0 12px 26px -18px rgba(10, 6, 40, 0.8);
	}
	.wh {
		display: flex;
		align-items: baseline;
		gap: 10px;
	}
	h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 18px;
		font-weight: 800;
	}
	.n {
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-3);
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	li {
		display: flex;
		align-items: flex-start;
		gap: 10px;
		padding: 7px 0;
		border-top: 1px solid #f0edf7;
	}
	li a {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding-top: 2px;
		color: inherit;
		text-decoration: none;
	}
	.tt {
		font-size: 15.5px;
		font-weight: 700;
		line-height: 1.3;
	}
	.tm,
	.none,
	.hint {
		margin: 0;
		font-size: 13.5px;
		line-height: 1.4;
		color: var(--ink-3);
	}
	.tick {
		flex: none;
		width: 36px;
		height: 36px;
		border: 1.5px solid color-mix(in srgb, var(--tone-clay) 55%, #ffffff);
		border-radius: 50%;
		background: #ffffff;
		color: var(--tone-clay);
		font-size: 17px;
		font-weight: 800;
		cursor: pointer;
	}
	.add {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.fld {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.fld span {
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink-2);
	}
	.fld input {
		min-height: 46px;
		padding: 0 12px;
		border: 1px solid var(--input-line, #d8d2ee);
		border-radius: 12px;
		background: var(--input-bg, #fbfaff);
		font: inherit;
		font-size: 16px;
		color: var(--ink);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.acts button,
	.plus {
		min-height: 42px;
		padding: 0 16px;
		border: 1px solid #ddd6f3;
		border-radius: 999px;
		background: #ffffff;
		font: inherit;
		font-size: 15px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}
	.plus {
		align-self: flex-start;
	}
	.acts .go {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.acts .go:disabled {
		opacity: 0.5;
		cursor: default;
	}
	.tick:focus-visible,
	li a:focus-visible,
	.acts button:focus-visible,
	.plus:focus-visible,
	.fld input:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
</style>
