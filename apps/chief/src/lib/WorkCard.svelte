<script>
	/**
	 * One subject in NOW (now.js): who or what it is, what is going on with
	 * it, and what can be done with it right now. Not a link to its data:
	 * its Now tasks, each with what else it is tied to, and small actions
	 * on the same line as its name: call, text or email, + task, pin, open.
	 *
	 * Built to be dense (Robert, 8 Dec 2026: "why would you have big Call
	 * buttons instead of a little ☎"): actions are icons, tasks are lines,
	 * and the subject is a block inside the NOW panel, not a box of its own,
	 * so there is room for more on it later.
	 *
	 * Closed (the rest, past the first few), it is the name line and the
	 * first task, and opens in place when the name is tapped.
	 */
	import { Icon } from '$lib/kit';
	import { doneTask, addTaskFor } from '$lib/now-actions.js';
	import { status } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';
	import { tick } from 'svelte';

	/**
	 * @type {{
	 *   subject: import('$lib/now.js').Subject,
	 *   open?: boolean,
	 *   ontoggle?: () => void,
	 *   onpin?: () => void,
	 *   onunpin?: () => void
	 * }}
	 */
	let { subject, open = true, ontoggle, onpin, onunpin } = $props();

	const KIND = { person: 'Person', org: 'Organization', asset: 'Asset', self: 'You' };
	const s = $derived(subject);
	const first = $derived(s.tasks[0]);
	const sub = $derived([KIND[s.kind], s.line].filter(Boolean).join(' · '));

	let adding = $state(false);
	let newName = $state('');
	let busy = $state(false);
	/** @type {HTMLInputElement|undefined} */
	let box = $state();

	/** @param {import('$lib/now.js').Work} t */
	async function done(t) {
		busy = true;
		status.error = '';
		const undo = await doneTask(t.id);
		busy = false;
		if (undo) say(`Done: ${t.name}`, { undo });
		else say(status.error || 'Could not mark it done.');
	}
	async function startAdd() {
		adding = true;
		await tick();
		box?.focus();
	}
	async function add() {
		const name = newName.trim();
		if (!name || busy) return;
		busy = true;
		status.error = '';
		const id = await addTaskFor(name, s);
		busy = false;
		if (!id) {
			say(status.error || 'Could not add the task.');
			return;
		}
		newName = '';
		say(`Added: ${name}`);
		box?.focus();
	}
	const tel = (/** @type {string} */ p) => p.replace(/[^\d+]/g, '');
</script>

{#snippet line(/** @type {import('$lib/now.js').Work} */ t)}
	<li>
		<button type="button" class="tick" disabled={busy} onclick={() => done(t)} aria-label="Mark {t.name} done">
			<Icon name="check" size={14} />
		</button>
		<a class="tn" href="/work/tasks/{t.id}">
			{#if t.badge}<span class="badge b-{t.badge.tone}">{t.badge.text}</span>{/if}
			<span class="tt">{t.name}</span>
			{#if t.with.length || t.waiting}
				<span class="tm">· {[t.with.length ? `with ${t.with.join(', ')}` : '', t.waiting].filter(Boolean).join(' · ')}</span>
			{/if}
		</a>
	</li>
{/snippet}

<div class="wc k-{s.kind}">
	<div class="top">
		{#if ontoggle}
			<button type="button" class="who" aria-expanded={open} onclick={ontoggle}>
				<span class="nm">{s.name}</span>
				<span class="sub">{sub}</span>
			</button>
		{:else}
			<div class="who">
				<span class="nm">{s.name}</span>
				<span class="sub">{sub}</span>
			</div>
		{/if}
		<div class="icons">
			{#if s.phone}
				<a href="tel:{tel(s.phone)}" title="Call {s.name}" aria-label="Call {s.name}"><Icon name="phone" size={16} /></a>
				<a href="sms:{tel(s.phone)}" title="Text {s.name}" aria-label="Text {s.name}"><Icon name="message" size={17} /></a>
			{/if}
			{#if s.email}
				<a href="mailto:{s.email}" title="Email {s.name}" aria-label="Email {s.name}"><Icon name="mail" size={17} /></a>
			{/if}
			<button type="button" title="Add a task with {s.name}" aria-label="Add a task with {s.name}" onclick={startAdd}>
				<Icon name="plus" size={18} />
			</button>
			{#if onunpin}
				<button type="button" class="pinned" title="Unpin from Front" aria-label="Unpin {s.name} from Front" onclick={onunpin}>
					<Icon name="pin-solid" size={17} />
				</button>
			{:else if onpin}
				<button type="button" title="Pin to Front" aria-label="Pin {s.name} to Front" onclick={onpin}>
					<Icon name="pin" size={17} />
				</button>
			{/if}
			<a href={s.href} title="Open {s.name}" aria-label="Open {s.name}"><Icon name="chev" size={17} /></a>
		</div>
	</div>

	{#if s.tasks.length}
		<ul class="tasks" aria-label="Now work with {s.name}">
			{#if open}
				{#each s.tasks as t (t.id)}{@render line(t)}{/each}
			{:else if first}
				{@render line(first)}
				{#if s.tasks.length > 1}
					<li class="more"><button type="button" onclick={ontoggle}>+{s.tasks.length - 1} more</button></li>
				{/if}
			{/if}
		</ul>
	{:else}
		<p class="none">No Now work. Add a task to start.</p>
	{/if}

	{#if adding}
		<form
			class="add"
			onsubmit={(e) => {
				e.preventDefault();
				add();
			}}
		>
			<input bind:this={box} bind:value={newName} maxlength="200" placeholder="A task with {s.name}" aria-label="New task with {s.name}" />
			<button type="submit" class="go" disabled={!newName.trim() || busy}>Add</button>
			<button type="button" class="x" onclick={() => (adding = false)} aria-label="Stop adding"><Icon name="close" size={16} /></button>
		</form>
	{/if}
</div>

<style>
	.wc {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 9px 0 8px;
		color: var(--ink);
	}
	.top {
		display: flex;
		align-items: flex-start;
		gap: 6px;
	}
	.who {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
		padding: 2px 0;
		border: 0;
		background: transparent;
		font: inherit;
		text-align: left;
		color: inherit;
	}
	button.who {
		cursor: pointer;
	}
	.nm {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 15.5px;
		font-weight: 800;
		line-height: 1.25;
		overflow-wrap: anywhere;
	}
	/* The kind, as a small mark before the name. */
	.nm::before {
		content: '';
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 2px;
		background: var(--k);
	}
	.k-person {
		--k: var(--tone-cool);
	}
	.k-org {
		--k: #6d6590;
	}
	.k-asset {
		--k: var(--tone-brand);
	}
	.k-self {
		--k: var(--tone-clay);
	}
	.sub {
		padding-left: 15px;
		font-size: 12.5px;
		line-height: 1.3;
		color: var(--ink-3);
	}
	.icons {
		flex: none;
		display: flex;
		align-items: center;
		margin-right: -5px;
	}
	@media (min-width: 48rem) {
		.icons a,
		.icons button {
			width: 34px;
			height: 34px;
		}
	}
	.icons a,
	.icons button {
		width: 30px;
		height: 32px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: var(--ink-3);
		cursor: pointer;
	}
	.icons a:hover,
	.icons button:hover {
		background: #f1eef8;
		color: var(--ink);
	}
	.icons .pinned {
		color: var(--tone-brand);
	}
	.tasks {
		list-style: none;
		margin: 0;
		padding: 0 0 0 15px;
		display: flex;
		flex-direction: column;
	}
	.tasks li {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		padding: 3px 0;
	}
	.tick {
		position: relative;
		flex: none;
		width: 24px;
		height: 24px;
		margin-top: 1px;
		display: grid;
		place-items: center;
		border: 1.5px solid #cfc7e6;
		border-radius: 50%;
		background: #ffffff;
		color: transparent;
		cursor: pointer;
	}
	/* Same look, but a thumb-sized area (44px) around the 24px circle. */
	.tick::before {
		content: '';
		position: absolute;
		inset: -10px;
	}
	.tick:hover {
		border-color: var(--tone-clay);
		color: var(--tone-clay);
	}
	.tn {
		flex: 1;
		min-width: 0;
		padding-top: 2px;
		font-size: 14.5px;
		line-height: 1.35;
		color: inherit;
		text-decoration: none;
	}
	.tt {
		font-weight: 600;
	}
	.tm {
		font-size: 13px;
		color: var(--ink-3);
	}
	.badge {
		display: inline-block;
		margin-right: 5px;
		padding: 0 7px;
		border-radius: 6px;
		font-size: 11.5px;
		font-weight: 800;
		line-height: 18px;
		vertical-align: 1px;
	}
	.b-alert {
		background: var(--tone-alert-tint);
		color: var(--tone-alert);
	}
	.b-warm {
		background: var(--tone-clay-tint);
		color: var(--tone-clay);
	}
	.b-cool {
		background: #eeeaf7;
		color: var(--ink-2);
	}
	.more button {
		margin-left: 32px;
		padding: 2px 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13px;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.none {
		margin: 0;
		padding-left: 15px;
		font-size: 13px;
		color: var(--ink-3);
	}
	.add {
		display: flex;
		gap: 4px;
		margin: 4px 0 0 15px;
	}
	.add input {
		flex: 1;
		min-width: 0;
		min-height: 38px;
		padding: 0 10px;
		border: 1px solid #d9d3ee;
		border-radius: 10px;
		background: #ffffff;
		font: inherit;
		font-size: 16px;
		color: var(--ink);
	}
	.add .go {
		min-height: 38px;
		padding: 0 14px;
		border: 0;
		border-radius: 10px;
		background: #221a4d;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		color: #ffffff;
		cursor: pointer;
	}
	.add .go:disabled {
		background: #e7e3f3;
		color: var(--ink-3);
		cursor: default;
	}
	.add .x {
		width: 38px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 10px;
		background: transparent;
		color: var(--ink-3);
		cursor: pointer;
	}
	.who:focus-visible,
	.tick:focus-visible,
	.tn:focus-visible,
	.icons a:focus-visible,
	.icons button:focus-visible,
	.more button:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 1px;
	}
</style>
