<script>
	/**
	 * One rule, built out by level (Robert, "UX Levels", 2 Dec).
	 *
	 * The supplier example: "I make a Rule for it" (Level 1). "Level 2… I
	 * tie that rule to the organizations affected." "Level 3, I create an
	 * Endeavor to follow through." "Level 4, I create the tasks." So the
	 * page reads top to bottom in that order:
	 *
	 * - The rule, in the Chief's words, and what it guards.
	 * - Who it affects: every organization as a tie that goes on and off
	 *   with one tap, saved as it is tapped. Through them it is in their
	 *   spheres.
	 * - Follow through: its endeavor, made here in one tap if it has none,
	 *   and its watch date.
	 * - Its tasks, and how it went: Kept it or Missed it, the Chief's own
	 *   word. A missed rule asks for a task to put it right.
	 *
	 * A rule whose watch date went by unchecked says so at the top, with
	 * the two answers right there. Changing the words, the date, what it
	 * guards or which endeavor follows it through is under Edit; deleting
	 * it last, as on every record's page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import {
		Alert,
		Banner,
		Blank,
		Btn,
		Delete,
		Facts,
		Field,
		Note,
		Prog,
		Row,
		SectionHead,
		Select,
		SphereTags,
		Ties
	} from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createEndeavor, destroy, selfOrganization, updateRule } from '$lib/pb.js';
	import { RULE_REPEATS, marking, onDay, ruleSpheres, watchPassed } from '$lib/rules.js';
	import { TASK_STATES, inOrder, isLate, progressOf, taskLine } from '$lib/work.js';
	import { work, kept, load, endeavorOf, ruleOf } from '$lib/work.svelte.js';

	const id = page.params.id ?? '';
	const first = /** @type {import('$lib/rules.js').Rule} */ (ruleOf(id));
	const r = $derived(ruleOf(id) ?? first);
	const now = new Date();

	/* Every organization, you first, then by name, in an order that does
	   not move as ties go on and off. */
	const everyone = $derived(
		[...work.orgs].sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name))
	);
	const ties = $derived(
		everyone.map((o) => ({
			key: o.id,
			label: o.self ? 'You' : o.name,
			on: r.organizations.includes(o.id)
		}))
	);
	const tiedNames = $derived(ties.filter((t) => t.on).map((t) => t.label));

	const e = $derived(r.endeavor ? endeavorOf(r.endeavor) : null);
	const mine = $derived(e ? work.tasks.filter((t) => t.endeavor === e.id) : []);
	const open = $derived(
		TASK_STATES.filter((s) => s !== 'Done').flatMap((s) =>
			inOrder(mine.filter((t) => t.state === s))
		)
	);
	const p = $derived(e ? progressOf(e.id, work.tasks) : null);
	const passed = $derived(watchPassed(r, now));
	const missed = $derived(r.outcome === 'Missed');
	/** Where a task to put it right goes: under its endeavor, or for whoever it affects. */
	const putRight = $derived(
		e
			? `/work/tasks/new?endeavor=${e.id}`
			: r.organizations.length
				? `/work/tasks/new?organization=${r.organizations[0]}`
				: '/work/tasks/new'
	);

	const facts = $derived(
		[
			r.watch
				? {
						label: 'Watch date',
						value: `${onDay(r.watch, now)}${r.repeats ? `, ${r.repeats.toLowerCase()}` : ''}`
					}
				: null,
			r.guards ? { label: 'What it guards', value: r.guards } : null,
			r.outcome && r.outcomeOn
				? { label: 'Last checked', value: `${r.outcome} ${onDay(r.outcomeOn, now)}` }
				: null
		].filter((x) => x !== null)
	);

	let busy = $state(false);
	let fault = $state('');

	/** @param {() => Promise<unknown>} change */
	async function run(change) {
		if (busy) return false;
		busy = true;
		fault = '';
		try {
			await change();
			await load();
			busy = false;
			return true;
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
			return false;
		}
	}

	/** Level 2: tie or untie, saved as it is tapped. @param {string} org */
	const toggle = (org) =>
		run(() =>
			updateRule(id, {
				organizations: r.organizations.includes(org)
					? r.organizations.filter((x) => x !== org)
					: [...r.organizations, org]
			})
		);

	/** Level 3: an endeavor to follow it through, on the first one it affects, or yours. */
	const followThrough = () =>
		run(async () => {
			const whose = r.organizations[0] || (await selfOrganization())?.id;
			if (!whose) throw new Error('There is no organization to give it to yet.');
			const words = r.text.length > 70 ? `${r.text.slice(0, 69).trimEnd()}…` : r.text;
			const made = await createEndeavor({
				name: `Keep: ${words}`,
				outcome: '',
				organization: whose,
				stage: 'Now'
			});
			await updateRule(id, { endeavor: made.id });
		});

	/** Level 4: the Chief's word on how it went. @param {'Kept'|'Missed'} how */
	const mark = (how) => run(() => updateRule(id, marking(r, how, new Date())));

	let editing = $state(false);
	let text = $state('');
	let watch = $state('');
	let repeats = $state('');
	let guards = $state('');
	let endeavor = $state('');
	const endeavors = $derived(
		work.endeavors
			.filter((x) => x.stage !== 'Done' || x.id === r.endeavor)
			.map((x) => ({ value: x.id, label: x.name }))
	);
	function edit() {
		({ text, watch, repeats, guards, endeavor } = r);
		fault = '';
		editing = true;
	}
	async function save() {
		if (await run(() => updateRule(id, { text, watch, repeats, guards, endeavor })))
			editing = false;
	}
</script>

<svelte:head><title>Rule · Chief</title></svelte:head>

<Screen back="/work/rules">
	{#if editing}
		<form
			onsubmit={(ev) => {
				ev.preventDefault();
				save();
			}}
		>
			<Field label="The rule" bind:value={text} lines={2} required />
			<Field label="Date to watch" type="date" bind:value={watch} />
			<Select
				label="Comes round again"
				options={RULE_REPEATS}
				bind:value={repeats}
				placeholder="Once"
			/>
			<Field
				label="What it guards"
				placeholder="Optional: good standing, safety, the contract…"
				bind:value={guards}
			/>
			<Select
				label="Endeavor that follows it through"
				options={endeavors}
				bind:value={endeavor}
				placeholder="None yet"
			/>
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Saving…' : 'Save changes'}
				disabled={busy || !text.trim()}
			/>
			<Btn primary={false} label="Cancel" onclick={() => (editing = false)} />
		</form>
	{:else}
		<header class="who">
			<p class="kind">Rule</p>
			<h1>{r.text}</h1>
			{#if r.guards}<p>Guards {r.guards.charAt(0).toLowerCase() + r.guards.slice(1)}</p>{/if}
		</header>

		{#if passed && kept()}
			<Alert
				title="Its watch date went by {onDay(r.watch, now)}"
				meta="Was it kept? Say so, and {r.repeats
					? 'it moves on to the next date'
					: 'it goes quiet'}."
			/>
			<div class="pair">
				<Btn t="cool" label="Kept it" onclick={() => mark('Kept')} disabled={busy} />
				<Btn primary={false} label="Missed it" onclick={() => mark('Missed')} disabled={busy} />
			</div>
		{:else if missed}
			<Alert
				title="Missed {onDay(r.outcomeOn, now)}"
				meta="A broken rule needs putting right. Add a task for it, then mark it kept."
			/>
			{#if kept()}<Btn t="alert" href={putRight} label="Add a task to put it right" />{/if}
		{/if}

		{#if r.organizations.length}<SphereTags keys={ruleSpheres(r, work.orgs)} />{/if}

		<SectionHead label="Who it affects" t="cool" count={tiedNames.length} />
		{#if kept()}
			<Ties t="cool" label="Tap to tie or untie" items={ties} ontoggle={toggle} />
			<Note>
				{tiedNames.length
					? 'It shows in their spheres, and on their pages.'
					: 'Tied to nobody yet, so it shows whatever sphere you look through.'}
			</Note>
		{:else}
			<Blank>{tiedNames.length ? tiedNames.join(', ') : 'Nobody yet.'}</Blank>
		{/if}

		<SectionHead label="Follow through" t="cool" />
		{#if e}
			<Row
				t="cool"
				href="/work/endeavors/{e.id}"
				title={e.name}
				meta="The endeavor that keeps it · {e.stage.toLowerCase()}"
				trailing="›"
			/>
		{:else if kept()}
			<Btn
				t="cool"
				label={busy ? 'Making it…' : 'Make an endeavor to follow it through'}
				onclick={followThrough}
				disabled={busy}
			/>
		{:else}
			<Blank>No endeavor follows it through yet.</Blank>
		{/if}
		{#if facts.length}<Facts items={facts} />{/if}

		{#if e}
			<SectionHead label="Its tasks" t="cool" count={open.length} />
			{#if p && p.share !== null}
				<Prog t="cool" title="Done" value={p.share} meta="{p.done} of {p.total} tasks done" />
			{/if}
			{#each open as t (t.id)}
				<Row
					t={isLate(t) ? 'alert' : 'cool'}
					href="/work/tasks/{t.id}"
					title={t.name}
					meta={[t.state, taskLine(t, [])].filter(Boolean).join(' · ')}
					trailing="›"
				/>
			{:else}
				<Blank>{mine.length ? 'Every task is done.' : 'No tasks yet.'}</Blank>
			{/each}
			{#if kept()}<Btn t="cool" href="/work/tasks/new?endeavor={e.id}" label="Add a task" />{/if}
		{/if}

		{#if kept() && !passed}
			<SectionHead label="How it went" t="cool" />
			<div class="pair">
				<Btn primary={false} label="Kept it" onclick={() => mark('Kept')} disabled={busy} />
				<Btn primary={false} label="Missed it" onclick={() => mark('Missed')} disabled={busy} />
			</div>
		{/if}

		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		{#if kept()}
			<Btn primary={false} label="Edit" onclick={edit} />
			<Delete
				what="this rule"
				warn={e ? 'Its endeavor and tasks are kept.' : 'Nothing else goes with it.'}
				label="Delete this rule"
				ondelete={async () => {
					await destroy('rules', id);
					await load();
					await goto('/work/rules', { replaceState: true });
				}}
			/>
		{:else}
			<Banner t="cool" title="A sample rule" meta="Sign in to write and keep your own." />
		{/if}
	{/if}
</Screen>

<style>
	.who {
		padding: 2px 2px 0;
	}
	.who .kind {
		margin: 0 0 4px;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--on-field-2);
	}
	.who h1 {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 27px;
		line-height: 1.15;
		color: var(--on-field);
		letter-spacing: -0.01em;
		text-shadow: var(--on-field-shade);
	}
	.who p:not(.kind) {
		margin: 6px 0 0;
		font-size: 16px;
		color: var(--on-field-2);
	}
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.pair {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
	}
</style>
