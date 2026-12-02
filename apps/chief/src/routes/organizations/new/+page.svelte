<script>
	/**
	 * F1 Directory — D8 Add organization.
	 *
	 * UX Level 1 (Robert, "UX Levels", 2 Dec): "Name an organization. The
	 * Chief organization already exists, so something can be held later.
	 * Type, members, assets, and endeavors are not required." So a name is
	 * the whole form, as it is for a person.
	 *
	 * It goes in the sphere being looked through, or the one it was added
	 * from, so it is not out of view the moment it is made; otherwise in
	 * none. Its spheres (Level 2), its type and purpose (Level 3) are set
	 * on its own page. Saving returns to People with it ringed.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field } from '$lib/kit';
	import { shell } from '$lib/state.svelte.js';
	import { sphereOf } from '$lib/spheres.svelte.js';
	import { createOrganization } from '$lib/pb.js';
	import { session } from '$lib/session.svelte.js';

	const asked = page.url.searchParams.get('sphere') ?? '';
	const start = asked || (shell.sphere !== 'all' ? shell.sphere : '');
	const back = asked ? `/sphere/${asked}` : '/people';

	let name = $state('');
	let busy = $state(false);
	let fault = $state('');

	const ready = $derived(name.trim() !== '');

	async function create() {
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createOrganization({
				name: name.trim(),
				code: '',
				charter: '',
				spheres: start ? [start] : []
			});
			await goto(asked ? `/sphere/${asked}?added=${made.id}` : `/people?added=${made.id}`, {
				replaceState: true
			});
		} catch (/** @type {any} */ err) {
			fault = err?.response?.data?.name
				? 'You already have an organization with that name.'
				: err?.response?.data?.code
					? 'This server still asks for a type. Restart PocketBase after the pull so the latest change applies.'
					: err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Add organization · Chief</title></svelte:head>

<Screen {back}>
	{#if session.signedIn}
		<form
			class="form"
			onsubmit={(e) => {
				e.preventDefault();
				create();
			}}
		>
			<Field
				label="Name"
				placeholder="My Household, Thompson Naef, the ward…"
				bind:value={name}
				required
			/>
			<p class="hint">
				{start
					? `It goes in ${sphereOf(start).label}, the sphere you are ${asked ? 'adding from' : 'looking through'}.`
					: 'It goes in no sphere yet.'}
				Its type, what it is for and its spheres are set on its own page, whenever you want.
			</p>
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
	.hint {
		margin: 0 2px;
		font-size: 14.5px;
		line-height: 1.45;
		color: var(--label-ink, var(--ink-3));
	}
</style>
