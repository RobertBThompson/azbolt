<script>
	/**
	 * Change a sphere's name, what it is for, and what it sits inside.
	 * It can be moved inside any sphere but itself and its own branches,
	 * which would make a loop. Saving returns to the sphere, replacing
	 * this form in the history, so back goes up from there rather than
	 * into the form again.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { change, kept, placeable, placesFor, spheres } from '$lib/spheres.svelte.js';

	const key = page.params.key ?? '';
	const row = spheres.list.find((s) => s.id === key);
	let name = $state(row?.name ?? '');
	let blurb = $state(row?.blurb ?? '');
	let parent = $state(row?.parent ?? '');
	/* Anywhere but itself and its own branches, drawn as the tree. */
	const allowed = $derived(new Set(placesFor(key)));
	const places = $derived(
		placeable()
			.filter(([k]) => allowed.has(k))
			.map(([k, s]) => ({ value: k, label: `${'— '.repeat(s.depth)}${s.label}` }))
	);
	let busy = $state(false);
	let fault = $state('');
	const ready = $derived(kept() && !!row && name.trim() !== '');

	/** @param {SubmitEvent} e */
	async function save(e) {
		e.preventDefault();
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			await change(key, { name, blurb, parent });
			await goto(`/sphere/${key}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Change sphere · Chief</title></svelte:head>

<Screen back="/sphere/{key}">
	{#if !row}
		<Alert title="Not one of your spheres" meta="Sign in, or choose a sphere from your list." />
		<Btn label="Your spheres" href="/sphere" />
	{:else}
		<form onsubmit={save}>
			<Field label="Sphere name" bind:value={name} required />
			<Field label="What it is for" placeholder="One line" bind:value={blurb} />
			<Select
				label="Inside another sphere?"
				options={places}
				bind:value={parent}
				placeholder="No: at the top"
			/>
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn type="submit" label={busy ? 'Saving…' : 'Save'} disabled={!ready || busy} />
		</form>
	{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
