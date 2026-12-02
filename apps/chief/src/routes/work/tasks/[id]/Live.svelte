<script>
	/**
	 * One of the account's own tasks.
	 *
	 * Read first, with the one thing most often done to a task — marking
	 * it done — a single tap away. Everything else is behind Edit.
	 *
	 * A task that adds to its asset (step 5) says what it adds; once it is
	 * done, where its rise stands: waiting for your OK on the asset, added,
	 * or not added.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Chips, PageHead, Row, Seg, SphereTags, Delete } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { destroy, generalEndeavorFor, updateTask } from '$lib/pb.js';
	import { doerOf, isLate, taskLine, taskSpheresOf } from '$lib/work.js';
	import { work, load, taskOf, endeavorOf, orgOf } from '$lib/work.svelte.js';
	import TaskFields from '$lib/work/TaskFields.svelte';
	import { today } from '$lib/today.js';
	import { ASSETS, FOCUS_QUESTION, money } from '$lib/assets.js';
	import { adds, addsLine, riseState } from '$lib/rises.js';
	import { reopenFields, settleRise } from '$lib/rising.js';

	/** @type {{ id: string }} */
	let { id } = $props();

	/* Guarded in +page.js. Kept as it was on arrival so the screen does
	   not empty in the moment between removing it and leaving. */
	// svelte-ignore state_referenced_locally
	const first = /** @type {import('$lib/work.js').Task} */ (taskOf(id));
	const task = $derived(taskOf(id) ?? first);
	const e = $derived(endeavorOf(task.endeavor));
	const org = $derived(e ? orgOf(e.organization) : null);
	/** Who is doing it, when it is not you (stakes and sight, step 2). */
	const doer = $derived(doerOf(task, work.orgs));

	let editing = $state(false);
	let fields = $state({
		name: '',
		state: 'Now',
		endeavor: '',
		due: '',
		waiting: '',
		notes: '',
		asset: '',
		effort: '',
		gain: 0,
		doneBy: '',
		gainCount: 0
	});
	let busy = $state(false);
	let fault = $state('');

	/* Where it stands is the buttons below, the same three as on an
	   asset's page, so it is said here only once it is Done. */
	const tags = $derived(
		[
			task.state === 'Done' ? 'Done' : '',
			isLate(task) ? 'Late' : '',
			task.waiting && task.state !== 'Done' ? `Waiting on ${task.waiting}` : ''
		].filter(Boolean)
	);

	function edit() {
		const { id: _id, doneOn: _done, ...rest } = task;
		fields = { ...rest, doneBy: rest.doneBy ?? '', gainCount: rest.gainCount ?? 0 };
		fault = '';
		editing = true;
	}

	/** @param {() => Promise<unknown>} change @param {string} [then] */
	async function run(change, then) {
		if (busy) return;
		busy = true;
		fault = '';
		try {
			await change();
			await load();
			editing = false;
			if (then) await goto(then, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
		}
		busy = false;
	}

	/* Left with no endeavor, it goes under its owner's General one.
	   Marked done here as well as with the button, its rise follows. */
	const save = () =>
		run(async () => {
			const finished = fields.state === 'Done' && task.state !== 'Done';
			const reopened = fields.state !== 'Done' && task.state === 'Done';
			const saved = await updateTask(id, {
				...fields,
				...(reopened ? reopenFields(task) : {}),
				endeavor: fields.endeavor || (await generalEndeavorFor(org?.id ?? '')).id,
				// Done is dated the day it was marked, and undated if reopened.
				doneOn: fields.state === 'Done' ? task.doneOn || today() : ''
			});
			if (finished) await settleRise(saved);
		});
	const done = () =>
		run(async () => settleRise(await updateTask(id, { state: 'Done', doneOn: today() })));
	const reopen = () =>
		run(() => updateTask(id, { state: 'Now', doneOn: '', ...reopenFields(task) }));

	/* What it adds to its asset, and where that stands once it is done. */
	const asset = $derived(task.asset ? ASSETS[task.asset] : null);
	const rising = $derived(
		asset && task.state === 'Done' ? riseState(task.rise ?? '', asset.name) : ''
	);

	const STANDING = ['Now', 'Soon', 'Later'];
	let standing = $state(0);
	$effect(() => {
		standing = Math.max(0, STANDING.indexOf(task.state));
	});
	/** @param {number} i */
	const stand = (i) => run(() => updateTask(id, { state: STANDING[i] }));
</script>

<svelte:head><title>{task.name} · Chief</title></svelte:head>

<Screen back="/work" nav={false}>
	{#if editing}
		<form
			onsubmit={(ev) => {
				ev.preventDefault();
				save();
			}}
		>
			<TaskFields bind:value={fields} general={org && !org.self ? `for ${org.name}` : 'yours'} />
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Saving…' : 'Save changes'}
				disabled={busy || !fields.name.trim()}
			/>
			<Btn primary={false} label="Cancel" onclick={() => (editing = false)} />
		</form>
	{:else}
		<PageHead eyebrow="Task" title={task.name} meta={taskLine(task, [])} />
		{#if tags.length}<Chips t="cool" items={tags} active={-1} />{/if}
		{#if org || doer}<SphereTags keys={taskSpheresOf(task, work.endeavors, work.orgs)} />{/if}
		{#if task.state !== 'Done'}
			<Seg
				t="cool"
				label={FOCUS_QUESTION}
				items={STANDING}
				bind:active={standing}
				onpick={stand}
				disabled={busy}
			/>
		{/if}

		{#if e}
			<Row t="cool" href="/work/endeavors/{e.id}" title="Endeavor" meta={e.name} trailing="›" />
		{:else}
			<Row t="cool" title="Endeavor" meta="Not part of one, so it is in no sphere yet" />
		{/if}
		{#if org}
			<Row
				t="cool"
				href={org.person ? `/people/${org.person}` : `/organizations/${org.id}`}
				title="Whose it is"
				meta={org.self ? 'Yours' : `${org.name}: the credit goes to them`}
				trailing="›"
			/>
		{/if}
		<Row
			t="cool"
			href={doer ? (doer.person ? `/people/${doer.person}` : `/organizations/${doer.id}`) : null}
			title="Done by"
			meta={doer ? doer.name : 'You'}
			trailing={doer ? '›' : ''}
		/>
		{#if task.asset && ASSETS[task.asset]}
			<Row
				t="warm"
				href="/records/assets/{task.asset}"
				title="Works on"
				meta={[
					ASSETS[task.asset].name,
					task.effort ? `${task.effort.toLowerCase()} effort` : 'effort not given',
					adds(task, ASSETS[task.asset])
						? `adds ${addsLine(task, ASSETS[task.asset]).slice(1)}`
						: task.gain
							? `should add ${money(task.gain)}`
							: 'gain not given'
				].join(' · ')}
				trailing="›"
			/>
		{/if}
		{#if rising}
			<Row
				t="warm"
				href="/records/assets/{task.asset}"
				title="Its rise"
				meta={rising}
				trailing={task.rise === 'Waiting' ? '⚠' : '›'}
			/>
		{/if}
		{#if task.notes}<p class="notes">{task.notes}</p>{/if}

		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		{#if task.state === 'Done'}
			<Btn
				t="cool"
				label={busy ? 'Saving…' : 'Not done after all'}
				onclick={reopen}
				disabled={busy}
			/>
		{:else}
			<Btn t="cool" label={busy ? 'Saving…' : 'Mark done'} onclick={done} disabled={busy} />
		{/if}
		<Btn primary={false} label="Edit" onclick={edit} />
		<Delete
			what="this task"
			warn="A finished task is better marked done, which keeps it."
			ondelete={async () => {
				await destroy('tasks', id);
				await load();
				await goto('/work', { replaceState: true });
			}}
		/>
	{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.notes {
		margin: 0;
		padding: 14px 16px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
		font-size: 15.5px;
		line-height: 1.5;
		color: var(--ink);
		white-space: pre-wrap;
	}
</style>
