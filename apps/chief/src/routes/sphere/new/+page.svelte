<script>
	/**
	 * Add a sphere: a name, and if wanted, the sphere it sits inside.
	 *
	 * UX Level 1 (Robert, "UX Levels", 2 Dec): "Throw up a Sphere: give it
	 * a name … No organizations, plans, endeavors, or assets are
	 * required." What it is for is written on its own page.
	 *
	 * "Sub Spheres just become Spheres and you can branch these" (2 Dec):
	 * a sphere can sit inside another, as Kid2 sits inside Family. Added
	 * from a sphere's own page ("Add a branch"), it starts inside that one.
	 * No "Build <Sphere>" endeavor is made with it any more.
	 *
	 * Saving returns where it was added from, with it ringed: the Sphere
	 * tab, or the sphere it was branched from.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, Field, Note, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { addSphere, kept, placeable } from '$lib/spheres.svelte.js';

	const asked = page.url.searchParams.get('parent') ?? '';
	const places = $derived(
		placeable()
			.filter(([k]) => k !== 'all')
			.map(([k, s]) => ({ value: k, label: `${'— '.repeat(s.depth)}${s.label}` }))
	);
	// svelte-ignore state_referenced_locally
	let parent = $state(places.some((p) => p.value === asked) ? asked : '');
	const back = asked ? `/sphere/${asked}` : '/sphere';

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
			const id = await addSphere(name, '', parent);
			await goto(
				parent && parent === asked ? `/sphere/${parent}?added=${id}` : `/sphere?added=${id}`,
				{
					replaceState: true
				}
			);
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Add a sphere · Chief</title></svelte:head>

<Screen {back}>
	<form onsubmit={create}>
		<Field
			label="Sphere name"
			placeholder="Grandchildren, Kid2, Yard…"
			bind:value={name}
			required
		/>
		{#if kept() && places.length}
			<Select
				label="Inside another sphere?"
				options={places}
				bind:value={parent}
				placeholder="No: at the top"
			/>
		{/if}
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		<Btn type="submit" label={busy ? 'Saving…' : 'Save sphere'} disabled={!ready || busy} />
	</form>
	<Note>
		{#if kept()}
			A name is enough. A sphere inside another is a branch: looking through the outer one takes it
			in. What it is for, and who is in it, are set on its own page.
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
