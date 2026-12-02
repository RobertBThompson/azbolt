<script>
	/**
	 * B3 Work — W3 New endeavor.
	 * A name, whose it is, and when. Whose it is matters from the start:
	 * an endeavor belongs to an organization, and that is how it and every
	 * task under it come to be in a sphere ("An asset or endeavor should
	 * only go to an organization"); it starts as yours. What will be true
	 * when it succeeds, dates and milestones are UX Level 3, written on
	 * its own page (Robert, "UX Levels", 2 Dec). An endeavor that exists
	 * and is vague beats one never created because it asked nine
	 * questions.
	 *
	 * Saving returns to the endeavors, on the stage it was put in, with it
	 * in view; its first task is added from its own page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Field, Select, Btn, Blank, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createEndeavor } from '$lib/pb.js';
	import { ENDEAVOR_STAGES } from '$lib/work.js';
	import { work, kept, load, orgOf } from '$lib/work.svelte.js';

	const orgs = [...work.orgs]
		.sort((a, b) => Number(b.self) - Number(a.self))
		.map((o) => ({ value: o.id, label: o.self ? `${o.name} · you` : o.name }));

	let name = $state('');
	let organization = $state(work.orgs.find((o) => o.self)?.id ?? '');
	let stage = $state(
		ENDEAVOR_STAGES.find((s) => s.toLowerCase() === page.url.searchParams.get('stage')) ?? 'Now'
	);
	let busy = $state(false);
	let fault = $state('');

	const ready = $derived(name.trim() !== '' && organization !== '');
	const chosen = $derived(orgOf(organization));

	/** @param {SubmitEvent} e */
	async function create(e) {
		e.preventDefault();
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createEndeavor({ name, outcome: '', organization, stage });
			await load();
			await goto(
				`/work/endeavors?${stage === 'Now' ? '' : `stage=${stage.toLowerCase()}&`}added=${made.id}`,
				{ replaceState: true }
			);
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>New endeavor · Chief</title></svelte:head>

<Screen back="/work/endeavors">
	{#if kept()}
		<form onsubmit={create}>
			<Field label="Name" placeholder="Short working title" bind:value={name} required />
			<Select
				label="Whose it is"
				options={orgs}
				bind:value={organization}
				placeholder="Organization"
			/>
			<Select
				label="When"
				options={ENDEAVOR_STAGES.filter((s) => s !== 'Done')}
				bind:value={stage}
			/>
			{#if chosen && chosen.spheres.length === 0}
				<Blank>
					{chosen.name} is in no sphere yet, so this and its tasks will show under All spheres only.
				</Blank>
			{/if}
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Saving…' : 'Create endeavor'}
				disabled={!ready || busy}
			/>
		</form>
	{:else}
		<Banner
			t="cool"
			title="Sign in to add an endeavor"
			meta="The ones on show are samples. Yours are kept under your own account."
		/>
		<Btn t="cool" href="/signin" label="Sign in" />
	{/if}
	<Note>
		Name it as the outcome you want: “the site is live”, not “website”. What it will take, and its
		tasks, are added on its own page once it exists.
	</Note>
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
