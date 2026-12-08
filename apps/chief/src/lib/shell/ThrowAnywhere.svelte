<script>
	/**
	 * Throw it from any screen (Homepage spec §04, phase 2): a round button
	 * within thumb reach, and Ctrl+Shift+J (⌘+Shift+J on a Mac) on a
	 * keyboard. Either opens Throw it over the screen you are on; Done or
	 * Escape closes it and puts you back where you were.
	 *
	 * Where Throw it is already showing (Home's JOT), the button is not
	 * drawn and the shortcut moves the cursor to that box instead.
	 * Sign-in and first setup have no button: there is no account yet.
	 */
	import { page } from '$app/stores';
	import { afterNavigate } from '$app/navigation';
	import Icon from '$lib/kit/Icon.svelte';
	import ThrowIt from '$lib/ThrowIt.svelte';
	import { homeUi } from '$lib/home-ui.svelte.js';
	import { status } from '$lib/state.svelte.js';
	import { tick } from 'svelte';

	const hidden = $derived(
		Boolean(status.problem) || /^\/(signin|onboarding)(\/|$)/.test($page.url.pathname)
	);
	const showButton = $derived(!hidden && !homeUi.jotShown);

	/** @type {HTMLButtonElement|undefined} */
	let fab = $state();
	/** Where focus was before the sheet opened, to go back to. */
	let returnTo = /** @type {HTMLElement|null} */ (null);

	function open() {
		returnTo = /** @type {HTMLElement|null} */ (document.activeElement);
		homeUi.composer = true;
	}
	function close() {
		homeUi.composer = false;
		(returnTo && document.contains(returnTo) ? returnTo : fab)?.focus?.();
	}
	// Moving to another screen closes it.
	afterNavigate(() => {
		homeUi.composer = false;
	});

	/** @param {KeyboardEvent} e */
	async function onKey(e) {
		if (e.key === 'Escape' && homeUi.composer) {
			e.preventDefault();
			close();
			return;
		}
		if (hidden || !(e.ctrlKey || e.metaKey) || !e.shiftKey || e.altKey || e.key.toLowerCase() !== 'j') return;
		e.preventDefault();
		if (homeUi.jotShown) {
			await tick();
			/** @type {HTMLTextAreaElement|null} */ (document.querySelector('main .throw textarea'))?.focus();
		} else if (!homeUi.composer) open();
	}
</script>

<svelte:window onkeydown={onKey} />

{#if showButton && !homeUi.composer}
	<button
		type="button"
		class="fab"
		bind:this={fab}
		onclick={open}
		aria-label="Throw it: capture a thought (Ctrl+Shift+J)"
		title="Throw it (Ctrl+Shift+J)"
	>
		<Icon name="throw" size={24} />
	</button>
{/if}

{#if homeUi.composer && !hidden}
	<button type="button" class="scrim" aria-label="Close Throw it" tabindex="-1" onclick={close}></button>
	<div class="sheet" role="dialog" aria-modal="true" aria-label="Throw it">
		<div class="head">
			<strong>Throw it</strong>
			<button type="button" class="done" onclick={close}>Done</button>
		</div>
		<ThrowIt autofocus />
	</div>
{/if}

<style>
	.fab {
		position: fixed;
		right: max(16px, env(safe-area-inset-right, 0px));
		bottom: calc(var(--nav, 96px) + 14px + env(safe-area-inset-bottom, 0px));
		z-index: 40;
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 50%;
		background: var(--gloss), linear-gradient(135deg, #4b8dd3 0%, #2f6aa8 50%, #204d7b 100%);
		color: #ffffff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.6),
			0 14px 28px -10px rgba(16, 40, 80, 0.9);
		cursor: pointer;
	}
	.fab:focus-visible {
		outline: 3px solid #ffffff;
		outline-offset: 3px;
	}
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 80;
		border: 0;
		padding: 0;
		background: rgba(14, 8, 48, 0.45);
		cursor: default;
	}
	.sheet {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 81;
		max-height: 88dvh;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px var(--shell-gutter, 16px) calc(16px + env(safe-area-inset-bottom, 0px));
		border-radius: 20px 20px 0 0;
		background: #fcfbff;
		color: var(--ink);
		box-shadow: 0 -20px 50px -20px rgba(10, 6, 40, 0.7);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.head strong {
		font-family: var(--font-display);
		font-size: 17px;
	}
	.done {
		min-height: 40px;
		padding: 0 16px;
		border: 0;
		border-radius: 10px;
		background: #efecf8;
		font: inherit;
		font-weight: 800;
		color: var(--ink);
		cursor: pointer;
	}
	.done:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
	@media (min-width: 48rem) {
		.fab {
			bottom: 28px;
			right: 28px;
		}
		.sheet {
			left: 50%;
			right: auto;
			top: 18vh;
			bottom: auto;
			width: min(36rem, calc(100vw - 48px));
			transform: translateX(-50%);
			border-radius: 18px;
		}
	}
</style>
