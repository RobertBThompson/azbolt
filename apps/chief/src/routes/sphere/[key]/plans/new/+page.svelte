<script>
	/**
	 * Start a business plan: two points.
	 *
	 * UX Level 2 (Robert, "UX Levels", 2 Dec): "A business plan in two
	 * points: a title and a short purpose, or a couple of notes. That is
	 * the whole of it at this level." The sections are written later, on
	 * the plan. Saving returns to the sphere with the plan ringed.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note, PageHead } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { createPlan } from '$lib/pb.js';
	import { kept, sphereOf } from '$lib/spheres.svelte.js';

	const key = page.params.key ?? '';
	const s = $derived(sphereOf(key));

	let title = $state('');
	let purpose = $state('');
	let busy = $state(false);
	let fault = $state('');

	async function save() {
		if (!title.trim() || busy) return;
		busy = true;
		fault = '';
		try {
			const made = await createPlan({ sphere: key, title, purpose });
			await goto(`/sphere/${key}?added=${made.id}`, { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>Start a plan · Chief</title></svelte:head>

<Screen back="/sphere/{key}">
	<PageHead eyebrow="Business plan · {s.label}" title="Where is {s.label} going?" />
	{#if kept()}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<Field
				label="Title"
				placeholder="{s.label} plan, Yard plan, My calling…"
				bind:value={title}
				required
			/>
			<Field
				label="Its purpose"
				placeholder="One or two lines, or a couple of notes"
				bind:value={purpose}
				lines={3}
			/>
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={busy ? 'Saving…' : 'Start the plan'}
				disabled={!title.trim() || busy}
			/>
		</form>
		<Note>
			That is the whole plan for now. Summary, who runs it, near-term goals and the rest are written
			on the plan, when you want them.
		</Note>
	{:else}
		<Banner
			t="warm"
			title="Sign in to start a plan"
			meta="Plans are kept under your own account."
		/>
	{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
