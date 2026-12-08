<script>
	/**
	 * F2 Capture — Q4 Placement review.
	 * The strongest screen in the product and the one most at risk for screen
	 * readers. Every proposed write is visible and individually excludable,
	 * and the bulk button counts what is actually selected.
	 *
	 * Signed in, the proposals are Chief's suggestions for the account's own
	 * jots: from the rules the user made, and from names on file the jot
	 * says (decision 28). Nothing is attached until it is accepted, and a
	 * declined one is not offered again for that jot.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Appr, Btn, Note, SourceNote } from '$lib/kit';
	import { activeAssets, currentBook } from '$lib/assets.js';
	import { keyOf } from '$lib/jotrules.js';
	import { decide, suggestionsFor } from '$lib/live.js';
	import { status, work } from '$lib/state.svelte.js';

	const live = status.source === 'live';

	/* ── Sample (signed out) ─────────────────────────────────────────── */
	let picks = $state([true, true, true, true]);
	const items = [
		{ t: 'Task · Call my daughter', m: 'Personal · linked to Daughter', c: '97%' },
		{ t: 'Calendar · 7:00–7:20 PM', m: 'Tonight · personal block', c: '94%' },
		{ t: 'Task · Talk to Carmen', m: 'Azbolt · linked to Carmen', c: '91%' },
		{ t: 'Calendar · 3:30–3:50 PM', m: 'Today · Azbolt block', c: '88%' }
	];

	/* ── Live ────────────────────────────────────────────────────────── */
	const ORGS = /** @type {Record<string, { name: string }>} */ (currentBook().orgs);
	const ASSETS = new Map(activeAssets().map((a) => [a.id, a.name]));
	/** @param {import('$lib/jotrules.js').Suggestion} s */
	const nameOf = (s) =>
		s.kind === 'organization'
			? (ORGS[s.target]?.name ?? 'An organization')
			: s.kind === 'person'
				? (work.people[s.target]?.name ?? 'Someone')
				: (ASSETS.get(s.target) ?? 'An asset');
	const KIND = { organization: 'Organization', person: 'Person', asset: 'Asset' };

	// Jots still being placed, newest first, with what Chief suggests for each.
	const groups = $derived(
		Object.entries(work.jots)
			.filter(([, j]) => j.stage !== 'tasked' && j.stage !== 'discarded')
			.map(([id, j]) => ({ id, text: j.text, list: suggestionsFor(id) }))
			.filter((g) => g.list.length > 0)
	);
	const total = $derived(groups.reduce((n, g) => n + g.list.length, 0));
	/** Excluded proposals, by jot and suggestion; everything else is included. */
	let off = $state(/** @type {Record<string, boolean>} */ ({}));
	/** @param {string} jot @param {import('$lib/jotrules.js').Suggestion} s */
	const pick = (jot, s) => `${jot}|${keyOf(s.kind, s.target)}`;
	const chosen = $derived(groups.flatMap((g) => g.list.filter((s) => !off[pick(g.id, s)]).map((s) => ({ jot: g.id, s }))));
	const left = $derived(groups.flatMap((g) => g.list.filter((s) => off[pick(g.id, s)]).map((s) => ({ jot: g.id, s }))));
	const n = $derived(live ? chosen.length : picks.filter(Boolean).length);

	let busy = $state(false);
	let problem = $state('');
	let done = $state('');

	/** @param {'accepted'|'declined'} state */
	async function run(state) {
		if (busy) return;
		const todo = state === 'accepted' ? chosen : left;
		busy = true;
		problem = '';
		let count = 0;
		for (const { jot, s } of todo) {
			if (await decide(jot, s, state)) count += 1;
			else {
				problem = status.error || 'Not all of them were saved.';
				break;
			}
		}
		busy = false;
		off = {};
		done = `${count} ${state === 'accepted' ? 'accepted' : 'declined'}.`;
	}
</script>

<svelte:head><title>Placement review · Chief</title></svelte:head>

<Screen back="/jot" nav={false}>
	{#if live}
		<Banner
			t="ai"
			title={total ? 'Nothing is attached yet' : 'Nothing to review'}
			meta={total
				? `${n} of ${total} suggestions are attached when you accept.`
				: 'Chief suggests from your rules and the names on file a jot mentions.'}
		/>
		{#each groups as g (g.id)}
			<blockquote class="jot edged"><p>{g.text}</p></blockquote>
			{#each g.list as s, i (keyOf(s.kind, s.target))}
				{@const k = pick(g.id, s)}
				<Appr
					title="{KIND[s.kind]} · {nameOf(s)}"
					meta={s.reason}
					confidence={s.rule ? 'Rule' : 'Name'}
					index={i + 1}
					total={g.list.length}
					bind:included={() => !off[k], (v) => (off = { ...off, [k]: !v })}
				/>
			{/each}
		{/each}
		{#if total}
			<Btn t="ai" onclick={() => run('accepted')} disabled={busy || n === 0} label="Accept {n} selected" />
			<Btn primary={false} onclick={() => run('declined')} disabled={busy || left.length === 0} label="Decline {left.length} unselected" />
		{/if}
		{#if problem}<Alert title="Not saved" meta={problem} />{/if}
		{#if done && !problem}<Note>{done}</Note>{/if}
		<Btn primary={false} href="/jot/rules" label="Jot placement rules" />
	{:else}
		<Banner
			t="ai"
			title="Nothing exists yet"
			meta="These {n} records are created when you approve."
		/>
		{#each items as it, i (it.t)}
			<Appr
				bind:included={picks[i]}
				title={it.t}
				meta={it.m}
				confidence={it.c}
				index={i + 1}
				total={items.length}
			/>
		{/each}
		<Btn t="ai" href="/jot/approved" label="Approve {n} placements" />
		<Btn primary={false} href="/jot/adjust" label="Adjust selected" />
	{/if}
	<SourceNote source={status.source} />
</Screen>

<style>
	.jot {
		margin: 6px 0 0;
		background: var(--glass);
		border-radius: var(--r-md);
		padding: 12px 16px 12px 20px;
		border: 1px solid var(--glass-line);
		--edge-ink: var(--tone-clay);
	}
	.jot p {
		margin: 0;
		font-family: var(--font-display);
		font-size: 17px;
		line-height: 1.35;
		color: var(--ink);
		font-weight: 600;
	}
</style>
