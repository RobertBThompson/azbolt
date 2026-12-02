<script>
	/**
	 * Add a sphere: a name.
	 *
	 * UX Level 1 (Robert, "UX Levels", 2 Dec): "Throw up a Sphere: give it
	 * a name … No organizations, plans, endeavors, or assets are
	 * required." What it is for is written on its own page, when the Chief
	 * wants to. Its Build endeavor is made quietly with it; it never has
	 * to be opened. Saving returns to the Sphere tab with it ringed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { addSphere, kept } from '$lib/spheres.svelte.js';

	let name = $state('');
	let busy = $state(false);
	let fault = $state('');
	const ready = $derived(kept() && name.trim() !== '');

	/** @param {SubmitEvent} e */
	async function create(e) {
		e.preventDefault();
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			const id = await addSphere(name);
			await goto(`/sphere?added=${id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Add a sphere · Chief</title></svelte:head>

<Screen back="/sphere">
	<form onsubmit={create}>
		<Field label="Sphere name" placeholder="Grandchildren" bind:value={name} required />
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		<Btn type="submit" label={busy ? 'Saving…' : 'Save sphere'} disabled={!ready || busy} />
	</form>
	<Note>
		{#if kept()}
			A name is enough. What it is for can be written on its own page. Attach organizations and
			people to it there, or from their own pages.
		{:else}
			Sign in to add your own spheres. These are stand-ins and nothing typed here is kept.
		{/if}
	</Note>
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
