<script>
	/**
	 * One record in a ranked list: its name and a quiet line, opening the
	 * record, with its Now / Soon / Later chip at the lower right. Tasks,
	 * endeavors and assets use the same card, so the chip is always in the
	 * same place (the People cards follow it too). The left edge shows the
	 * stage: full for Now, half for Soon, faint for Later.
	 *
	 * `compact` (the Asset home) is two lines: the name, then the meta line
	 * with the chip at its right end, so the chip stays lower right and a
	 * row is about half as tall (audit M16). Opening the chip lets its
	 * choices take the whole width.
	 */
	import StageChip from './StageChip.svelte';
	import { stageEdge } from '../stages.js';
	import { tone } from './tone.js';

	/**
	 * @type {{
	 *   href: string,
	 *   title: string,
	 *   meta?: string,
	 *   flag?: string,
	 *   stage: unknown,
	 *   t?: 'warm'|'cool',
	 *   ink?: string,
	 *   onpick?: ((s: import('../stages.js').Stage) => void)|null,
	 *   busy?: boolean,
	 *   compact?: boolean
	 * }}
	 */
	let { href, title, meta = '', flag = '', stage, t = 'cool', ink = '', onpick = null, busy = false, compact = false } = $props();
	const edge = $derived(stageEdge(stage, ink || tone(t).ink));
</script>

<article class="card edged" class:compact style="--edge-ink:{edge}">
	<a class="open" {href}>
		<span class="t">{title}</span>
		{#if meta}<span class="m">{meta}</span>{/if}
	</a>
	<div class="foot">
		{#if flag}<span class="flag">{flag}</span>{/if}
		{#if onpick}
			<StageChip {t} {stage} name={title} {busy} {onpick} />
		{/if}
	</div>
</article>

<style>
	.card {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 12px 14px 10px 18px;
		border-radius: var(--r-sm);
		border: 1px solid var(--pane-line, var(--glass-line));
		background: var(--glass);
		box-shadow: var(--pane-shadow, var(--glass-shadow));
	}
	.card.compact {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: end;
		column-gap: 10px;
		row-gap: 4px;
		padding: 8px 10px 8px 16px;
	}
	.compact .open {
		min-height: 0;
	}
	.compact .foot {
		flex-wrap: nowrap;
	}
	/* The flag leads the line when there is one; the chip stays right. */
	.compact .flag {
		margin-right: 0;
	}
	.compact:has(:global(.choices)) .foot {
		grid-column: 1 / -1;
		flex-wrap: wrap;
	}
	.open {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-height: 32px;
		color: inherit;
		text-decoration: none;
	}
	.t {
		font-size: 16.5px;
		font-weight: 600;
		line-height: 1.25;
		color: var(--ink);
	}
	.compact .t {
		font-size: 15.5px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.compact .m {
		font-size: 13.5px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.m {
		font-size: 14px;
		line-height: 1.3;
		color: var(--ink-3);
	}
	.foot {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 8px;
		flex-wrap: wrap;
	}
	.foot:empty {
		display: none;
	}
	/* The chip and its choices sit at the lower right. */
	.foot :global(.stage) {
		justify-content: flex-end;
	}
	.flag {
		margin-right: auto;
		padding: 2px 9px;
		border-radius: 999px;
		background: var(--pop);
		color: var(--pop-ink);
		font-size: 13px;
		font-weight: 700;
	}
	.open:focus-visible {
		outline: 2px solid var(--ink);
		outline-offset: 2px;
		border-radius: 4px;
	}
</style>
