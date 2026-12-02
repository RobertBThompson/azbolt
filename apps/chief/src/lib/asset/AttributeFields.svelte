<script>
	/**
	 * The technical attributes of an asset — the columns the assets table
	 * actually has: rights, period, tangibility, liquidity, inventory,
	 * quantity and notes.
	 *
	 * Every one is optional. The either/or attributes are shown as every
	 * answer side by side rather than as switches, because "not liquid"
	 * is an answer and an unlabelled off-switch is not.
	 *
	 * Liquidity has a third answer (stakes and sight, step 4): Never
	 * cashed, for what is worth something but is never sold or spent,
	 * such as goodwill. An asset counted in its own unit has its count
	 * changed with its value, so Quantity is not asked here.
	 *
	 * Shared by the second step of adding an asset and by editing one, so
	 * the two cannot ask for different things.
	 */
	import { Select, Field, Seg, SectionHead } from '$lib/kit';
	import { plural } from '$lib/counts.js';

	/**
	 * @type {{
	 *   rights?: string, period?: string, quantity?: string, notes?: string,
	 *   tangible?: number, liquid?: number, inventory?: number,
	 *   counted?: string
	 * }}  `liquid`: 0 Liquid, 1 Not liquid, 2 Never cashed. `counted`: the
	 *   unit it is counted in, if it is.
	 */
	let {
		rights = $bindable(''),
		period = $bindable(''),
		quantity = $bindable('1'),
		notes = $bindable(''),
		tangible = $bindable(0),
		liquid = $bindable(1),
		inventory = $bindable(1),
		counted = ''
	} = $props();

	const RIGHTS = ['Owned', 'Licensed', 'Leased', 'Contracted', 'Held in trust', 'Borrowed'];
</script>

<Select
	label="Rights"
	options={RIGHTS}
	bind:value={rights}
	placeholder="Owned, licensed, leased…"
/>
<Field label="Period" placeholder="Start and end, if relevant" bind:value={period} />
{#if counted}
	<p class="hint">It is counted in {plural(counted, 2)}; its count is changed under Value.</p>
{:else}
	<Field label="Quantity" placeholder="1" bind:value={quantity} />
{/if}

<SectionHead label="Tangibility" t="warm" />
<Seg t="warm" a="Tangible" b="Intangible" bind:active={tangible} />
<SectionHead label="Liquidity" t="warm" />
<Seg t="warm" items={['Liquid', 'Not liquid', 'Never cashed']} bind:active={liquid} />
{#if liquid === 2}
	<p class="hint">
		Worth something, but never sold or spent, like goodwill. It counts in Value, and the Value ·
		Owed · Equity widget says how much of Value is like this.
	</p>
{/if}
<SectionHead label="Inventory" t="warm" />
<Seg t="warm" a="Inventory" b="Not inventory" bind:active={inventory} />

<Field label="Notes" placeholder="Anything worth knowing later" lines={3} bind:value={notes} />

<style>
	.hint {
		margin: -4px 2px 0;
		font-size: 14px;
		line-height: 1.4;
		color: var(--on-field-2);
	}
</style>
