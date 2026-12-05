<script>
	/**
	 * Action — Rules. Must-dos and must-not-dos, next to Endeavors and
	 * Tasks. Level 1 is just a name; ties come later on the rule itself.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { AddButton, Blank, Note, SourceNote } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { focusView } from '$lib/focus.js';
	import { kindLabel, lifeRuleRows, ruleSpheres } from '$lib/liferules.js';
	import { ACTION_LENSES } from '$lib/work-nav.js';
	import { rollUp } from '$lib/reach.js';
	import { shell, status, work } from '$lib/state.svelte.js';

	const book = $derived(currentBook());
	const ORGS = $derived(/** @type {Record<string, any>} */ (book.orgs));
	const rows = $derived(lifeRuleRows(work.lifeRules));
	const focused = $derived(
		focusView(
			rows,
			(r) => {
				// A parent sphere includes its sub-spheres (step 5).
				const keys = rollUp(ruleSpheres(r, book), book);
				// Unplaced Level 1 rules stay visible in every focus.
				return keys.length ? keys : shell.sphere === 'all' ? [] : [shell.sphere];
			},
			shell.sphere,
			shell.overlaps
		).map((r) => r.item)
	);
	const hidden = $derived(rows.length - focused.length);

</script>

<svelte:head><title>Rules · Chief</title></svelte:head>

<Screen>
	<div class="lens-top">
		<LensSwitch label="Action view" items={ACTION_LENSES} at="/work/rules" />
		<AddButton href="/work/rules/new" label="New rule" />
	</div>
	{#each focused as r (r.id)}
		<article class="item">
			<a class="name" href="/work/rules/{r.id}">{r.title}</a>
			<div class="chips">
				<span class="chip kind">{kindLabel(r.kind)}</span>
				{#each r.orgs.filter((id) => ORGS[id]) as oid (oid)}
					<span class="chip">{ORGS[oid].name}</span>
				{:else}
					<span class="chip">Not placed yet</span>
				{/each}
				{#if r.endeavor}<span class="chip">Follow-through started</span>{/if}
			</div>
		</article>
	{:else}
		<Blank>No rules here yet. A rule is a must, or a must-not — like a tax date, a boundary, or a safety guideline.</Blank>
	{/each}
	{#if shell.sphere !== 'all' && hidden}
		<Note>
			{hidden} more in organizations whose spheres have no overlap with this one. All spheres shows everyone.
		</Note>
	{/if}
	<SourceNote source={status.source} />
</Screen>

<style>
	.item {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px 14px;
		border-radius: 16px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.name {
		font-family: var(--font-display);
		font-size: 16.5px;
		font-weight: 700;
		line-height: 1.25;
		color: var(--ink);
		text-decoration: none;
	}
	.name::after {
		content: ' ›';
		color: var(--ink-3);
		font-weight: 600;
	}
	.name:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		padding: 2px 9px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: color-mix(in srgb, var(--glass) 70%, #ffffff);
		font-size: 12.5px;
		font-weight: 600;
		line-height: 1.4;
		color: var(--ink-3);
	}
	.chip.kind {
		color: var(--tone-cool);
	}
</style>
