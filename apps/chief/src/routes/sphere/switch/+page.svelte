<script>
	/**
	 * F0 Shell — SH1 Sphere switcher.
	 *
	 * The switcher states the consequence of switching, not just the list
	 * of options. This is the sheet every branch opens; no branch renders
	 * its own.
	 *
	 * The list is the Chief's own spheres. It is not a set the app
	 * decides — these are the areas a particular life is divided into,
	 * and two Chiefs will not share them.
	 *
	 * Under a focus the Chief also says how close every other sphere is to
	 * it: 50%, 25% or none (decision 10). A pair works both ways. Close
	 * spheres show dimmer and smaller in that focus; spheres with no
	 * overlap are hidden there. All life shows everything equally.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note } from '$lib/kit';
	import { sphereBranches } from '$lib/plans.js';
	import { SPHERES, sphereOf } from '$lib/spheres.js';
	import { setSphere, shell, status } from '$lib/state.svelte.js';
	import { LEVELS, neighbours } from '$lib/focus.js';
	import { addSphere, addStarterSpheres, savePair } from '$lib/live.js';

	// The Chief's own spheres once signed in (records), the usual seven otherwise.
	const keys = $derived(shell.spheres);
	const branches = $derived(sphereBranches(keys, shell.sphereParents));
	let newName = $state('');
	let busy = $state(false);

	async function add() {
		if (!newName.trim() || busy) return;
		busy = true;
		if (await addSphere(newName)) newName = '';
		busy = false;
	}
	async function starter() {
		busy = true;
		await addStarterSpheres();
		busy = false;
	}
	// Listed in a fixed order, so a row does not jump when its level changes.
	const near = $derived(
		shell.sphere === 'all'
			? []
			: neighbours(shell.sphere, keys, shell.overlaps).sort(
					(x, y) => keys.indexOf(x.key) - keys.indexOf(y.key)
				)
	);

	/** @param {string} other @param {number} level */
	function setLevel(other, level) {
		// Shown at once; stored as the pair's one row when signed in.
		savePair(shell.sphere, other, level);
	}

	/** @type {Record<string, string>} */
	const BLURBS = {
		all: 'Every sphere at once — and the default',
		family: 'The household as a whole',
		spouse: 'The two of you',
		children: 'Each of them, and all of them',
		church: 'Callings, service, congregation',
		career: 'Your own work and standing',
		business: 'What you own and run',
		hobby: 'Time that answers to nobody'
	};

	/** Switching is a change of focus and nothing more (Robert, 8 Dec 2026): it stays here. @param {string} key */
	function pick(key) {
		setSphere(key);
	}
</script>

<svelte:head><title>Sphere · Chief</title></svelte:head>

	{#snippet opt(/** @type {string} */ key, /** @type {boolean} */ nested)}
		<button class="opt" class:sub={nested} onclick={() => pick(key)} aria-pressed={shell.sphere === key}>
			<span class="sw" style="background:{sphereOf(key).swatch}"></span>
			<span class="body">
				<span class="t">{sphereOf(key).name}</span>
				{#if BLURBS[key]}<span class="m">{BLURBS[key]}</span>{/if}
			</span>
			{#if shell.sphere === key}<span class="tick" aria-hidden="true">✓</span>{/if}
		</button>
	{/snippet}

	{#snippet branch(/** @type {{ key: string, children: any[] }} */ node, /** @type {boolean} */ nested)}
		<li class="node" class:child={nested}>
			{@render opt(node.key, nested)}
			{#if node.children.length}
				<ul class="kids">
					{#each node.children as sub (sub.key)}
						{@render branch(sub, true)}
					{/each}
				</ul>
			{/if}
		</li>
	{/snippet}

<Screen back="/sphere" nav={false}>
	<Banner
		title="You are writing into"
		meta="Records you create land in the sphere you pick here."
	/>

	{@render opt('all', false)}

	<ul class="tree">
		{#each branches as node (node.key)}
			{@render branch(node, false)}
		{/each}
	</ul>

	{#if near.length}
		<h2 class="near-h">How close is each sphere to {sphereOf(shell.sphere).name}?</h2>
		{#each near as n (n.key)}
			<div class="near">
				<span class="sw" style="background:{sphereOf(n.key).swatch}"></span>
				<span class="t">{sphereOf(n.key).name}</span>
				<span class="levels" role="group" aria-label="Overlap with {sphereOf(n.key).name}">
					{#each LEVELS as l (l)}
						<button
							type="button"
							aria-pressed={n.overlap === l}
							onclick={() => setLevel(n.key, l)}>{l ? `${l}%` : 'None'}</button
						>
					{/each}
				</span>
			</div>
		{/each}
	{/if}

	{#if status.source === 'live'}
		<Note>To remove a sphere, use Delete a sphere. It is separate from switching, and shows what still uses it first.</Note>
		{#if keys.length === 0}
			<Note>Your account has no spheres yet. Start with the usual seven, or add your own.</Note>
			<Btn primary={false} label="Add the usual seven" onclick={starter} disabled={busy} />
		{/if}
		<form
			class="add"
			onsubmit={(e) => {
				e.preventDefault();
				add();
			}}
		>
			<Field label="New sphere" placeholder="For example: Australian Rugby" bind:value={newName} />
			<Btn primary={false} type="submit" label="Add sphere" disabled={busy || !newName.trim()} />
		</form>
		{#if keys.length}
			<!-- Any sphere can go, the usual seven included (decision 24). -->
			<Btn href="/sphere/delete" primary={false} danger label="Delete a sphere" />
		{/if}
	{/if}
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}

	<Note>
		Spheres overlap and compete for the same hours — that is the point of naming them, not a problem
		to fix. Close spheres show dimmer beside the one in focus; ones with no overlap step out of the
		way until you switch. All spheres shows all of it.
	</Note>
</Screen>

<style>
	.opt {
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
		width: 100%;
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

	.tree,
	.kids {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.tree {
		gap: 8px;
	}
	.node {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.node.child {
		position: relative;
		padding-left: 22px;
	}
	.node.child::before {
		content: '';
		position: absolute;
		left: 8px;
		top: -6px;
		width: 2px;
		height: calc(100% + 6px);
		border-radius: 1px;
		background: rgba(255, 255, 255, 0.42);
	}
	.node.child:last-child::before {
		height: 32px;
	}
	.node.child::after {
		content: '';
		position: absolute;
		left: 8px;
		top: 28px;
		width: 14px;
		height: 2px;
		border-radius: 1px;
		background: rgba(255, 255, 255, 0.42);
	}
	.opt.sub {
		min-height: 52px;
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
	.add {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.near-h {
		margin: 10px 2px 0;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 800;
		letter-spacing: 0.08em;
		color: var(--on-field);
	}
	.near {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 52px;
		padding: 6px 12px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-sm);
		background: var(--glass);
	}
	.near .t {
		flex: 1;
		min-width: 0;
		font-size: 13.5px;
	}
	.near .sw {
		width: 12px;
		height: 12px;
	}
	.levels {
		display: flex;
		gap: 4px;
	}
	.levels button {
		min-width: 52px;
		min-height: 36px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: transparent;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-3);
		cursor: pointer;
	}
	.levels button[aria-pressed='true'] {
		background: var(--thumb);
		color: var(--thumb-ink);
		box-shadow: var(--thumb-shadow);
	}
	.tick {
		font-weight: 800;
		font-size: 18px;
		color: var(--ink-2);
	}
</style>
