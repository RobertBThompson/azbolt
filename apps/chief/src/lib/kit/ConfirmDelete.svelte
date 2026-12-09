<script>
	/**
	 * A visible Delete button that asks once before it runs.
	 * The confirm is an alert and a second tap, not a browser dialog, so
	 * it matches the rest of Chief and can show what still links to the
	 * record.
	 * @type {{
	 *   label?: string,
	 *   title?: string,
	 *   meta?: string,
	 *   confirmLabel?: string,
	 *   busy?: boolean,
	 *   disabled?: boolean,
	 *   error?: string,
	 *   blocked?: import('../remove.js').UsageItem[],
	 *   onunlink?: (() => void | Promise<void>)|null,
	 *   unlinkLabel?: string,
	 *   onconfirm: () => void | Promise<void>
	 * }}
	 */
	let {
		label = 'Delete',
		title = 'Delete this?',
		meta = 'This cannot be undone.',
		confirmLabel = 'Yes, delete it',
		busy = false,
		disabled = false,
		error = '',
		blocked = /** @type {import('../remove.js').UsageItem[]} */ ([]),
		onunlink = /** @type {(() => void | Promise<void>)|null} */ (null),
		unlinkLabel = 'Unlink and delete',
		onconfirm
	} = $props();
	import Alert from './Alert.svelte';
	import Btn from './Btn.svelte';
	import { allUnlinkable } from '../remove.js';

	const canUnlink = $derived(!!onunlink && allUnlinkable(blocked));

	let open = $state(false);

	async function go() {
		if (busy || disabled) return;
		await onconfirm();
	}
</script>

{#if open}
	<Alert {title} {meta} />
	<button type="button" class="danger" disabled={busy || disabled} onclick={go}>
		{busy ? 'Deleting.' : confirmLabel}
	</button>
	<Btn primary={false} label="Cancel" {disabled} onclick={() => (open = false)} />
{:else}
	<Btn primary={false} danger {label} disabled={disabled || busy} onclick={() => (open = true)} />
{/if}
{#if error}
	<Alert title="Could not delete" meta={error} />
	{#if blocked.length || canUnlink}
		<div class="block">
			{#if blocked.length}
				<ul class="links">
					{#each blocked as it (it.collection + it.field + it.id)}
						<li>
							{#if it.href}
								<a href={it.href}>{it.title}</a>
							{:else}
								<span class="name">{it.title}</span>
							{/if}
							{#if it.why}<span class="why">{it.why}</span>{/if}
						</li>
					{/each}
				</ul>
				<p class="hint">Open one to move or remove the link, then try again.</p>
			{/if}
			{#if canUnlink}
				<button type="button" class="danger" disabled={busy || disabled} onclick={() => onunlink && onunlink()}>
					{busy ? 'Deleting.' : unlinkLabel}
				</button>
				<p class="hint">The linked records stay. Only their link to this is removed, then this is deleted.</p>
			{/if}
		</div>
	{/if}
{/if}

<style>
	/* Rust, and only armed after the first tap. */
	.danger {
		height: var(--tap-min);
		border-radius: 999px;
		width: 100%;
		font-family: var(--font-display);
		font-size: 16.5px;
		font-weight: 700;
		background:
			var(--gloss),
			linear-gradient(
				118deg,
				color-mix(in srgb, var(--tone-alert) 80%, #ffffff) 0%,
				var(--tone-alert) 50%,
				#5c1f3a 100%
			);
		border: 1px solid color-mix(in srgb, var(--tone-alert) 70%, #ffffff);
		color: #fff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.5),
			0 12px 22px -10px var(--tone-alert);
		cursor: pointer;
	}
	.danger:disabled {
		background: var(--glass-dim);
		border-color: rgba(255, 255, 255, 0.6);
		color: var(--ink-3);
		cursor: not-allowed;
		box-shadow: none;
	}
	.block {
		background: var(--card);
		border: 1px solid var(--line-3);
		border-radius: var(--r-sm);
		padding: 12px 14px;
		display: grid;
		gap: 8px;
	}
	.links {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}
	.links a,
	.links .name {
		display: block;
		font-size: 15px;
		font-weight: 650;
		color: var(--ink);
		text-decoration: none;
	}
	.links a {
		text-decoration: underline;
		text-underline-offset: 2px;
	}
	.why,
	.hint {
		display: block;
		margin: 0;
		font-size: 13px;
		color: var(--ink-3);
	}
	.hint {
		margin: 0;
	}
</style>
