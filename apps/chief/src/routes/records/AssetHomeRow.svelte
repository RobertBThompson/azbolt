<script>
	/**
	 * One asset on the home list: its name, a quiet organization and
	 * category, and its stage as one small chip. Tapping the chip opens
	 * the four choices; picking one moves the asset and closes them.
	 */
	import { ASSET_STAGES, assetOf, categoryName, isMoneyUnit, stageOf, valueWithUnit } from '$lib/assets.js';
	import { holderOf } from '$lib/asset-board.js';
	import { isMoneyCategory } from '$lib/money.js';
	import { saveAssetStage } from '$lib/live.js';
	import { countedShare, isUnowned, reachNote } from '$lib/reach.js';

	/**
	 * @type {{
	 *   id: string,
	 *   book: import('$lib/assets.js').Book,
	 *   busy?: boolean,
	 *   focus?: string
	 * }}
	 */
	let { id, book, busy = false, focus = 'all' } = $props();
	// Seen through a sphere (step 5): how it is reached, and its share.
	const note = $derived(reachNote({ cls: 'asset', id }, focus, book));
	const share = $derived(countedShare(id, focus, book));
	// Nobody owns it, so no sphere shows it: only All spheres, with a way to fix that.
	const unowned = $derived(focus === 'all' && isUnowned(id, book));

	const a = $derived(assetOf(id, book));
	const holder = $derived(holderOf(id, book));
	const money = $derived(!!a && isMoneyCategory(a.category));
	const cat = $derived(
		a ? (money ? 'Money' : categoryName(a.category, book)) : ''
	);
	const at = $derived(a ? stageOf(a) : 'now');
	const atLabel = $derived(ASSET_STAGES.find((s) => s.key === at)?.label ?? 'Now');
	let choosing = $state(false);

	/** @param {import('$lib/assets.js').AssetStage} stage */
	async function move(stage) {
		choosing = false;
		if (busy || !a || stage === at) return;
		await saveAssetStage(id, stage);
	}
</script>

{#if a}
	<article class="item">
		<a class="name" href="/records/assets/{id}">{a.name}</a>
		<div class="chips">
			{#if holder}
				<a class="chip" href={holder.href}>{holder.name}</a>
			{/if}
			{#if a.value != null && !isMoneyUnit(a)}
				<span class="chip">
					{share < 1 ? `${Number((a.value * share).toFixed(2)).toLocaleString('en-US')} of ${valueWithUnit(a)}` : valueWithUnit(a)}
				</span>
			{/if}
			{#if note}
				<span class="chip via">{note}</span>
			{/if}
			{#if unowned}
				<a class="chip needs" href="/records/ownership/add?owned={id}">Needs an owner · Set one</a>
			{/if}
			{#if cat}
				{#if money}
					<a class="chip" href="/records/money">{cat}</a>
				{:else}
					<span class="chip">{cat}</span>
				{/if}
			{/if}
		</div>
		<div class="stage">
			<button
				type="button"
				class="stage-chip"
				aria-expanded={choosing}
				aria-label="Stage: {atLabel}. Change the stage of {a.name}"
				disabled={busy}
				onclick={() => (choosing = !choosing)}
				onkeydown={(e) => {
					if (e.key === 'Escape') choosing = false;
				}}>{atLabel} <span aria-hidden="true">▾</span></button
			>
			{#if choosing}
				<div class="choices" role="group" aria-label="Move {a.name} to">
					{#each ASSET_STAGES as s (s.key)}
						<button
							type="button"
							class:on={at === s.key}
							aria-pressed={at === s.key}
							disabled={busy}
							onclick={() => move(s.key)}
							onkeydown={(e) => {
								if (e.key === 'Escape') choosing = false;
							}}>{s.label}</button
						>
					{/each}
				</div>
			{/if}
		</div>
	</article>
{/if}

<style>
	.item {
		display: grid;
		grid-template-columns: 1fr;
		gap: 8px 12px;
		padding: 12px 14px 10px;
		border-radius: 16px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.name {
		font-family: var(--font-display);
		font-size: 17px;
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
		border-radius: 4px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		max-width: 100%;
		padding: 2px 9px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: color-mix(in srgb, var(--glass) 70%, #ffffff);
		font-size: 12.5px;
		font-weight: 600;
		line-height: 1.4;
		color: var(--ink-3);
		text-decoration: none;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.chip.via {
		font-style: italic;
		font-weight: 500;
		border-style: dashed;
	}
	.chip.needs {
		border-style: dashed;
		color: var(--ink-2);
	}
	a.chip:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.stage {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.stage-chip,
	.choices button {
		flex: none;
		min-height: 32px;
		padding: 0 12px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: transparent;
		font-family: var(--font-display);
		font-size: 13px;
		font-weight: 600;
		color: var(--ink-3);
		cursor: pointer;
	}
	.stage-chip {
		border-color: color-mix(in srgb, var(--tone-clay) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-clay-tint) 100%);
		color: var(--tone-clay);
		font-weight: 700;
	}
	.choices {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.choices button {
		/* The open choices are tapped on phones: keep them 40px tall. */
		min-height: 40px;
		min-width: 40px;
	}
	.choices button.on {
		border-color: color-mix(in srgb, var(--tone-clay) 55%, #ffffff);
		color: var(--tone-clay);
		font-weight: 700;
	}
	.stage-chip:disabled,
	.choices button:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.stage-chip:focus-visible,
	.choices button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	@media (min-width: 720px) {
		.item {
			grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto;
			align-items: center;
		}
		.chips {
			justify-content: flex-start;
		}
	}
</style>
