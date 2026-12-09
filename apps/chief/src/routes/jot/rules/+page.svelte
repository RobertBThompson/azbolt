<script>
	/**
	 * F2 Capture — Q10 Placement rules.
	 * Every rule here was made by the user. Nothing is learned silently,
	 * and the delete-all is one tap because trust requires an exit.
	 *
	 * Signed in, these are the account's own rules (decision 28): a word or
	 * phrase, and where a jot that says it is suggested to go.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Row, Btn, Note, SourceNote } from '$lib/kit';
	import { PLACEMENT_RULES } from '$lib/data.js';
	import { activeAssets, currentBook } from '$lib/assets.js';
	import { ruleSays } from '$lib/jotrules.js';
	import { deleteRules } from '$lib/live.js';
	import { status, work } from '$lib/state.svelte.js';

	const live = status.source === 'live';
	const ORGS = /** @type {Record<string, { name: string }>} */ (currentBook().orgs);
	const ASSETS = new Map(activeAssets().map((a) => [a.id, a.name]));
	const names = {
		org: (/** @type {string} */ id) => ORGS[id]?.name ?? '',
		person: (/** @type {string} */ id) => work.people[id]?.name ?? '',
		asset: (/** @type {string} */ id) => ASSETS.get(id) ?? ''
	};
	const rules = $derived(
		Object.entries(work.rules).sort(([, a], [, b]) => a.keyword.localeCompare(b.keyword))
	);
	let confirm = $state(false);
	let busy = $state(false);
	let problem = $state('');

	async function wipe() {
		if (!confirm) {
			confirm = true;
			return;
		}
		busy = true;
		problem = '';
		const ok = await deleteRules(rules.map(([id]) => id));
		busy = false;
		confirm = false;
		if (!ok) problem = status.error || 'Not all of them were deleted.';
	}
</script>

<svelte:head><title>Jot placement rules · Chief</title></svelte:head>

<Screen back="/jot" nav={false}>
	{#if live}
		<Banner
			t="ai"
			title="Your jot placement rules"
			meta={rules.length ? 'Chief suggests these placements; you accept each one.' : 'None yet. A rule says which word sends a jot where.'}
		/>
		{#each rules as [id, r] (id)}
			<Row
				t="ai"
				href="/jot/rules/{id}"
				title="“{r.keyword}” → {ruleSays(r, names)}"
				meta={r.uses ? `Accepted ${r.uses} time${r.uses === 1 ? '' : 's'}` : 'Not used yet'}
				trailing={r.off ? 'Off' : 'On'}
			/>
		{/each}
		<Btn t="ai" href="/jot/rules/new" label="New jot placement rule" />
		{#if rules.length}
			<Btn
				primary={false}
				onclick={wipe}
				disabled={busy}
				label={confirm ? `Yes, delete all ${rules.length}` : 'Delete all rules'}
			/>
			{#if confirm}<Note>What was accepted stays on your jots. Only the rules go.</Note>{/if}
		{/if}
		{#if problem}<Alert title="Not deleted" meta={problem} />{/if}
	{:else}
		<Banner
			t="ai"
			title="What Chief learned from you"
			meta="Rules come only from corrections you approved."
		/>
		{#each Object.entries(PLACEMENT_RULES) as [id, r] (id)}
			<Row t="ai" href="/jot/rules/{id}" title={r.name} meta={r.meta} trailing="On" />
		{/each}
		<Btn primary={false} danger label="Delete all learned rules" />
	{/if}
	<SourceNote source={status.source} />
</Screen>
