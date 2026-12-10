<script>
	/**
	 * Delete a sphere (decision 24).
	 * Says what uses it first. Unused, one tap confirms. Used, the counts
	 * are shown and confirming takes it off those people and organizations
	 * (they stay, in their other spheres or in none) and removes its
	 * overlaps, then the sphere. The usual seven can go like any other.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note, Row } from '$lib/kit';
	import { page } from '$app/stores';
		import { goto } from '$app/navigation';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status } from '$lib/state.svelte.js';
	import { removeSphere, usageOfSphere } from '$lib/live.js';

	const key = $derived($page.url.searchParams.get('key') ?? '');
	const name = $derived(key ? sphereOf(key).name : '');
	/** @type {'checking'|'ready'|'missing'|'anon'|'done'|'pick'} */
	let phase = $state('checking');
	/** @typedef {{ people: number, organizations: number, overlaps: number }} Usage */
	let usage = $state(/** @type {Usage|null} */ (null));
	let busy = $state(false);
	let done = $state(/** @type {Usage|null} */ (null));

	// Re-run when the query changes (the picker links stay on this page).
	$effect(() => {
		const k = key;
		const src = status.source;
		let cancelled = false;
		if (src !== 'live') {
			phase = 'anon';
			return;
		}
		if (!k) {
			phase = 'pick';
			usage = null;
			return;
		}
		phase = 'checking';
		usage = null;
		usageOfSphere(k).then((u) => {
			if (cancelled) return;
			usage = u;
			phase = u ? 'ready' : 'missing';
		});
		return () => {
			cancelled = true;
		};
	});

	const used = $derived(usage ? usage.people + usage.organizations : 0);
	/** @param {number} n @param {string} one @param {string} many */
	const n = (n, one, many) => `${n} ${n === 1 ? one : many}`;

	async function remove() {
		if (busy) return;
		busy = true;
		done = await removeSphere(key);
		busy = false;
		if (done) phase = 'done';
	}
</script>

<svelte:head><title>Delete a sphere · Chief</title></svelte:head>

<Screen back="/sphere/switch" nav={false}>
	{#if phase === 'anon'}
		<Note>Sign in first: spheres are deleted from a signed-in account.</Note>
		<Btn t="cool" href="/signin?next=/sphere/delete" label="Sign in" />
	{:else if phase === 'pick'}
		<Banner title="Delete a sphere" meta="This is separate from switching. Pick one to see what still uses it, then confirm." />
		{#each shell.spheres as k (k)}
			<Row href="/sphere/delete?key={encodeURIComponent(k)}" title={sphereOf(k).name} meta="Shows what uses it first" trailing="›" />
		{:else}
			<Note>You have no spheres to delete.</Note>
		{/each}
	{:else if phase === 'checking'}
		<Note>Checking what uses {name}…</Note>
	{:else if phase === 'missing'}
		<Note>That sphere is not one of yours, or it has already gone.</Note>
		<Row href="/sphere/switch" title="Back to your spheres" trailing="›" />
	{:else if phase === 'done' && done}
		<Banner title="{name} deleted" meta="Taken off {n(done.people, 'person', 'people')} and {n(done.organizations, 'organization', 'organizations')}; {n(done.overlaps, 'overlap', 'overlaps')} removed." />
		<Btn label="Back to your spheres" onclick={() => goto('/sphere/switch')} />
	{:else if usage}
		<Banner title="Delete {name}?" meta={used ? 'It is in use.' : 'Nothing is in it.'} />
		{#if used || usage.overlaps}
			<Alert
				title="{n(usage.people, 'person', 'people')} and {n(usage.organizations, 'organization', 'organizations')} are in {name}"
				meta="They stay, in their other spheres or in none. {n(usage.overlaps, 'overlap', 'overlaps')} with other spheres will go too."
			/>
		{/if}
		<p class="keep">Its sub-spheres become spheres of their own, and its Perfection Plans stay, under All spheres.</p>
		<Btn label={busy ? 'Deleting…' : used ? `Take it off them and delete ${name}` : `Delete ${name}`} onclick={remove} disabled={busy} />
		<Btn primary={false} label="Keep it" onclick={() => goto('/sphere/switch')} disabled={busy} />
	{/if}
	{#if status.error}<Alert title="Not deleted" meta={status.error} />{/if}
</Screen>

<style>
	.keep {
		margin: 0 4px;
		font-size: 13.5px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
</style>
