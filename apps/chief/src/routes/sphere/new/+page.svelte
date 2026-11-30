<script>
	/**
	 * Add a sphere: its name, and what it is for.
	 *
	 * A sphere is defined by its purpose (the model, S1–S2), so the
	 * purpose is asked for here, though a name alone is enough to save.
	 * Saving makes its Build endeavor too, and returns to the Sphere tab
	 * with the new sphere in the list.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { addSphere, kept } from '$lib/spheres.svelte.js';

	let name = $state('');
	let blurb = $state('');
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
			await addSphere(name, blurb);
			await goto('/sphere', { replaceState: true });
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
		<Field
			label="What it is for"
			placeholder="Optional: one line, like “Each of them, and time with them”"
			bind:value={blurb}
		/>
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		<Btn type="submit" label={busy ? 'Saving…' : 'Save sphere'} disabled={!ready || busy} />
	</form>
	<Note>
		{#if kept()}
			A Build endeavor is made with it, under your own organization, so it starts with something to
			do. Place people and organizations in it from their own pages.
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
