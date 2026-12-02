<script>
	/**
	 * What a new record will be tied to, as chips that can be taken off
	 * and put back (UX levels: Task It carries "the organization and
	 * Sphere already chosen … as chips that can be removed").
	 *
	 * A tie that is on reads solid with a ×; taken off, it stays in its
	 * place, dashed, with a + to put it back. Nothing disappears on a tap,
	 * so a slip is undone where it happened. Each chip is a 44px target,
	 * unlike Chips, which are labels.
	 *
	 * @type {{
	 *   items: { key: string, label: string, on: boolean }[],
	 *   ontoggle: (key: string) => void,
	 *   t?: string,
	 *   label?: string
	 * }}
	 */
	let { items, ontoggle, t = 'neutral', label = '' } = $props();
	import { tone } from './tone.js';
	const c = $derived(tone(t));
</script>

{#if label}<span class="eyebrow label">{label}</span>{/if}
<div
	class="ties"
	role="group"
	aria-label={label || 'Ties'}
	style="--t-ink:{c.ink}; --t-tint:{c.tint}"
>
	{#each items as tie (tie.key)}
		<button
			type="button"
			class="tie"
			class:on={tie.on}
			aria-pressed={tie.on}
			aria-label={tie.on
				? `${tie.label}: tied. Tap to take it off`
				: `${tie.label}: not tied. Tap to put it back`}
			onclick={() => ontoggle(tie.key)}
		>
			<span class="sign" aria-hidden="true">{tie.on ? '' : '+'}</span>
			<span class="name">{tie.label}</span>
			<span class="sign" aria-hidden="true">{tie.on ? '×' : ''}</span>
		</button>
	{/each}
</div>

<style>
	.label {
		display: block;
		margin: 2px 0 -5px;
		color: var(--label-ink, var(--on-field-2));
	}
	.ties {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.tie {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		max-width: 100%;
		padding: 0 14px;
		border-radius: 999px;
		/* Untied, it sits on the dark field: light enough to read, dashed
		   so it is plainly not chosen. */
		border: 1.5px dashed rgba(255, 255, 255, 0.62);
		background: rgba(255, 255, 255, 0.1);
		font-family: inherit;
		font-size: 15px;
		font-weight: 600;
		color: var(--on-field);
		cursor: pointer;
	}
	.tie.on {
		border: 1px solid color-mix(in srgb, var(--t-ink) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--t-tint) 100%);
		color: var(--t-ink);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px color-mix(in srgb, var(--t-ink) 60%, transparent);
	}
	.name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.sign:empty {
		display: none;
	}
	.sign {
		font-size: 17px;
		line-height: 1;
	}
	.tie:focus-visible {
		outline: 2px solid var(--t-ink);
		outline-offset: 2px;
	}
</style>
