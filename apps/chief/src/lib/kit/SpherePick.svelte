<script>
	/**
	 * Which spheres a record belongs to, chosen from the Chief's own.
	 *
	 * More than one is normal: a brother who works in the business is
	 * Family and Business. All spheres is not offered — it is every sphere
	 * at once, so being "in" it says nothing about a record.
	 *
	 * A sphere it is in is filled solid with a tick, not tinted, so it
	 * can be told at a glance which are chosen (Robert, 19 Nov, of the
	 * Now/Soon/Later buttons: "barely highlighted").
	 */
	/** @type {{ picked: string[], onchange: (next: string[]) => void, disabled?: boolean }} */
	let { picked, onchange, disabled = false } = $props();
	import { addSphere, kept, placeable, sphereOf } from '$lib/spheres.svelte.js';

	/*
	 * A sphere that is not there yet is made here, in place, and chosen.
	 * Going off to the Sphere tab to make one lost whatever was being
	 * filled in, and did not come back (Robert, 1 Dec: "After I create a
	 * sphere in People, I should stay in People").
	 */
	let adding = $state(false);
	let fresh = $state('');
	let making = $state(false);
	let fault = $state('');
	async function make() {
		if (!fresh.trim() || making) return;
		making = true;
		fault = '';
		try {
			const id = await addSphere(fresh);
			onchange([...picked, id]);
			fresh = '';
			adding = false;
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
		} finally {
			making = false;
		}
	}

	const offered = $derived([
		...placeable()
			.filter(([k]) => k !== 'all')
			.map(([k]) => k),
		...picked.filter((k) => !placeable().some(([pk]) => pk === k))
	]);

	/** @param {string} key */
	const toggle = (key) =>
		onchange(picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key]);
</script>

{#if offered.length === 0 && !kept()}
	<p class="none">No spheres yet. Sign in to make your own.</p>
{:else}
	<div class="picks">
		{#each offered as key (key)}
			{@const s = sphereOf(key)}
			<button
				type="button"
				class="pick"
				class:on={picked.includes(key)}
				aria-pressed={picked.includes(key)}
				{disabled}
				onclick={() => toggle(key)}
			>
				{#if picked.includes(key)}<span class="tick" aria-hidden="true">✓</span>{:else}<span
						class="sw"
						style="background:{s.swatch}"
					></span>{/if}
				{s.name}
			</button>
		{/each}
		{#if kept() && !disabled}
			{#if adding}
				<span class="new">
					<input
						aria-label="New sphere's name"
						placeholder="New sphere"
						bind:value={fresh}
						onkeydown={(e) => {
							if (e.key === 'Enter') {
								e.preventDefault();
								make();
							}
						}}
					/>
					<button type="button" class="pick on" disabled={!fresh.trim() || making} onclick={make}>
						{making ? 'Adding…' : 'Add'}
					</button>
				</span>
			{:else}
				<button type="button" class="pick more" onclick={() => (adding = true)}>+ New sphere</button
				>
			{/if}
		{/if}
	</div>
	{#if fault}<p class="none">{fault}</p>{/if}
{/if}

<style>
	.new {
		display: inline-flex;
		gap: 6px;
		align-items: center;
	}
	.new input {
		min-height: 44px;
		width: 11em;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: #fff;
		font: inherit;
		font-size: 15px;
	}
	.pick.more {
		border-style: dashed;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		color: var(--ink-3);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.pick.on {
		border-color: var(--tone-cool);
		background:
			var(--gloss, linear-gradient(180deg, rgba(255, 255, 255, 0.28), rgba(255, 255, 255, 0) 55%)),
			linear-gradient(
				135deg,
				color-mix(in srgb, var(--tone-cool) 74%, #ffffff) 0%,
				var(--tone-cool) 100%
			);
		color: #fff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.45),
			0 5px 12px -5px color-mix(in srgb, var(--tone-cool) 70%, transparent);
	}
	.tick {
		font-size: 13px;
		font-weight: 800;
		line-height: 1;
	}
	.pick:disabled {
		opacity: 0.6;
	}
	.sw {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		box-shadow:
			inset 0 1px 1px rgba(255, 255, 255, 0.55),
			0 1px 3px rgba(30, 20, 90, 0.35);
	}
	.none {
		margin: 0;
		padding: 13px 16px;
		border: 1.5px dashed rgba(255, 255, 255, 0.75);
		border-radius: var(--r-sm);
		font-size: 14.5px;
		color: var(--on-field);
		background: rgba(255, 255, 255, 0.14);
	}
</style>
