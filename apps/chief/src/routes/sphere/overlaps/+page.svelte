<script>
	/**
	 * How the spheres overlap: by half, by a quarter, or not at all, for
	 * each pair (decision 10). A setting on the spheres, kept on its own
	 * screen so the Sphere tab reads as the spheres themselves.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Blank, Note, SectionHead, SourceNote } from '$lib/kit';
	import { overlap } from '$lib/focus.js';
	import { kept, load, overlaps, placeable, setOverlap, sphereOf } from '$lib/spheres.svelte.js';

	let busy = $state(false);
	let fault = $state('');

	/** None, a quarter, a half — in the order the choice is offered. */
	const SHARES = /** @type {[number, string][]} */ ([
		[0, 'None'],
		[25, '25%'],
		[50, '50%']
	]);

	/** Every pair of spheres once, All spheres left out: it is all of them. */
	const pairs = $derived.by(() => {
		const keys = placeable()
			.map(([k]) => k)
			.filter((k) => k !== 'all');
		/** @type {[string, string][]} */
		const out = [];
		for (let i = 0; i < keys.length; i++)
			for (let j = i + 1; j < keys.length; j++) out.push([keys[i], keys[j]]);
		return out;
	});
	/** @param {string} a @param {string} b */
	const shareOf = (a, b) => overlap(a, b, overlaps.map);

	/** @param {string} a @param {string} b @param {number} share */
	async function set(a, b, share) {
		busy = true;
		fault = '';
		try {
			await setOverlap(a, b, share);
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>How spheres overlap · Chief</title></svelte:head>

<Screen back="/sphere">
	<SectionHead label="How they overlap" count={pairs.filter(([a, b]) => shareOf(a, b)).length} />
	{#if overlaps.error}
		<SourceNote source="error" error={overlaps.error} onretry={load} />
	{/if}
	{#each pairs as [a, b] (a + b)}
		<div class="pair">
			<span class="names">
				<span class="sw" style="background:{sphereOf(a).swatch}"></span>
				{sphereOf(a).name}
				<span class="amp">and</span>
				<span class="sw" style="background:{sphereOf(b).swatch}"></span>
				{sphereOf(b).name}
			</span>
			<span
				class="choice"
				role="group"
				aria-label="How much {sphereOf(a).name} and {sphereOf(b).name} overlap"
			>
				{#each SHARES as [share, word] (share)}
					<button
						type="button"
						class:on={shareOf(a, b) === share}
						aria-pressed={shareOf(a, b) === share}
						disabled={busy || !kept()}
						onclick={() => set(a, b, share)}
					>
						{word}
					</button>
				{/each}
			</span>
		</div>
	{:else}
		<Blank>Overlaps are set between two spheres. Add a second sphere first.</Blank>
	{/each}
	{#if fault}<Blank>{fault}</Blank>{/if}
	{#if !kept()}
		<p class="why">Sign in to set your own. These belong to the stand-ins.</p>
	{/if}

	<Note>
		Spheres overlap and compete for the same hours: that is the point of naming them, not a problem
		to fix. Looking through a sphere, what is in it stands forward, what is in a sphere it overlaps
		is set back (more by a quarter than by half), and the rest is out of view.
	</Note>
</Screen>

<style>
	.why {
		margin: -4px 4px 0;
		font-size: 14px;
		color: var(--label-ink, rgba(255, 255, 255, 0.86));
	}
	.pair {
		display: flex;
		flex-direction: column;
		gap: 9px;
		padding: 12px 14px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-sm);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
	}
	.names {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		color: var(--ink);
	}
	.names .sw {
		width: 10px;
		height: 10px;
	}
	.amp {
		font-family: var(--font-body, inherit);
		font-weight: 400;
		letter-spacing: 0;
		color: var(--ink-3);
	}
	.choice {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.choice button {
		min-height: var(--tap-min);
		border: 1px solid var(--glass-line);
		border-radius: 999px;
		background: var(--card);
		font-family: var(--font-display);
		font-size: 15px;
		font-weight: 600;
		color: var(--ink-3);
		cursor: pointer;
	}
	.choice button.on {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff;
	}
	.choice button:disabled {
		cursor: default;
		opacity: 0.75;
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
</style>
