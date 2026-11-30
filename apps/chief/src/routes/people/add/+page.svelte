<script>
	/**
	 * F1 Directory — D2 Add a person.
	 *
	 * Who they are, and which spheres they are in: enough to find them
	 * and to place them. Phone, email and notes are added from their page
	 * (screen rule: a form asks only what makes the record usable).
	 * Saving returns to People with them in view.
	 *
	 * The spheres start with the one you are looking through, or the one
	 * you came from (`?sphere=`), since that is where they were missed.
	 *
	 * Typed in, one at a time. Picking from the phone's contacts is the
	 * faster road and is not built: when it is, it will ask for that one
	 * person, on that tap, and never read the whole address book.
	 */
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, SectionHead, SpherePick } from '$lib/kit';
	import { createPerson } from '$lib/pb.js';
	import { session } from '$lib/session.svelte.js';
	import { shell } from '$lib/state.svelte.js';
	import PersonForm from '../PersonForm.svelte';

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
	let spheres = $state(start ? [start] : []);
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
			await goto(asked ? back : `/people?added=${made.id}`, { replaceState: true });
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
			<PersonForm bind:value={fields} brief />
			<SectionHead label="Which spheres are they in?" t="cool" count={spheres.length} />
			<SpherePick picked={spheres} onchange={(next) => (spheres = next)} />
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
</style>
