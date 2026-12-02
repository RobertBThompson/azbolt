<script>
	/**
	 * F2 Capture — Task It: a sphered jot, turned into action.
	 *
	 * UX Level 2 (Robert, "UX Levels", 2 Dec): "A title (the throw's words,
	 * once, editable) and a stage: Now, Soon, or Later." Due dates, assets,
	 * effort and the rest are Level 3, on the task itself once it exists.
	 *
	 * Owner and doer (stakes and sight, step 2): the task is the work of
	 * whoever the jot was filed for, and goes under that organization's
	 * General endeavor, made then if need be. It is done by you unless
	 * someone else is named. So "Ask Anna about Sunday dinner" is Anna's,
	 * done by you, and shows in her spheres. Both can be changed here; the
	 * endeavor can be changed on the task.
	 *
	 * Making the task clears the jot from the queue, pointing at the task,
	 * and goes back Home with the task ringed at the head of Task it. Or
	 * the jot can be set aside as needing no task, refiled, or deleted.
	 *
	 * A jot not yet sphered opens Sphere it instead.
	 */
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import Screen from '$lib/shell/Screen.svelte';
	import {
		Alert,
		Banner,
		Blank,
		Btn,
		Delete,
		Field,
		Note,
		SectionHead,
		Seg,
		Select
	} from '$lib/kit';
	import { clear, drop, jotOf, kept } from '$lib/jots.svelte.js';
	import { sphereOf } from '$lib/spheres.svelte.js';
	import { createTask, generalEndeavorFor } from '$lib/pb.js';
	import { generalOf } from '$lib/work.js';
	import { work, kept as tasksKept, load as loadWork } from '$lib/work.svelte.js';

	let { data } = $props();

	const id = $page.params.id ?? '';
	const found = /** @type {NonNullable<ReturnType<typeof jotOf>>} */ (jotOf(id));
	const jot = { ...found };
	onMount(() => {
		if (!found.sphered) goto(`/jot/${id}/sphere`, { replaceState: true });
	});
	const org = $derived(data.orgs.data.find((o) => o.id === jot.organization) ?? null);
	const whose = $derived(org ? (org.self ? 'You' : org.name) : '');

	const WHEN = ['Now', 'Soon', 'Later'];
	let title = $state(jot.text);
	let when = $state(0);
	/* Whose work it is: everyone, you first. */
	const owners = $derived(
		[...work.orgs]
			.sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name))
			.map((o) => ({ value: o.id, label: o.self ? 'You' : o.name }))
	);
	/* Who does it: you, the empty choice, or anyone else. */
	const doers = $derived(
		work.orgs
			.filter((o) => !o.self)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map((o) => ({ value: o.id, label: o.name }))
	);
	// svelte-ignore state_referenced_locally
	let owner = $state(
		work.orgs.some((o) => o.id === jot.organization)
			? jot.organization
			: (work.orgs.find((o) => o.self)?.id ?? '')
	);
	let doneBy = $state('');
	const ownerOrg = $derived(work.orgs.find((o) => o.id === owner) ?? null);
	const under = $derived(generalOf(owner, work.endeavors));

	let busy = $state(false);
	let fault = $state('');

	/** @param {SubmitEvent} e */
	async function taskIt(e) {
		e.preventDefault();
		if (!title.trim() || busy) return;
		busy = true;
		fault = '';
		try {
			const endeavor = under?.id ?? (await generalEndeavorFor(owner)).id;
			const made = await createTask({ name: title, state: WHEN[when], endeavor, doneBy }, id);
			// The jot leaves the queue, pointing at its task. If this fails
			// the task is still made; the jot simply stays in the queue.
			await clear(id, made.id).catch(() => {});
			await loadWork();
			await goto(`/?tasked=${made.id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}

	async function setAside() {
		busy = true;
		fault = '';
		try {
			await clear(id);
			await goto('/', { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Task it · Chief</title></svelte:head>

<Screen back="/">
	<blockquote class="jot edged">
		<p>{jot.text}</p>
		<span class="said"
			>Your words, kept exactly · thrown {jot.thrown}{whose ? ` · for ${whose}` : ''}{jot.sphere
				? ` · ${sphereOf(jot.sphere).label}`
				: ''}</span
		>
	</blockquote>

	<SectionHead label="Turn into action" t="warm" />
	{#if tasksKept()}
		<form onsubmit={taskIt}>
			<Field label="Task" placeholder="What needs to happen" bind:value={title} required />
			<Seg t="warm" label="When" items={WHEN} bind:active={when} />
			<Select label="Whose it is" options={owners} bind:value={owner} placeholder="Choose" />
			<Select label="Done by" options={doers} bind:value={doneBy} placeholder="You" />
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={busy ? 'Saving…' : 'Make it a task'}
				disabled={!title.trim() || busy}
			/>
		</form>
		<Note>
			It goes under {ownerOrg?.self ? 'your' : `${ownerOrg?.name ?? 'their'}’s`} General endeavor{under
				? ''
				: ', made with it'}. Due date, asset and another endeavor are set on the task itself.
		</Note>
	{:else}
		<Banner
			t="warm"
			title="Sign in to make it a task"
			meta="Tasks are kept under your own account."
		/>
		<Btn t="warm" href="/signin" label="Sign in" />
	{/if}

	<SectionHead label="Or" />
	<Btn primary={false} label="Change who or which sphere" href="/jot/{id}/sphere" />
	<Btn
		primary={false}
		label={busy ? 'Saving…' : 'No task needed: keep it on record'}
		onclick={setAside}
		disabled={busy}
	/>
	{#if fault && !tasksKept()}<Blank>{fault}</Blank>{/if}

	<Delete
		what="this jot"
		warn="Your words go with it."
		label="Delete this jot"
		ondelete={async () => {
			await drop(id);
			await goto('/', { replaceState: true });
		}}
	/>

	<Note>
		{#if kept()}
			Either way it leaves the queue and stays under {org?.self
				? 'your own organization'
				: whose || 'nobody'}, on
			{org?.person ? 'their' : 'its'} page.
		{:else}
			You are not signed in, so this is not kept: the jot is here for this visit only.
		{/if}
	</Note>
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.jot {
		margin: 0;
		background: var(--glass);
		border-radius: var(--r-md);
		padding: 14px 16px 14px 20px;
		border: 1px solid var(--glass-line);
		box-shadow: var(--glass-shadow);
		--edge-ink: var(--tone-clay);
	}
	.jot p {
		margin: 0 0 5px;
		font-family: var(--font-display);
		font-size: 19px;
		line-height: 1.35;
		color: var(--ink);
		font-weight: 600;
	}
	.said {
		font-family: var(--font-label);
		font-size: 13px;
		letter-spacing: 0.05em;
		color: var(--ink-3);
		font-weight: 600;
	}
</style>
