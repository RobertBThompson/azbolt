<script>
	/**
	 * F1 Directory — D8 Add organization.
	 *
	 * A name, what kind of body it is, what it is for, and which spheres
	 * it works in. The spheres are asked here because an organization in
	 * no sphere is out of view whenever a sphere is being looked through,
	 * and so is everything that reaches a sphere through it. They start
	 * with the sphere you are looking through. Ownership and proof are
	 * attached from its own page afterwards. Saving returns to the list,
	 * with it in view.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, SectionHead, SpherePick } from '$lib/kit';
	import { shell } from '$lib/state.svelte.js';
	import { createOrganization } from '$lib/pb.js';
	import { session } from '$lib/session.svelte.js';
	import TypePick from '../TypePick.svelte';

	let name = $state('');
	let code = $state('');
	let charter = $state('');
	let spheres = $state(shell.sphere !== 'all' ? [shell.sphere] : []);
	let busy = $state(false);
	let fault = $state('');

	const ready = $derived(name.trim() !== '' && code !== '');

	async function create() {
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createOrganization({
				name: name.trim(),
				code,
				charter: charter.trim(),
				spheres
			});
			await goto(`/organizations?added=${made.id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.response?.data?.name
				? 'You already have an organization with that name.'
				: err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Add organization · Chief</title></svelte:head>

<Screen back="/organizations">
	{#if session.signedIn}
		<form
			class="form"
			onsubmit={(e) => {
				e.preventDefault();
				create();
			}}
		>
			<Field label="Name" placeholder="Organization name" bind:value={name} required />
			<TypePick bind:value={code} />
			<Field
				label="What it is for"
				placeholder="One sentence is enough"
				bind:value={charter}
				lines={3}
			/>
			<SectionHead label="Which spheres does it work in?" t="cool" count={spheres.length} />
			<SpherePick picked={spheres} onchange={(next) => (spheres = next)} />
			{#if fault}<Alert title="Not created" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Creating…' : 'Create organization'}
				disabled={!ready || busy}
			/>
		</form>
	{:else}
		<Banner
			t="cool"
			title="Sign in to add an organization"
			meta="The ones on show are samples. Yours are kept under your own account."
		/>
		<Btn t="cool" href="/signin" label="Sign in" />
	{/if}
</Screen>

<style>
	.form {
		display: contents;
	}
</style>
