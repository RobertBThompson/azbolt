<script>
	/**
	 * B8 — Remove sample data (decision 21).
	 * Takes back out only the rows Load sample data wrote. A sample row the
	 * Chief has changed since, or that one of their own records still
	 * points at, is kept: removing the sample never deletes the Chief's
	 * work. Spheres it filled in on the Chief's own organizations go back
	 * to none, unless they have been changed since. Afterwards the sample
	 * can be loaded again.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note, Row } from '$lib/kit';
	import { onMount } from 'svelte';
	import { status } from '$lib/state.svelte.js';
	import { removeSampleData, sampleState } from '$lib/live.js';

	/** @type {'checking'|'ready'|'done'|'none'|'error'|'anon'} */
	let phase = $state('checking');
	let confirming = $state(false);
	let busy = $state(false);
	/** @typedef {{ removed: number, edited: number, inUse: number, unfilled: number, failed: number }} Removed */
	let result = $state(/** @type {Removed|null} */ (null));
	let problem = $state('');

	/** The same one answer the Load screen reads (see sampleState). */
	async function check() {
		phase = 'checking';
		const s = await sampleState();
		phase = s === 'anon' ? 'anon' : s === 'error' ? 'error' : s === 'none' ? 'none' : 'ready';
	}

	onMount(check);

	async function remove() {
		if (busy) return;
		busy = true;
		problem = '';
		result = await removeSampleData();
		busy = false;
		confirming = false;
		if (result) phase = 'done';
		else problem = status.error || 'Could not remove the sample.';
	}

	const kept = $derived(result ? result.edited + result.inUse + result.failed : 0);
</script>

<svelte:head><title>Remove sample data · Chief</title></svelte:head>

<Screen back="/settings/account/data" nav={false}>
	<Banner
		t="ai"
		title="Remove sample data"
		meta="Takes out what Load sample data added. Your own records are never touched."
	/>
	{#if phase === 'anon'}
		<Note>Sign in first: the sample is removed from a signed-in account.</Note>
	{:else if phase === 'checking'}
		<Note>Checking this account…</Note>
	{:else if phase === 'error'}
		<Alert
			title="Could not check this account"
			meta="Chief could not confirm whether a sample is loaded, so it is not guessing. Check your connection or sign in again, then try again."
		/>
		<Btn label="Try again" onclick={check} />
	{:else if phase === 'none'}
		<Note>There is no loaded sample in this account to remove.</Note>
		<Row href="/settings/account/data/sample" title="Load sample data" trailing="›" />
	{:else if phase === 'done' && result}
		<Banner t="ai" title="Sample removed" meta="{result.removed} records taken out." />
		{#if kept}
			<Note>
				{kept} kept: {result.edited} you changed since it was loaded, {result.inUse} still used by your own records{result.failed
					? `, ${result.failed} that could not be removed`
					: ''}. They are yours now.
			</Note>
		{/if}
		{#if result.unfilled}
			<Note>{result.unfilled} of your organizations went back to having no spheres, as before the sample.</Note>
		{/if}
		<Row href="/settings/account/data/sample" title="Load sample data again" trailing="›" />
	{:else if confirming}
		<Alert
			title="Remove the sample records?"
			meta="Only rows the sample added go. Any you have changed, or that your own records use, are kept."
		/>
		<Btn label={busy ? 'Removing…' : 'Yes, remove the sample'} onclick={remove} disabled={busy} />
		<Btn primary={false} label="Cancel" onclick={() => (confirming = false)} disabled={busy} />
	{:else}
		<Note>
			Sample records you have changed since loading, and ones your own records point at, stay. Spheres the sample gave your
			own organizations are taken off again.
		</Note>
		<Btn label="Remove sample data" onclick={() => (confirming = true)} />
	{/if}
	{#if problem}<Alert title="Not removed" meta={problem} />{/if}
</Screen>
