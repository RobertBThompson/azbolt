<script>
	/**
	 * A business plan, by level (Robert, "UX Levels", 2 Dec).
	 *
	 * - Level 2, the two points: its title and purpose, the headline.
	 * - Level 3, "Build it out": the usual sections, written in the plan.
	 *   None is shown until it has words; until then "Build it out" opens
	 *   the list, each section saying what it asks.
	 * - Level 4: "When I look at a paragraph in the business plan, at some
	 *   point I will want to push that to an endeavor or create an asset
	 *   which will begin to get acted upon." Every paragraph can be pushed.
	 *   What it pushed is listed under the plan to follow up on, ringed
	 *   when just pushed.
	 *
	 * Changing the two points and deleting the plan come last, as on every
	 * record's page.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Blank, Btn, Delete, Field, Note, Row, SectionHead } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { destroy, updatePlan } from '$lib/pb.js';
	import { PLAN_SECTIONS, paragraphs, written } from '$lib/plans.js';
	import { kept, sphereOf } from '$lib/spheres.svelte.js';
	import { progressOf } from '$lib/work.js';
	import { work, orgOf } from '$lib/work.svelte.js';

	let { data } = $props();

	const key = $derived(page.params.key ?? '');
	// svelte-ignore state_referenced_locally
	let plan = $state(data.plan);
	const s = $derived(sphereOf(plan.sphere));
	const done = $derived(written(plan));
	const todo = $derived(PLAN_SECTIONS.filter((x) => !plan[x.key].trim()));
	const pushed = $derived(data.pushed);
	const justPushed = $derived(page.url.searchParams.get('pushed') ?? '');

	/** Which section is open for writing, or 'head' for the two points. */
	let editing = $state(/** @type {string} */ (''));
	let draft = $state('');
	let title = $state('');
	let purpose = $state('');
	let opened = $state(false);
	let busy = $state(false);
	let fault = $state('');

	/** @param {import('$lib/plans.js').SectionKey} k */
	function write(k) {
		editing = k;
		draft = plan[k];
		fault = '';
	}
	function editHead() {
		editing = 'head';
		({ title, purpose } = plan);
		fault = '';
	}

	/** @param {Partial<Omit<import('$lib/plans.js').Plan, 'id'|'created'>>} f */
	async function save(f) {
		if (busy) return;
		busy = true;
		fault = '';
		try {
			plan = await updatePlan(plan.id, f);
			editing = '';
		} catch (/** @type {any} */ err) {
			fault = err?.message || 'The server did not answer.';
		}
		busy = false;
	}

	/** @param {import('$lib/work.js').Endeavor} e */
	function endeavorLine(e) {
		const o = orgOf(e.organization);
		const p = progressOf(e.id, work.tasks);
		return [
			o ? (o.self ? 'You' : o.name) : '',
			e.stage,
			p.total ? `${p.done} of ${p.total} done` : 'no tasks yet'
		]
			.filter(Boolean)
			.join(' · ');
	}
</script>

{#snippet editor(
	/** @type {{ key: import('$lib/plans.js').SectionKey, heading: string, asks: string }} */ sec
)}
	<form
		class="form"
		onsubmit={(e) => {
			e.preventDefault();
			save({ [sec.key]: draft });
		}}
	>
		<Field label={sec.heading} placeholder={sec.asks} bind:value={draft} lines={8} />
		<p class="hint">Leave a blank line between paragraphs: each can be pushed out on its own.</p>
		{#if fault}<Alert title="Not saved" meta={fault} />{/if}
		<Btn
			t="warm"
			type="submit"
			label={busy ? 'Saving…' : `Save ${sec.heading.toLowerCase()}`}
			disabled={busy}
		/>
		<Btn primary={false} label="Cancel" onclick={() => (editing = '')} />
	</form>
{/snippet}

<svelte:head><title>{plan.title} · Chief</title></svelte:head>

<Screen back="/sphere/{key}">
	{#if editing === 'head'}
		<form
			class="form"
			onsubmit={(e) => {
				e.preventDefault();
				save({ title, purpose });
			}}
		>
			<Field label="Title" bind:value={title} required />
			<Field label="Its purpose" bind:value={purpose} lines={3} />
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="warm"
				type="submit"
				label={busy ? 'Saving…' : 'Save changes'}
				disabled={busy || !title.trim()}
			/>
			<Btn primary={false} label="Cancel" onclick={() => (editing = '')} />
		</form>
	{:else}
		<header class="who">
			<p class="kind">Business plan · {s.label}</p>
			<h1>{plan.title}</h1>
			<p>{plan.purpose || 'No purpose written yet: add one under Change the two points.'}</p>
		</header>

		{#each done as sec (sec.key)}
			<SectionHead label={sec.heading} t="warm" />
			{#if editing === sec.key}
				{@render editor(sec)}
			{:else}
				{#each paragraphs(plan[sec.key]) as para, i (i)}
					<div class="para">
						<p>{para}</p>
						{#if kept()}
							<a class="push" href="/sphere/{key}/plans/{plan.id}/push?s={sec.key}&p={i}">
								Push to an endeavor or asset<span aria-hidden="true">&nbsp;›</span>
							</a>
						{/if}
					</div>
				{/each}
				{#if kept()}
					<Btn
						primary={false}
						label="Change {sec.heading.toLowerCase()}"
						onclick={() => write(sec.key)}
					/>
				{/if}
			{/if}
		{/each}

		{#if kept() && todo.length}
			{#if !done.length && !opened && !todo.some((x) => x.key === editing)}
				<Btn t="warm" label="Build it out" onclick={() => (opened = true)} />
				<Note>
					Summary, what it does, who runs it, ownership, operations and near-term goals, one at a
					time, when you want them.
				</Note>
			{:else}
				<SectionHead
					label={done.length ? 'Add a section' : 'Build it out'}
					t="warm"
					count={todo.length}
				/>
				{#each todo as sec (sec.key)}
					{#if editing === sec.key}
						{@render editor(sec)}
					{:else}
						<button type="button" class="add" onclick={() => write(sec.key)}>
							<span class="h">+ {sec.heading}</span>
							<span class="a">{sec.asks}</span>
						</button>
					{/if}
				{/each}
			{/if}
		{/if}

		{#if pushed.endeavors.length || pushed.assets.length}
			<SectionHead
				label="What it has pushed out"
				t="cool"
				count={pushed.endeavors.length + pushed.assets.length}
			/>
			{#each pushed.endeavors as e (e.id)}
				<Row
					t="cool"
					icon="action"
					title={e.name}
					meta={endeavorLine(work.endeavors.find((x) => x.id === e.id) ?? e)}
					href="/work/endeavors/{e.id}"
					trailing="›"
					marked={e.id === justPushed}
				/>
			{/each}
			{#each pushed.assets as a (a.id)}
				<Row
					t="cool"
					icon="asset"
					title={a.name}
					meta="Asset · its value and holder on its page"
					href="/records/assets/{a.id}"
					trailing="›"
					marked={a.id === justPushed}
				/>
			{/each}
		{/if}

		{#if fault && !editing}<Alert title="Not saved" meta={fault} />{/if}
		{#if kept()}
			<SectionHead label="This plan" />
			<Btn primary={false} label="Change the two points" onclick={editHead} />
			<Delete
				what="this plan"
				warn="What it pushed out stays: its endeavors and assets are kept."
				label="Delete this plan"
				ondelete={async () => {
					await destroy('plans', plan.id);
					await goto(`/sphere/${key}`, { replaceState: true });
				}}
			/>
		{:else if !done.length}
			<Blank>Nothing written past the two points yet.</Blank>
		{/if}
	{/if}
</Screen>

<style>
	.who {
		padding: 2px 2px 0;
	}
	.who .kind {
		margin: 0 0 4px;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--on-field-2);
	}
	.who h1 {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 29px;
		line-height: 1.12;
		color: var(--on-field);
		letter-spacing: -0.015em;
		text-shadow: var(--on-field-shade);
	}
	.who p:not(.kind) {
		margin: 6px 0 0;
		font-size: 16px;
		line-height: 1.45;
		color: var(--on-field-2);
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.hint {
		margin: -4px 2px 0;
		font-size: 14px;
		line-height: 1.4;
		color: var(--on-field-2);
	}
	.para {
		padding: 12px 14px 10px;
		border-radius: var(--r-md);
		border: 1px solid var(--glass-line);
		background: var(--glass);
		box-shadow: var(--glass-shadow);
	}
	.para p {
		margin: 0;
		font-size: 16px;
		line-height: 1.5;
		color: var(--ink);
		white-space: pre-line;
	}
	.push {
		display: inline-flex;
		align-items: center;
		min-height: 40px;
		margin-top: 4px;
		font-family: var(--font-display);
		font-size: 14.5px;
		font-weight: 700;
		color: var(--tone-cool);
		text-decoration: none;
	}
	.push:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
	.add {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
		min-height: var(--tap-min);
		padding: 11px 16px;
		text-align: left;
		border-radius: var(--r-md);
		border: 1.5px dashed rgba(255, 255, 255, 0.62);
		background: rgba(255, 255, 255, 0.1);
		font-family: inherit;
		color: var(--on-field);
		cursor: pointer;
	}
	.add .h {
		font-family: var(--font-display);
		font-size: 17px;
		font-weight: 700;
	}
	.add .a {
		font-size: 14px;
		color: var(--on-field-2);
	}
	.add:focus-visible {
		outline: 2px solid var(--tone-clay);
		outline-offset: 2px;
	}
</style>
