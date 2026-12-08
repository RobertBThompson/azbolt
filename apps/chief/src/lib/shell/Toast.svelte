<script>
	/**
	 * The one quiet line (toast.svelte.js). Bottom-placed, clear of FRONT,
	 * above the bottom bar, read out politely, and never covering a field
	 * being typed in (it sits behind an open composer sheet).
	 */
	import { dismiss, toast, undoNow } from '$lib/toast.svelte.js';
</script>

<div class="toast-slot" aria-live="polite" aria-atomic="true">
	{#if toast.text}
		{#key toast.id}
			<div class="toast" role="status">
				<span class="tt">{toast.text}</span>
				{#if toast.undo}
					<button type="button" class="undo" onclick={undoNow}>Undo</button>
				{:else}
					<button type="button" class="x" onclick={dismiss} aria-label="Dismiss">×</button>
				{/if}
			</div>
		{/key}
	{/if}
</div>

<style>
	.toast-slot {
		position: fixed;
		left: 0;
		right: 0;
		bottom: calc(var(--nav, 96px) + 10px + env(safe-area-inset-bottom, 0px));
		z-index: 60;
		display: flex;
		justify-content: center;
		pointer-events: none;
		padding: 0 16px;
	}
	.toast {
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 12px;
		max-width: 30rem;
		min-height: 44px;
		padding: 4px 6px 4px 16px;
		border-radius: 999px;
		background: #221a4d;
		color: #ffffff;
		font-size: 15px;
		font-weight: 600;
		box-shadow: 0 12px 30px -10px rgba(10, 6, 40, 0.7);
	}
	@media (prefers-reduced-motion: no-preference) {
		.toast {
			animation: rise 0.18s ease-out;
		}
		@keyframes rise {
			from {
				transform: translateY(8px);
				opacity: 0;
			}
		}
	}
	.tt {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.undo,
	.x {
		flex: none;
		min-height: 36px;
		min-width: 36px;
		padding: 0 14px;
		border: 0;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.16);
		color: #ffe2b8;
		font: inherit;
		font-weight: 800;
		cursor: pointer;
	}
	.x {
		padding: 0;
		color: #ffffff;
		font-size: 20px;
	}
	.undo:focus-visible,
	.x:focus-visible {
		outline: 2px solid #ffe2b8;
		outline-offset: 2px;
	}
	@media (min-width: 48rem) {
		.toast-slot {
			bottom: 24px;
		}
	}
</style>
