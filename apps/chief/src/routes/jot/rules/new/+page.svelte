<script>
	/**
	 * F2 Capture — a new placement rule.
	 *
	 * Rules are made, not learned: the user says which word sends a jot
	 * where, and Chief then suggests that placement whenever a jot says it
	 * (decision 28). A suggestion is still only a suggestion — accepting it
	 * is what attaches it.
	 *
	 * Opened from a jot (`?jot=` and `?org=`), it starts from that jot's
	 * placement.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Note, SourceNote } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { addRule } from '$lib/live.js';
	import { status, work } from '$lib/state.svelte.js';
	import RuleForm from '../RuleForm.svelte';

	const live = status.source === 'live';
	const from = work.jots[$page.url.searchParams.get('jot') ?? ''] ?? null;
	let keyword = $state($page.url.searchParams.get('keyword') ?? '');
	let org = $state($page.url.searchParams.get('org') ?? from?.org ?? '');
	let people = $state(/** @type {string[]} */ (from ? [...from.people] : []));
	let assets = $state(/** @type {string[]} */ (from ? [...from.assets] : []));
	let busy = $state(false);
	let problem = $state('');

	async function save() {
		if (busy) return;
		busy = true;
		problem = '';
		const id = await addRule({ keyword, org: org || null, people, assets });
		busy = false;
		if (id) goto(`/jot/rules/${id}`);
		else problem = status.error || 'Could not save the rule.';
	}
</script>

<svelte:head><title>New jot placement rule · Chief</title></svelte:head>

<Screen back="/jot/rules" nav={false}>
	<Banner t="ai" title="New jot placement rule" meta="Chief suggests it; you still accept each one." />
	{#if from}
		<Note>From the jot “{from.text}”. Pick the word in it that should send jots like it here.</Note>
	{/if}
	<RuleForm bind:keyword bind:org bind:people bind:assets />
	{#if live}
		<Btn t="ai" label={busy ? 'Saving…' : 'Save rule'} onclick={save} disabled={busy} />
	{:else}
		<Note>Sign in to make rules of your own; these are the design placeholders.</Note>
	{/if}
	{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	<SourceNote source={status.source} />
</Screen>
