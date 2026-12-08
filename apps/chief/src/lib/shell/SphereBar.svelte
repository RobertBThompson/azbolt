<script>
	/**
	 * F0 Shell — the sphere bar. In v2 this was small grey text: the least
	 * prominent element on screen carrying the most consequential fact on
	 * it. Which sphere you are in decides what a jot means, and deciding
	 * between spheres is the Chief's central dilemma, so it claims the top
	 * band of every screen plus the leading slot in the app bar, in three
	 * redundant channels.
	 */
	import { SPHERES, sphereOf } from '$lib/spheres.js';
	import { setSphere, shell, status } from '$lib/state.svelte.js';
	import { sphereBranches } from '$lib/plans.js';
	import Icon from '$lib/kit/Icon.svelte';
	import { tick } from 'svelte';

	/**
	 * `plain` is for screens before sign-in: the mark and the app's name,
	 * with no sphere switcher or account button, because neither does
	 * anything yet (audit M6). When the screen shows a labelled back link
	 * under the bar, the round back button is left off so there is one
	 * way back, not two (L4).
	 *
	 * On a main screen (`nav`) the right-hand button opens the Menu; on a
	 * screen deeper in, where the bottom bar is hidden, it goes Home, so
	 * home is always one tap away (Robert, 5 Dec 2026).
	 * @type {{ search?: boolean, back?: string|null, backLabel?: string, plain?: boolean, nav?: boolean }}
	 */
	let { search = false, back = null, backLabel = '', plain = false, nav = true } = $props();
	const roundBack = $derived(!!back && !backLabel);
	// Any sphere key, the Chief's own included; 'all' means no sphere is selected.
	const sphere = $derived(shell.sphere === 'all' ? SPHERES.all : sphereOf(shell.sphere));
	const focused = $derived(shell.sphere !== 'all');

	/*
	 * The quick switch (Robert, 8 Dec 2026): picking a sphere changes the
	 * focus here, on the screen you are on, and nothing else. Setting
	 * overlaps, adding and deleting spheres stay on the full page, linked
	 * at the foot of the list.
	 */
	let open = $state(false);
	/** @type {HTMLButtonElement|undefined} */
	let opener = $state();
	/** @type {HTMLDivElement|undefined} */
	let panel = $state();
	/** The spheres in order, each child after its parent and indented. */
	const flat = $derived.by(() => {
		/** @type {{ key: string, depth: number }[]} */
		const out = [];
		/** @param {{ key: string, children: any[] }} n @param {number} d */
		const walk = (n, d) => {
			out.push({ key: n.key, depth: d });
			for (const c of n.children) walk(c, d + 1);
		};
		for (const n of sphereBranches(shell.spheres, shell.sphereParents)) walk(n, 0);
		return out;
	});

	async function show() {
		open = true;
		await tick();
		/** @type {HTMLElement|null|undefined} */ (panel?.querySelector('[aria-checked="true"]') ?? panel?.querySelector('button'))?.focus();
	}
	function hide() {
		open = false;
		opener?.focus();
	}
	/** @param {string} key */
	function pick(key) {
		setSphere(key);
		hide();
	}
	/** @param {KeyboardEvent} e */
	function onKey(e) {
		if (!open) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			hide();
			return;
		}
		if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
		const items = [...(panel?.querySelectorAll('button.pick') ?? [])];
		const at = items.indexOf(/** @type {any} */ (document.activeElement));
		const next = items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
		/** @type {HTMLElement|undefined} */ (next)?.focus();
		e.preventDefault();
	}
</script>

<svelte:window onkeydown={onKey} />

<div class="band" style="background:{sphere.swatch}"></div>

<header>
	{#if roundBack}
		<a class="act back" href={back} aria-label="Back"><span aria-hidden="true">‹</span></a>
	{/if}
	{#if plain}
		<span class="sph">
			<span class="mark"><img src="/logo.png" alt="" width="24" height="24" /></span>
			<span class="name all">Chief</span>
		</span>
	{:else}
		<!-- The mark and the caret are one control, so the logo that looks
		     tappable is (audit M7). It opens the quick switch in place. -->
		<button
			type="button"
			class="sph"
			bind:this={opener}
			aria-haspopup="true"
			aria-expanded={open}
			aria-label="Switch sphere, currently {sphere.name}"
			onclick={() => (open ? hide() : show())}
		>
			{#if !roundBack}
				<span class="mark"><img src="/logo.png" alt="" width="24" height="24" /></span>
			{/if}
			<span class="name" class:all={!focused}>{sphere.name}</span>
			<span class="caret" class:up={open} aria-hidden="true"></span>
		</button>
		{#if open}
			<button type="button" class="scrim" aria-label="Close the sphere list" tabindex="-1" onclick={hide}></button>
			<div class="picker" bind:this={panel} role="dialog" aria-label="Switch sphere">
				<div role="radiogroup" aria-label="Spheres">
					<button type="button" class="pick" role="radio" aria-checked={shell.sphere === 'all'} onclick={() => pick('all')}>
						<span class="sw all-sw" aria-hidden="true"></span>
						<span class="pt">All spheres</span>
						{#if shell.sphere === 'all'}<span class="tick" aria-hidden="true">✓</span>{/if}
					</button>
					{#each flat as s (s.key)}
						<button
							type="button"
							class="pick"
							role="radio"
							aria-checked={shell.sphere === s.key}
							style="padding-left:{14 + s.depth * 18}px"
							onclick={() => pick(s.key)}
						>
							<span class="sw" style="background:{sphereOf(s.key).swatch}" aria-hidden="true"></span>
							<span class="pt">{sphereOf(s.key).name}</span>
							{#if shell.sphere === s.key}<span class="tick" aria-hidden="true">✓</span>{/if}
						</button>
					{/each}
				</div>
				<a class="manage" href="/sphere/switch" onclick={() => (open = false)}>Manage spheres and overlaps ›</a>
			</div>
		{/if}
	{/if}
	<span class="spacer"></span>
	{#if !plain}
		<!-- Search is still a mock with made-up results: not offered on real records. -->
		{#if search && status.source !== 'live'}
			<a class="act" href="/search" aria-label="Search"><Icon name="search" size={19} /></a>
		{/if}
		{#if nav}
			<a class="act avatar" href="/menu" aria-label="Menu">
				<Icon name="menu" size={21} />
			</a>
		{:else}
			<a class="act avatar" href="/" aria-label="Home">
				<Icon name="today" size={20} />
			</a>
		{/if}
	{/if}
</header>

<style>
	.band {
		height: var(--band);
		/* On the field the band was a hard stripe with a shadow under it,
		   which read as a browser artifact rather than the sphere marker.
		   It keeps its colour but fades into the field at its lower edge. */
		opacity: 0.9;
		-webkit-mask-image: linear-gradient(180deg, #000 0 45%, transparent 100%);
		mask-image: linear-gradient(180deg, #000 0 45%, transparent 100%);
		flex: none;
	}
	header {
		position: relative;
		min-height: var(--appbar);
		flex: none;
		display: flex;
		align-items: center;
		gap: 10px;
		/* The band and the row were touching, which read as one thick
		   stripe rather than a sphere marker above a toolbar. */
		padding: 12px calc(var(--shell-gutter) - 1px) 2px;
		background: transparent;
	}
	.sph {
		font-family: inherit;
		text-decoration: none;
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
		min-height: var(--tap-min, 44px);
		background: none;
		border: 0;
		padding: 4px 0;
		cursor: pointer;
	}
	/* The mark is wine and blue, and the masthead is now indigo: on its
	   own it sank into the field. It sits on a small lit disc, the same
	   one it has in the nav, so it is the same object in both places. */
	.mark {
		width: 36px;
		height: 36px;
		flex: none;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 34% 24%, #ffffff 0%, #f3f0ff 58%, #dcd5f6 100%);
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 -5px 8px -5px rgba(86, 66, 170, 0.45),
			0 0 0 1px rgba(255, 255, 255, 0.55),
			0 6px 16px -6px rgba(14, 8, 70, 0.7);
	}
	.mark img {
		display: block;
		width: 24px;
		height: 24px;
	}
	/* The sphere name is the masthead of the screen. Heavy caps, tracked
	   a little, so it is the first thing read at the top of every page. */
	.name {
		font-family: var(--font-display);
		font-size: 23px;
		font-weight: 800;
		line-height: 1.1;
		letter-spacing: 0.035em;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	/* "All spheres" is a name, not a sphere's masthead: lighter and not in caps. */
	.name.all {
		font-size: 19px;
		font-weight: 700;
		letter-spacing: 0.01em;
	}
	/* Drawn rather than typed: a text caret came out a different size
	   and weight in every face. */
	.caret {
		flex: none;
		width: 0;
		height: 0;
		margin-top: 3px;
		border-left: 6px solid transparent;
		border-right: 6px solid transparent;
		border-top: 7px solid var(--on-field);
		border-radius: 2px;
		opacity: 0.9;
	}
	.caret.up {
		transform: rotate(180deg);
	}
	.spacer {
		flex: 1;
	}
	/* The quick switch: a light sheet under the sphere name, over the
	   screen, never a trip to another page. */
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 70;
		border: 0;
		padding: 0;
		background: rgba(18, 10, 60, 0.28);
		cursor: default;
	}
	.picker {
		position: absolute;
		top: calc(100% + 6px);
		left: calc(var(--shell-gutter) - 4px);
		z-index: 71;
		width: min(340px, calc(100vw - 2 * var(--shell-gutter)));
		max-height: min(70dvh, 560px);
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 6px;
		border-radius: 18px;
		background: #ffffff;
		box-shadow:
			0 0 0 1px rgba(86, 66, 170, 0.14),
			0 22px 48px -14px rgba(18, 10, 70, 0.55);
	}
	.picker [role='radiogroup'] {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		width: 100%;
		padding: 6px 14px;
		border: 0;
		border-radius: 12px;
		background: transparent;
		font-family: inherit;
		font-size: 16px;
		font-weight: 600;
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}
	.pick:hover,
	.pick:focus-visible {
		background: #f2effc;
		outline: none;
	}
	.pick[aria-checked='true'] {
		background: #ebe6fb;
		font-weight: 800;
	}
	.sw {
		flex: none;
		width: 14px;
		height: 14px;
		border-radius: 50%;
		box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.12);
	}
	.all-sw {
		background: conic-gradient(#8a2c43, #c9a27e, #3f6fae, #6c5bd0, #8a2c43);
	}
	.pt {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tick {
		flex: none;
		font-weight: 800;
		color: var(--tone-cool);
	}
	.manage {
		display: flex;
		align-items: center;
		min-height: 44px;
		margin-top: 4px;
		padding: 4px 14px;
		border-top: 1px solid #ece9f5;
		font-size: 14.5px;
		font-weight: 700;
		color: var(--tone-cool);
		text-decoration: none;
	}
	/* Smoke glass: a control on the field, lit along its top edge. */
	.act {
		width: 42px;
		height: 42px;
		flex: none;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background:
			radial-gradient(circle at 32% 22%, rgba(255, 255, 255, 0.38), rgba(255, 255, 255, 0) 60%),
			var(--smoke);
		border: 1px solid var(--smoke-line);
		box-shadow: var(--smoke-shadow);
		color: var(--on-field);
		text-decoration: none;
		backdrop-filter: blur(10px) saturate(1.3);
		-webkit-backdrop-filter: blur(10px) saturate(1.3);
	}
	.act:focus-visible,
	.sph:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 3px;
	}
	.back {
		margin-left: -3px;
		font-size: 30px;
		font-weight: 500;
		line-height: 1;
	}
	.back span {
		/* The glyph's own side bearing sits it right of centre. */
		transform: translate(-1.5px, -2.5px);
	}
	/* The account disc is the brighter of the two: a white ring rather
	   than a hairline, so it reads as a person and not another tool. */
	.avatar {
		border: 0;
		box-shadow:
			inset 0 0 0 2px rgba(255, 255, 255, 0.92),
			inset 0 -8px 14px -10px rgba(10, 6, 60, 0.5),
			0 8px 22px -10px rgba(20, 12, 80, 0.6);
	}

	@media (min-width: 48rem) {
		header {
			width: 100%;
			max-width: var(--shell-width);
			margin-inline: auto;
			padding: 12px var(--shell-gutter) 0;
		}
		.sph {
			min-height: var(--tap-min);
		}
		.act {
			width: 44px;
			height: 44px;
		}
	}
</style>
