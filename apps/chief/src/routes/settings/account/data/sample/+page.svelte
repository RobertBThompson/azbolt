<script>
	/**
	 * B8 — Load sample data (decision 18).
	 * For testing on an account that already has records. It adds the
	 * sample beside them and never deletes or overwrites anything, so it
	 * asks once before it starts and then only runs once per account.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note, Row } from '$lib/kit';
	import { onMount } from 'svelte';
	import { status } from '$lib/state.svelte.js';
	import { loadSample, sampleState } from '$lib/live.js';

	/** @type {'checking'|'ready'|'done'|'unavailable'|'error'|'anon'} */
	let phase = $state('checking');
	let confirming = $state(false);
	let busy = $state(false);
	/** @type {Record<string, number>|null} */
	let written = $state(null);
	let problem = $state('');
	let finishing = $state(false);

	/**
	 * One read of the account decides everything shown, so this screen and
	 * Remove sample data always agree. A session that cannot be checked is
	 * its own state, never "already loaded".
	 */
	async function check() {
		phase = 'checking';
		const s = await sampleState();
		finishing = s === 'partial';
		phase = s === 'anon' ? 'anon' : s === 'error' ? 'error' : s === 'loaded' ? 'unavailable' : 'ready';
	}

	onMount(check);

	async function load() {
		if (busy) return;
		busy = true;
		problem = '';
		written = await loadSample();
		busy = false;
		confirming = false;
		if (written) phase = 'done';
		else {
			problem = status.error || 'Could not load the sample.';
			await check();
		}
	}

	const total = $derived(written ? Object.values(written).reduce((n, v) => n + v, 0) : 0);
</script>

<svelte:head><title>Load sample data · Chief</title></svelte:head>

<Screen back="/settings/account/data" nav={false}>
	<Banner
		t="ai"
		title="Load sample data"
		meta="For testing. Adds the sample people, organizations, endeavors, tasks, assets, money and jots to this account."
	/>
	{#if phase === 'anon'}
		<Note>Sign in first: the sample is loaded into a signed-in account.</Note>
	{:else if phase === 'checking'}
		<Note>Checking this account…</Note>
	{:else if phase === 'error'}
		<Alert
			title="Could not check this account"
			meta="Chief could not confirm whether the sample is loaded, so it is not guessing. Check your connection or sign in again, then try again."
		/>
		<Btn t="ai" label="Try again" onclick={check} />
	{:else if phase === 'unavailable'}
		<Note>This account already has the sample. It is only ever loaded once, so nothing is doubled.</Note>
		<Row href="/settings/account/data/sample/remove" title="Remove sample data" meta="Then it can be loaded again" trailing="›" />
	{:else if phase === 'done'}
		<Banner t="ai" title="Sample loaded" meta="{total} records added. Nothing of yours was changed or removed." />
		<Row href="/work" title="See it in Work" trailing="›" />
	{:else if confirming}
		<Alert
			title={finishing ? 'Finish loading the sample?' : 'Add the sample records?'}
			meta="Nothing is deleted or overwritten. Names you already have are reused, and your own organization stays your own."
		/>
		<Btn t="ai" label={busy ? 'Loading…' : finishing ? 'Yes, finish the sample' : 'Yes, load the sample'} onclick={load} disabled={busy} />
		<Btn primary={false} label="Cancel" onclick={() => (confirming = false)} disabled={busy} />
	{:else if finishing}
		<Note>
			The sample did not finish loading last time. You can try again. What already landed will be reused, not doubled, and none of your own records are changed.
		</Note>
		<Btn t="ai" label="Finish loading the sample" onclick={() => (confirming = true)} />
		<Row href="/settings/account/data/sample/remove" title="Remove the partial sample" meta="Then you can load it again from scratch" trailing="›" />
	{:else}
		<Note>
			Your records stay as they are. An organization or person with the same name as one in the sample is reused rather
			than doubled, and an organization of yours with no spheres is given the sample's.
		</Note>
		<Btn t="ai" label="Load sample data" onclick={() => (confirming = true)} />
	{/if}
	{#if problem}<Alert title="Not loaded" meta={problem} />{/if}
</Screen>
