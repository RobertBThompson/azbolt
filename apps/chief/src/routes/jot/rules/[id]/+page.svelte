<script>
	/**
	 * F2 Capture — Q13 Placement rule.
	 * A rule is inspectable and removable as a record, not just an
	 * unexplained toggle. Its use history is what makes it auditable.
	 *
	 * Signed in, it is the account's own rule (decision 28): its word,
	 * where it sends a jot, whether it is on, and how often what it
	 * suggested was accepted. It can be changed, turned off or deleted.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Row, Btn, ConfirmDelete, Note, SourceNote } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { deleteRules, saveRule } from '$lib/live.js';
	import { status } from '$lib/state.svelte.js';
	import { formatDay } from '$lib/dates.js';
	import RuleForm from '../RuleForm.svelte';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	// The load has already refused an id that is not a rule.
	const r = $derived(data.rule);
	// svelte-ignore state_referenced_locally
	const mine = data.mine;
	const id = $page.params.id ?? '';

	let keyword = $state(mine?.keyword ?? '');
	let org = $state(mine?.org ?? '');
	let people = $state(/** @type {string[]} */ ([...(mine?.people ?? [])]));
	let assets = $state(/** @type {string[]} */ ([...(mine?.assets ?? [])]));
	let off = $state(mine?.off ?? false);
	let busy = $state(false);
	let problem = $state('');
	let saved = $state(false);

	async function save() {
		if (busy) return;
		busy = true;
		problem = '';
		const ok = await saveRule(id, { keyword, org: org || null, people, assets });
		busy = false;
		saved = ok;
		if (!ok) problem = status.error || 'Could not save.';
	}

	async function flip() {
		if (busy) return;
		busy = true;
		problem = '';
		const ok = await saveRule(id, { off: !off });
		busy = false;
		if (ok) off = !off;
		else problem = status.error || 'Could not save.';
	}

	async function remove() {
		if (busy) return;
		busy = true;
		const ok = await deleteRules([id]);
		busy = false;
		if (ok) goto('/jot/rules');
		else problem = status.error || 'Could not delete.';
	}
</script>

<svelte:head><title>Jot placement rule · Chief</title></svelte:head>

<Screen back="/jot/rules" nav={false}>
	{#if mine}
		<Banner
			t="ai"
			title="“{mine.keyword}”"
			meta={`${off ? 'Off' : 'On'} · ${mine.uses ? `accepted ${mine.uses} time${mine.uses === 1 ? '' : 's'}${mine.lastUsed ? `, last ${formatDay(mine.lastUsed)}` : ''}` : 'not used yet'}`}
		/>
		<RuleForm bind:keyword bind:org bind:people bind:assets />
		<Btn t="ai" label={busy ? 'Saving…' : 'Save rule'} onclick={save} disabled={busy} />
		{#if saved && !problem}<Note>Saved.</Note>{/if}
		<Btn primary={false} label={off ? 'Turn it on' : 'Turn it off'} onclick={flip} disabled={busy} />
		<ConfirmDelete
			label="Delete this rule"
			title="Delete this rule?"
			meta="What you accepted from it on your jots is kept."
			busy={busy}
			onconfirm={remove}
		/>
		<Note>Deleting it leaves what you accepted from it on your jots.</Note>
		{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	{:else if r}
		<Banner t="ai" title={r.title} meta="Created from a correction you approved." />
		<Row t="ai" title="When it applies" meta={r.applies} trailing="›" />
		<Row t="ai" title="Proposed placement" meta={r.placement} trailing="›" />
		<Row t="ai" title="Source correction" meta={r.source} trailing="›" />
		<Row t="ai" title="Used" meta={r.used} trailing="›" />
		<Btn primary={false} href="/jot/rules" label="Delete this rule" />
	{/if}
	<SourceNote source={status.source} />
</Screen>
