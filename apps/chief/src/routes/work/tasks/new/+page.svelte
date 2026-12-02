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
	 * organization is what puts it in a sphere, so nothing here asks for
	 * one.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { createTask } from '$lib/pb.js';
	import { clear, jotOf } from '$lib/jots.svelte.js';
	import { buildOf } from '$lib/work.js';
	import { work, kept, load, endeavorOf } from '$lib/work.svelte.js';
	import TaskFields from '$lib/work/TaskFields.svelte';
	import { today } from '$lib/today.js';
	import { ASSETS } from '$lib/assets.js';

	const fromJot = $page.url.searchParams.get('jot') ?? '';
	const jot = fromJot ? jotOf(fromJot) : null;
	const forEndeavor = $page.url.searchParams.get('endeavor') ?? '';
	/* Arriving from an asset's own page, the task is for that asset. */
	const forAsset = $page.url.searchParams.get('asset') ?? '';
	/* From an organization's or a person's page, the task is for them. */
	const forOrg = $page.url.searchParams.get('organization') ?? '';
	const forWhom = work.orgs.some((o) => o.id === forOrg) ? forOrg : (jot?.organization ?? '');
	/* From the Soon or Later tab, it starts there. */
	const askedState = $page.url.searchParams.get('state') ?? '';
	const startState =
		['Soon', 'Later'].find((s) => s.toLowerCase() === askedState.toLowerCase()) ?? 'Now';

	let fields = $state({
		name: jot?.text ?? '',
		state: startState,
		/* A jot's task starts under the Build endeavor of the sphere it was
		   filed in, so the task lands in that same sphere. */
		endeavor: endeavorOf(forEndeavor)
			? forEndeavor
			: jot?.sphere
				? (buildOf(jot.sphere, work.endeavors)?.id ?? '')
				: '',
		due: '',
		waiting: '',
		notes: '',
		asset: ASSETS[forAsset] ? forAsset : '',
		effort: '',
		gain: 0,
		organization: forWhom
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
			: forOrg && forWhom === forOrg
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
			const made = await createTask(
				{ ...fields, doneOn: fields.state === 'Done' ? today() : '' },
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
			<TaskFields bind:value={fields} brief />
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Saving…' : 'Create task'}
				disabled={!ready || busy}
			/>
		</form>
		{#if !work.endeavors.length}
			<Note>
				A task is in a sphere through its endeavor. With no endeavor it shows under All spheres
				only.
			</Note>
		{/if}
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
