<script>
	/**
	 * F1 Directory — D2 Add a person.
	 *
	 * Their name, and nothing else: "simple first, put it in the
	 * database, info next or later" (Robert, 1 Dec). Saving makes them
	 * and their own organization at once, and returns to People with them
	 * ringed; who they are to you, their spheres and how to reach them
	 * are added from their page.
	 *
	 * They are put in the sphere you are looking through, or the one you
	 * came from (`?sphere=`), so they are in view when you land, and the
	 * screen says so.
	 *
	 * Typed in, one at a time. Picking from the phone's contacts is the
	 * faster road and is not built: when it is, it will ask for that one
	 * person, on that tap, and never read the whole address book.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field } from '$lib/kit';
	import { sphereOf } from '$lib/spheres.svelte.js';
	import { createPerson } from '$lib/pb.js';
	import { session } from '$lib/session.svelte.js';
	import { shell } from '$lib/state.svelte.js';

	let fields = $state({
		first_name: '',
		last_name: '',
		role: '',
		relationship: '',
		email: '',
		phone: '',
		notes: ''
	});
	const asked = page.url.searchParams.get('sphere') ?? '';
	const start = asked || (shell.sphere !== 'all' ? shell.sphere : '');
	const spheres = start ? [start] : [];
	let busy = $state(false);
	let fault = $state('');

	const ready = $derived(fields.first_name.trim() !== '');
	const back = asked ? `/sphere/${asked}` : '/people';

	async function add() {
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createPerson({ ...trimmed(fields), spheres });
			/* Back where they were added from, with them in view. */
			await goto(asked ? back : `/people?added=${made.organization || made.id}`, {
				replaceState: true
			});
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}

	/** @param {typeof fields} f */
	const trimmed = (f) =>
		/** @type {typeof fields} */ (
			Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()]))
		);
</script>

<svelte:head><title>Add a person · Chief</title></svelte:head>

<Screen {back}>
	{#if session.signedIn}
		<form
			class="form"
			onsubmit={(e) => {
				e.preventDefault();
				add();
			}}
		>
			<Field label="First name" bind:value={fields.first_name} required autocomplete="off" />
			<Field label="Last name" bind:value={fields.last_name} autocomplete="off" />
			<p class="hint">
				{start
					? `They go in ${sphereOf(start).label}, the sphere you are ${asked ? 'adding from' : 'looking through'}.`
					: 'They go in no sphere yet.'}
				Who they are to you, their spheres and how to reach them can be added next, from their page, or
				later.
			</p>
			{#if fault}<Alert title="Not added" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Adding…' : 'Add person'}
				disabled={!ready || busy}
			/>
		</form>
		<Btn primary={false} label="Choose from contacts" soon />
	{:else}
		<Banner
			t="cool"
			title="Sign in to add a person"
			meta="The people on show are samples. Yours are kept under your own account."
		/>
		<Btn t="cool" href="/signin" label="Sign in" />
	{/if}
</Screen>

<style>
	.form {
		display: contents;
	}
	.hint {
		margin: 0 4px;
		font-size: 14px;
		color: var(--on-field-2, rgba(255, 255, 255, 0.86));
	}
</style>
