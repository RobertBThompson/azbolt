<script>
	/**
	 * The terms of one placement rule: the word or phrase to look for, and
	 * where a jot that says it goes — an organization, and any people and
	 * assets (decision 28). Used to make a rule and to change one.
	 */
	import { Field, SectionHead } from '$lib/kit';
	import { activeAssets, currentBook } from '$lib/assets.js';
	import { work } from '$lib/state.svelte.js';

	/** @type {{ keyword?: string, org?: string, people?: string[], assets?: string[] }} */
	let { keyword = $bindable(''), org = $bindable(''), people = $bindable([]), assets = $bindable([]) } = $props();

	const ORGS = /** @type {Record<string, { name: string }>} */ (currentBook().orgs);
	const ASSETS = activeAssets();

	/** @param {string[]} list @param {string} key */
	const toggle = (list, key) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]);
</script>

<Field label="When a jot says" placeholder="A word or phrase, e.g. rugby" bind:value={keyword} />

<SectionHead label="It goes to" t="warm" />
<div class="grid">
	{#each Object.entries(ORGS) as [key, o] (key)}
		<button type="button" class="pick" class:on={org === key} aria-pressed={org === key} onclick={() => (org = org === key ? '' : key)}>
			{o.name}
		</button>
	{/each}
</div>

{#if Object.keys(work.people).length}
	<SectionHead label="With these people" t="cool" />
	<div class="grid">
		{#each Object.entries(work.people) as [key, p] (key)}
			<button type="button" class="pick" class:on={people.includes(key)} aria-pressed={people.includes(key)} onclick={() => (people = toggle(people, key))}>
				{p.name}
			</button>
		{/each}
	</div>
{/if}

{#if ASSETS.length}
	<SectionHead label="And these assets" t="cool" />
	<div class="grid">
		{#each ASSETS as a (a.id)}
			<button type="button" class="pick" class:on={assets.includes(a.id)} aria-pressed={assets.includes(a.id)} onclick={() => (assets = toggle(assets, a.id))}>
				{a.name}
			</button>
		{/each}
	</div>
{/if}

<style>
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 9px;
	}
	.pick {
		min-height: var(--tap-min);
		padding: 0 16px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: inherit;
		font-size: 16px;
		color: var(--ink-2);
		cursor: pointer;
		font-weight: 500;
		white-space: nowrap;
	}
	/* Selected carries a filled background and a heavier border, so it
	   survives being read without colour. */
	.pick.on {
		border-color: color-mix(in srgb, var(--tone-clay) 60%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-clay-tint) 100%);
		color: var(--ink);
		font-weight: 700;
		box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--tone-clay) 60%, transparent);
	}
</style>
