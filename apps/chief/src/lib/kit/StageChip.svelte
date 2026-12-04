<script>
	/**
	 * A record's stage as one small chip ("Soon ▾"). Tapping it opens the
	 * four choices; picking one calls onpick and closes them. Used on the
	 * ranked lists instead of four buttons on every row.
	 */
	import { STAGES, stageKey, stageLabelOf } from '../stages.js';

	/**
	 * @type {{
	 *   stage: unknown,
	 *   name: string,
	 *   onpick: (stage: import('../stages.js').Stage) => void,
	 *   busy?: boolean,
	 *   t?: 'warm'|'cool'
	 * }}
	 */
	let { stage, name, onpick, busy = false, t = 'warm' } = $props();
	const at = $derived(stageKey(stage));
	let choosing = $state(false);

	/** @param {import('../stages.js').Stage} s */
	function pick(s) {
		choosing = false;
		if (s !== at) onpick(s);
	}
	/** @param {KeyboardEvent} e */
	const esc = (e) => {
		if (e.key === 'Escape') choosing = false;
	};
</script>

<div class="stage {t}">
	<button
		type="button"
		class="chip"
		aria-expanded={choosing}
		aria-label="Stage: {stageLabelOf(at)}. Change the stage of {name}"
		disabled={busy}
		onclick={() => (choosing = !choosing)}
		onkeydown={esc}>{stageLabelOf(at)} <span aria-hidden="true">▾</span></button
	>
	{#if choosing}
		<div class="choices" role="group" aria-label="Move {name} to">
			{#each STAGES as s (s.key)}
				<button
					type="button"
					class:on={at === s.key}
					aria-pressed={at === s.key}
					disabled={busy}
					onclick={() => pick(s.key)}
					onkeydown={esc}>{s.label}</button
				>
			{/each}
		</div>
	{/if}
</div>

<style>
	.stage {
		--ink: var(--tone-clay);
		--tint: var(--tone-clay-tint);
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.stage.cool {
		--ink: var(--tone-cool);
		--tint: var(--tone-cool-tint);
	}
	.chip,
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
	.chip {
		border-color: color-mix(in srgb, var(--ink) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tint) 100%);
		color: var(--ink);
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
		border-color: color-mix(in srgb, var(--ink) 55%, #ffffff);
		color: var(--ink);
		font-weight: 700;
	}
	.chip:disabled,
	.choices button:disabled {
		opacity: 0.6;
		cursor: default;
	}
	.chip:focus-visible,
	.choices button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
</style>
