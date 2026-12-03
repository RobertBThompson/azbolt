<script>
	/**
	 * F2 Capture — Sphere It.
	 *
	 * The jot's own page for the same compact form used on Home:
	 * organization first, then the spheres tied to that organization,
	 * then people and assets as quick picks. Task It is a choice at the
	 * end, not a step.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { Alert, Btn, ConfirmDelete } from '$lib/kit';
	import { status, work } from '$lib/state.svelte.js';
	import { removeJot } from '$lib/live.js';
	import { taskItHref } from '$lib/jot-picks.js';
	import SphereIt from '$lib/SphereIt.svelte';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const id = $page.params.id ?? '';
	const jot = $derived(work.jots[id] ?? data.jot);

	let deleting = $state(false);
	let failed = $state(false);

	async function remove() {
		if (deleting) return;
		deleting = true;
		const ok = await removeJot(id);
		deleting = false;
		failed = !ok;
		if (ok) goto('/');
	}

	/** @param {'home'|'task'} next */
	function done(next) {
		const j = work.jots[id] ?? jot;
		goto(next === 'task' ? taskItHref(j, id) : '/');
	}
</script>

<svelte:head><title>Sphere it · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	<!-- On a card, as on Home: its labels and links are drawn for a light
	     ground and were too faint straight on the field. -->
	<div class="sheet"><SphereIt {id} {jot} ondone={done} /></div>

	<ConfirmDelete
		label="Delete jot"
		title="Delete this jot?"
		meta="Your original words will be gone."
		busy={deleting}
		onconfirm={remove}
	/>
	{#if failed}<Alert title="Could not save" meta={status.error || 'Try again.'} />{/if}
	{#if status.source === 'live'}
		<Btn primary={false} href="/jot/rules/new?{new URLSearchParams({ jot: id, ...(jot.org ? { org: jot.org } : {}) })}" label="Make a jot placement rule from this" />
	{/if}
</Screen>

<style>
	.sheet {
		display: flex;
		flex-direction: column;
		gap: 11px;
		padding: 14px;
		border-radius: var(--r-sm);
		background: var(--card);
		box-shadow: 0 12px 26px -12px rgba(30, 20, 90, 0.45);
	}
</style>
