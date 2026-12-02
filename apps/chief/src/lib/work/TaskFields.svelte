<script>
	/**
	 * What is kept about a task. One set of fields for adding and
	 * editing, so the two cannot ask for different things.
	 *
	 * Only the task itself is required. When, what it is for and what it
	 * is waiting on can all be left for later.
	 *
	 * A task may name the asset it works on, how big it is, and what it
	 * should add in dollars (Robert, 19 Nov). Those three are what rank it
	 * on the Asset tab, among the quick wins or by what it gives for the
	 * effort. The gain is typed in dollars and kept in cents.
	 *
	 * Adding (`brief`) is UX Level 2 (Robert, "UX Levels", 2 Dec): the
	 * task, when (Now, Soon or Later), the endeavor it is part of, and who
	 * is doing it. An asset shows only when the screen it was added from
	 * already named one. Due date, the asset, effort, gain, waiting on and
	 * notes are Level 3, on the task's own page.
	 *
	 * Owner and doer (stakes and sight, step 2): the task belongs to its
	 * endeavor's organization, and is done by you unless another
	 * organization is named, Child2 doing a chore for Household Group.
	 * Left with no endeavor, it goes under the owner's General endeavor,
	 * made then if need be: `general` says whose, for the empty choice.
	 *
	 * What it adds (step 5): for an asset counted at a rate, the gain is
	 * asked in its own unit ("Adds, in tokens") and kept in dollars too,
	 * at the rate, so the work still ranks by what it gives. Once the
	 * task is done, that is what rises on the asset, with the Chief's OK.
	 */
	/**
	 * @type {{
	 *   value: {
	 *     name: string, state: string, endeavor: string, due: string, waiting: string, notes: string,
	 *     asset: string, effort: string, gain: number, doneBy?: string, gainCount?: number
	 *   },
	 *   brief?: boolean,
	 *   general?: string
	 * }}
	 */
	let { value = $bindable(), brief = false, general = 'yours' } = $props();
	import { Field, Note, Select } from '$lib/kit';
	import { ASSETS, FOCUS_QUESTION, money, stateOf } from '$lib/assets.js';
	import { readAmount } from '$lib/amount.js';
	import { EFFORTS, TASK_STATES } from '$lib/work.js';
	import { isRated, plural, rateLine, readCount, worthOf } from '$lib/counts.js';
	import { work, orgOf } from '$lib/work.svelte.js';

	const endeavors = $derived(
		work.endeavors
			.filter((e) => e.stage !== 'Done' || e.id === value.endeavor)
			.map((e) => ({
				value: e.id,
				label: `${e.name} · ${orgOf(e.organization)?.name ?? 'no organization'}`
			}))
	);

	/* Who can do it: you, the empty choice, then everyone else by name. */
	const doers = $derived(
		work.orgs
			.filter((o) => !o.self)
			.sort((a, b) => a.name.localeCompare(b.name))
			.map((o) => ({ value: o.id, label: o.name }))
	);

	/* Assets still held, and the one already named even if it has since been let go. */
	const assets = Object.entries(ASSETS)
		.filter(([id, a]) => stateOf(a) !== 'Done' || id === value.asset)
		.map(([id, a]) => ({ value: id, label: a.name }))
		.sort((x, y) => x.label.localeCompare(y.label));

	// svelte-ignore state_referenced_locally
	let gainText = $state(value.gain ? String(value.gain / 100) : '');
	const badGain = $derived(gainText.trim() !== '' && readAmount(gainText) === null);
	/** @param {string} text */
	function setGain(text) {
		gainText = text;
		const n = readAmount(text);
		value.gain = n === null ? 0 : Math.round(n * 100);
	}

	/* The asset it works on, when it is counted at a rate. */
	const counted = $derived.by(() => {
		const a = value.asset ? ASSETS[value.asset] : null;
		return a && isRated(a) ? a : null;
	});
	// svelte-ignore state_referenced_locally
	let countText = $state(value.gainCount ? String(value.gainCount) : '');
	const badCount = $derived(countText.trim() !== '' && readCount(countText) === null);
	/** @param {string} text */
	function setCount(text) {
		countText = text;
		const n = readCount(text) ?? 0;
		value.gainCount = n;
		if (counted) value.gain = worthOf(n, counted.rate ?? 0);
	}
</script>

<Field label="Task" placeholder="What needs to happen" bind:value={value.name} required />
<Select
	label={FOCUS_QUESTION}
	options={brief ? TASK_STATES.filter((s) => s !== 'Done') : TASK_STATES}
	bind:value={value.state}
/>
<Select
	label="Endeavor"
	options={endeavors}
	bind:value={value.endeavor}
	placeholder="General, {general}"
/>
<Select
	label="Done by"
	options={doers}
	bind:value={() => value.doneBy ?? '', (v) => (value.doneBy = v)}
	placeholder="You"
/>
{#if !brief || value.asset}
	<Select
		label="Asset it works on"
		options={assets}
		bind:value={value.asset}
		placeholder={assets.length ? 'None' : 'No assets yet'}
	/>
{/if}
{#if !brief || value.asset}
	<Select label="Effort" options={EFFORTS} bind:value={value.effort} placeholder="Not sized yet" />
	{#if counted}
		<Field
			label="Adds, in {plural(counted.countUnit ?? '', 2)}"
			placeholder="How many it adds, like 1"
			bind:value={() => countText, setCount}
		/>
		{#if badCount}
			<Note>That is not a count. Type a number, like 1 or 0.5.</Note>
		{:else if value.gainCount}
			<p class="hint">
				At {rateLine(counted.rate ?? 0, counted.countUnit ?? '')}, that is {money(value.gain)}. It
				is added to {counted.name} when the task is done and you say so.
			</p>
		{/if}
	{:else}
		<Field
			label="Gain, in dollars"
			placeholder="What it should add, roughly"
			bind:value={() => gainText, setGain}
		/>
		{#if badGain}<Note>That is not an amount. Type a number, like 1200.</Note>{/if}
	{/if}
{/if}
{#if !brief}
	<Field label="Due" type="date" bind:value={value.due} />
	<Field label="Waiting on" placeholder="Nobody: leave empty" bind:value={value.waiting} />
	<Field label="Notes" bind:value={value.notes} lines={3} />
{/if}

<style>
	.hint {
		margin: -4px 2px 0;
		font-size: 14px;
		line-height: 1.4;
		color: var(--on-field-2);
	}
</style>
