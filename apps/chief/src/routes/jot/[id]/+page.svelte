<script>
	/**
	 * F2 Capture — Task It: a sphered jot, turned into action.
	 *
	 * UX Level 2 (Robert, "UX Levels", 2 Dec): "A title (the throw's words,
	 * once, editable) and a stage: Now, Soon, or Later. That is the whole
	 * form. The organization and Sphere already chosen come along as chips
	 * that can be removed." Due dates, assets, effort and the rest are
	 * Level 3, on the task itself once it exists.
	 *
	 * The organization chip ties the task to whoever the jot was filed for
	 * (`tasks.organization`): "I tie tasks and assets to the Person Org."
	 * The sphere chip puts it under that sphere's Build endeavor, made then
	 * if the sphere has none, so the task shows in that sphere.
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
	import { Alert, Banner, Blank, Btn, Delete, Field, Note, SectionHead, Seg, Ties } from '$lib/kit';
	import { clear, drop, jotOf, kept } from '$lib/jots.svelte.js';
	import { sphereOf, spheres } from '$lib/spheres.svelte.js';
	import { createBuildEndeavor, createTask } from '$lib/pb.js';
	import { buildOf } from '$lib/work.js';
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
	const build = $derived(jot.sphere ? buildOf(jot.sphere, work.endeavors) : null);

	const WHEN = ['Now', 'Soon', 'Later'];
	let title = $state(jot.text);
	let when = $state(0);
	let tieOrg = $state(true);
	let tieSphere = $state(true);
	const ties = $derived(
		[
			org ? { key: 'org', label: whose, on: tieOrg } : null,
			jot.sphere
				? {
						key: 'sphere',
						label: build?.name ?? `Build ${sphereOf(jot.sphere).label}`,
						on: tieSphere
					}
				: null
		].filter((x) => x !== null)
	);
	/** @param {string} key */
	const toggle = (key) => (key === 'org' ? (tieOrg = !tieOrg) : (tieSphere = !tieSphere));

	let busy = $state(false);
	let fault = $state('');

	/** The Build endeavor of the jot's sphere, made now if it has none. */
	async function endeavorFor() {
		if (!jot.sphere || !tieSphere) return '';
		if (build) return build.id;
		const row = spheres.list.find((s) => s.id === jot.sphere);
		return row ? ((await createBuildEndeavor(row))?.id ?? '') : '';
	}

	/** @param {SubmitEvent} e */
	async function taskIt(e) {
		e.preventDefault();
		if (!title.trim() || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createTask(
				{
					name: title,
					state: WHEN[when],
					endeavor: await endeavorFor(),
					organization: tieOrg ? jot.organization : ''
				},
				id
			);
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
			{#if ties.length}
				<Ties t="warm" label="Tied to" items={ties} ontoggle={toggle} />
			{/if}
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={busy ? 'Saving…' : 'Make it a task'}
				disabled={!title.trim() || busy}
			/>
		</form>
		<Note>Due date, asset and the rest are added on the task itself, when you want them.</Note>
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
