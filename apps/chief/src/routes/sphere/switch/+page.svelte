<script>
	/**
	 * F0 Shell — SH1 Sphere switcher.
	 *
	 * Opened from the sphere's name at the top of every screen, it does
	 * one thing: choose which sphere to look through. Choosing returns to
	 * the screen you came from, now looking through that sphere. Spheres
	 * are added, changed and branched on the Sphere tab, one tap away at
	 * the foot.
	 *
	 * The list is a tree: each sphere with its branches under it, set in
	 * (Robert, 2 Dec: Family with Kid1–Kid4). Choosing a sphere takes in
	 * its branches; choosing a branch shows that branch alone.
	 *
	 * The list is the Chief's own spheres. It is not a set the app
	 * decides — these are the areas a particular life is divided into,
	 * and two Chiefs will not share them.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Note, Row, SourceNote } from '$lib/kit';
	import { branchesOf, load, placeable, spheres } from '$lib/spheres.svelte.js';
	import { shell, setSphere } from '$lib/state.svelte.js';
	import { afterNavigate, goto } from '$app/navigation';

	$effect(() => {
		if (!spheres.loaded) load();
	});

	/** Where this was opened from, to go back to once a sphere is chosen. */
	let from = $state(/** @type {URL|null} */ (null));
	afterNavigate((nav) => {
		from ??= nav.from?.url ?? null;
	});

	/** @param {string} key */
	function pick(key) {
		setSphere(key);
		if (from && from.pathname !== location.pathname) history.back();
		else goto('/', { replaceState: true });
	}
</script>

<svelte:head><title>Switch sphere · Chief</title></svelte:head>

<Screen back="/">
	{#if spheres.source === 'error'}
		<SourceNote source="error" error={spheres.error} onretry={load} />
	{/if}
	{#each placeable() as [key, sphere] (key)}
		<button
			class="opt"
			style="--depth:{sphere.depth}"
			onclick={() => pick(key)}
			aria-pressed={shell.sphere === key}
		>
			<span class="sw" style="background:{sphere.swatch}"></span>
			<span class="body">
				<span class="t">{sphere.name}</span>
				{#if sphere.blurb || branchesOf(key).length}<span class="m"
						>{[
							sphere.blurb,
							branchesOf(key).length
								? `With ${branchesOf(key)
										.map(([, b]) => b.label)
										.join(', ')}`
								: ''
						]
							.filter(Boolean)
							.join(' · ')}</span
					>{/if}
			</span>
			{#if shell.sphere === key}<span class="tick" aria-hidden="true">✓</span>{/if}
		</button>
	{/each}

	<Row
		title="Your spheres"
		meta="Add a sphere, change one, or branch one"
		href="/sphere"
		icon="sphere"
		hue="blue"
		trailing="›"
	/>

	<Note>
		Looking through a sphere shows what its people and organizations have going on, its branches
		included. An organization in two spheres shows in both. All spheres shows everything.
	</Note>
</Screen>

<style>
	.opt {
		margin-left: calc(var(--depth, 0) * 22px);
		width: calc(100% - var(--depth, 0) * 22px);
		min-height: 58px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-sm);
		background: var(--glass);
		display: flex;
		align-items: center;
		gap: 13px;
		padding: 10px 16px;
		text-align: left;
		font-family: inherit;
		box-shadow: var(--glass-shadow);
		cursor: pointer;
	}
	.opt[aria-pressed='true'] {
		border-color: var(--glass-line);
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 0 0 2px var(--ink-3),
			0 0 0 3px rgba(255, 255, 255, 0.45),
			0 12px 26px -10px rgba(30, 20, 90, 0.5);
	}
	.sw {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		flex: none;
		box-shadow:
			inset 0 1px 1px rgba(255, 255, 255, 0.55),
			0 2px 5px rgba(30, 20, 90, 0.4);
	}
	.body {
		flex: 1;
		min-width: 0;
	}
	.t {
		display: block;
		font-family: var(--font-label);
		font-size: 14.5px;
		font-weight: 800;
		letter-spacing: 0.1em;
		color: var(--ink);
	}
	.m {
		display: block;
		font-size: 14.5px;
		color: var(--ink-3);
		margin-top: 3px;
	}
	.tick {
		font-weight: 800;
		font-size: 18px;
		color: var(--ink-2);
	}
</style>
