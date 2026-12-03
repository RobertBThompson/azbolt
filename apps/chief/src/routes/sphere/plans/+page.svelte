<script>
	/**
	 * Business plans: "my mind mapping out the sphere and its future".
	 * The plans in the sphere in focus (every plan under All spheres),
	 * and a way to start one in two points.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Blank, Btn, Field, Row, SourceNote } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { displaySphereName } from '$lib/foundations.js';
	import { plansIn } from '$lib/plans.js';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { addPlan } from '$lib/live.js';

	const rows = $derived(plansIn(work.plans, shell.sphere));
	const where = $derived(shell.sphere === 'all' ? '' : displaySphereName(sphereOf(shell.sphere).name));
	let title = $state('');
	let purpose = $state('');
	let busy = $state(false);

	async function start() {
		if (!title.trim() || busy) return;
		busy = true;
		status.error = '';
		const id = await addPlan({ title, purpose, sphere: shell.sphere });
		busy = false;
		if (id) goto(`/sphere/plans/${id}`);
	}
</script>

<svelte:head><title>Business plans · Chief</title></svelte:head>

<Screen back="/sphere" backLabel="Back to Sphere" nav={false}>
	<header class="head">
		<h1>Business plans</h1>
		<p class="lede">{where ? `In ${where}.` : 'Every sphere.'} Your mind mapping out a sphere and its future.</p>
	</header>
	{#each rows as p (p.id)}
		<Row
			t="warm"
			href="/sphere/plans/{p.id}"
			title={p.title}
			meta={[p.sphere ? displaySphereName(sphereOf(p.sphere).name) : '', p.purpose].filter(Boolean).join(' · ') || 'Two points so far'}
			trailing="›"
		/>
	{:else}
		<Blank>No plans {where ? `in ${where}` : ''} yet. Two points is enough to start.</Blank>
	{/each}
	<form
		class="plan"
		onsubmit={(e) => {
			e.preventDefault();
			start();
		}}
	>
		<Field label="Plan title" placeholder="What this sphere is becoming" bind:value={title} />
		<Field label="Purpose" placeholder="One or two sentences" bind:value={purpose} />
		<Btn t="warm" type="submit" label={busy ? 'Saving…' : 'Start a plan'} disabled={!title.trim() || busy} />
	</form>
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	<SourceNote source={status.source} />
</Screen>

<style>
	.head h1 {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 800;
		font-size: 30px;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.lede {
		margin: 4px 0 0;
		font-size: 14px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.plan {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
</style>
