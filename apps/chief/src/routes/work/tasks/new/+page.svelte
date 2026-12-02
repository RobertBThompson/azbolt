<script>
	/**
	 * B3 Work — W7 New task.
	 * Throwing a jot remains the fastest route; this screen is for
	 * deliberate entry, and for turning a jot into a task. Only the task
	 * is required.
	 *
	 * Saving returns to where it was added from: the Action tab, on the
	 * tab it was put in and with it in view; or the endeavor, the asset,
	 * the person or organization, or the jot it came from.
	 *
	 * A task goes up to an endeavor and no further. The endeavor's
	 * organization owns it and puts it in a sphere. Left with no endeavor,
	 * it goes under the owner's General endeavor, made then if need be
	 * (stakes and sight, step 2): the organization it was added for, the
	 * one a jot was filed for, or yours. Done by is you unless another
	 * organization is named.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { clear, jotOf } from '$lib/jots.svelte.js';
	import { createTask, generalEndeavorFor } from '$lib/pb.js';
	import { generalOf } from '$lib/work.js';
	import { work, kept, load, endeavorOf, orgOf } from '$lib/work.svelte.js';
	import TaskFields from '$lib/work/TaskFields.svelte';
	import { today } from '$lib/today.js';
	import { ASSETS } from '$lib/assets.js';

	const fromJot = $page.url.searchParams.get('jot') ?? '';
	const jot = fromJot ? jotOf(fromJot) : null;
	const forEndeavor = $page.url.searchParams.get('endeavor') ?? '';
	/* Arriving from an asset's own page, the task is for that asset. */
	const forAsset = $page.url.searchParams.get('asset') ?? '';
	/* From an organization's or a person's page, the task is theirs. */
	const forOrg = $page.url.searchParams.get('organization') ?? '';
	/* Whose General endeavor an empty choice means: theirs, the jot's, or yours. */
	const owner = orgOf(forOrg)
		? forOrg
		: orgOf(jot?.organization ?? '')
			? (jot?.organization ?? '')
			: '';
	const ownerName = owner ? (orgOf(owner)?.self ? 'yours' : `for ${orgOf(owner)?.name}`) : 'yours';
	/* From the Soon or Later tab, it starts there. */
	const askedState = $page.url.searchParams.get('state') ?? '';
	const startState =
		['Soon', 'Later'].find((s) => s.toLowerCase() === askedState.toLowerCase()) ?? 'Now';

	let fields = $state({
		name: jot?.text ?? '',
		state: startState,
		/* Under the endeavor it was added from, or the owner's General if
		   it has one already; otherwise General is made on saving. */
		endeavor: endeavorOf(forEndeavor)
			? forEndeavor
			: (generalOf(owner || (work.orgs.find((o) => o.self)?.id ?? ''), work.endeavors)?.id ?? ''),
		due: '',
		waiting: '',
		notes: '',
		asset: ASSETS[forAsset] ? forAsset : '',
		effort: '',
		gain: 0,
		doneBy: ''
	});
	let busy = $state(false);
	let fault = $state('');

	/** The page of the organization, or person, a task was added for. @param {string} id */
	function backTo(id) {
		const o = work.orgs.find((x) => x.id === id);
		return o?.person ? `/people/${o.person}` : `/organizations/${id}`;
	}

	const back = forEndeavor
		? `/work/endeavors/${forEndeavor}`
		: forAsset
			? `/records/assets/${forAsset}`
			: forOrg && owner === forOrg
				? backTo(forOrg)
				: fromJot
					? `/jot/${fromJot}`
					: '/work';

	/* A jot made a task goes back Home, to the queue it came from. */
	/** @param {string} id @param {string} state */
	const landing = (id, state) =>
		fromJot
			? '/'
			: back !== '/work'
				? back
				: `/work?${state === 'Now' ? '' : `state=${state.toLowerCase()}&`}added=${id}`;
	const ready = $derived(fields.name.trim() !== '');

	/** @param {SubmitEvent} e */
	async function create(e) {
		e.preventDefault();
		if (!ready || busy) return;
		busy = true;
		fault = '';
		try {
			const endeavor = fields.endeavor || (await generalEndeavorFor(owner)).id;
			const made = await createTask(
				{ ...fields, endeavor, doneOn: fields.state === 'Done' ? today() : '' },
				jot && jot.state === 'kept' ? jot.id : ''
			);
			if (jot && jot.state === 'kept') {
				// The jot has been dealt with and leaves the Task it queue,
				// pointing at its task. If this fails the task is still made;
				// the jot simply stays in the queue.
				await clear(jot.id, made.id).catch(() => {});
			}
			await load();
			await goto(landing(made.id, fields.state), { replaceState: true });
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
			busy = false;
		}
	}
</script>

<svelte:head><title>New task · Chief</title></svelte:head>

<Screen {back}>
	{#if kept()}
		{#if jot}
			<Banner
				t="cool"
				title="From your jot"
				meta="Tidy the wording if you like. The jot is kept as you wrote it."
			/>
		{/if}
		<form onsubmit={create}>
			<TaskFields bind:value={fields} brief general={ownerName} />
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Saving…' : 'Create task'}
				disabled={!ready || busy}
			/>
		</form>
		<Note>
			A task belongs to its endeavor's organization and shows in its spheres, and in the spheres of
			whoever is doing it.
		</Note>
	{:else}
		<Banner
			t="cool"
			title="Sign in to add a task"
			meta="The tasks on show are samples. Yours are kept under your own account."
		/>
		<Btn t="cool" href="/signin" label="Sign in" />
	{/if}
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
