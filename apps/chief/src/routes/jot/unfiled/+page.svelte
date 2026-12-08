<script>
	/**
	 * F2 Capture — Q12 Unfiled jots.
	 * Zero-confidence notes get a durable recovery queue rather than
	 * disappearing into history. Each row states the single missing fact,
	 * while leaving it unfiled remains a valid choice.
	 *
	 * Signed in, these are the account's own jots still in All life
	 * (decision 19); the one missing fact is the organization.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Tabs, Row, Btn, Blank, Note } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { status, work } from '$lib/state.svelte.js';

	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const live = status.source === 'live';
	let active = $state(0);
	const waiting = $derived(Object.entries(work.jots).filter(([, j]) => j.stage === 'thrown'));
	const filed = $derived(Object.entries(work.jots).filter(([, j]) => j.stage !== 'thrown' && j.stage !== 'discarded'));
</script>

<svelte:head><title>Unfiled jots · Chief</title></svelte:head>

<Screen back="/jot/history" nav={false}>
	{#if live}
		{#if waiting.length}
			<Alert
				title="{waiting.length} {waiting.length === 1 ? 'jot is' : 'jots are'} still in All life"
				meta="Your original words are preserved exactly."
			/>
		{/if}
		<Tabs items={['Needs answer', 'Filed']} {active} onpick={(i) => (active = i)} />
		{#each active === 0 ? waiting : filed as [id, j] (id)}
			<Row
				t="ai"
				href={j.task ? `/work/tasks/${j.task}` : `/jot/${id}/sphere`}
				title={j.text}
				meta={j.stage === 'thrown' ? 'Needs an organization' : (ORGS[j.org ?? '']?.name ?? 'Filed')}
				trailing="›"
			/>
		{:else}
			<Blank>{active === 0 ? 'Nothing unfiled.' : 'Nothing filed yet.'}</Blank>
		{/each}
		{#if active === 0 && waiting.length}
			<Btn t="ai" href="/jot/{waiting[0][0]}/sphere" label="Sphere the next one" />
		{/if}
		<Note>Leaving a jot in All life is a valid choice.</Note>
	{:else}
		<Alert title="2 notes still need context" meta="Your original words are preserved exactly." />
		<Tabs items={['Needs answer', 'Filed']} {active} onpick={(i) => (active = i)} />
		<Row
			t="ai"
			href="/jot/unplaced"
			title="Ask about the thing before it closes"
			meta="Needs a person or subject"
			trailing="›"
		/>
		<Row
			t="ai"
			href="/jot/unplaced"
			title="Check storage before Friday"
			meta="Needs an asset or sphere"
			trailing="›"
		/>
		<Btn t="ai" href="/jot/unplaced" label="Review the next one" />
	{/if}
</Screen>
