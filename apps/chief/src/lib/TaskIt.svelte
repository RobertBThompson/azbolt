<script>
	/**
	 * Task It — the short form: a title and Now / Soon / Later.
	 * Organization, assets and sphere already chosen in Sphere It arrive
	 * as removable chips, not fields. A person is never put on a task
	 * (plan 5c): their Person Org is, as the organization when none was
	 * chosen, otherwise as Done by. Everything else is defaulted
	 * and hidden behind More details, and can be changed later on the task
	 * page. With no endeavor picked, the organization's own default one is
	 * made when the task is saved (wave 16).
	 */
	import { orgChoices } from '$lib/org-options.js';
	import { untrack } from 'svelte';
	import { Alert, Btn, Field, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { activeAssets, assetOf, currentBook, orgSpheres } from '$lib/assets.js';
	import { parseEffect } from '$lib/valuelog.js';
	import { REPEATS } from '$lib/repeat.js';
	import { addTask, taskJot } from '$lib/live.js';
	import { sphereOf } from '$lib/spheres.js';
	import { status, work } from '$lib/state.svelte.js';
	import { EFFORT_LEVELS, endeavorRows } from '$lib/tasks.js';
	import { personOrgOf } from '$lib/personorg.js';

	/**
	 * @type {{
	 *   name?: string,
	 *   jotId?: string,
	 *   org?: string,
	 *   people?: string[],
	 *   assets?: string[],
	 *   sphere?: string,
	 *   endeavor?: string,
	 *   stay?: boolean,
	 *   ondone?: (taskId: string) => void
	 * }}
	 */
	let {
		name: initialName = '',
		jotId = '',
		org: initialOrg = '',
		people: initialPeople = [],
		assets: initialAssets = [],
		sphere: initialSphere = '',
		endeavor: initialEndeavor = '',
		stay = false,
		ondone
	} = $props();

	const book = currentBook();
	const ORGS = /** @type {Record<string, { name: string }>} */ (book.orgs);

	let name = $state('');
	let taskState = $state(/** @type {'now'|'soon'|'later'} */ ('now'));
	let org = $state('');
	/** @type {string[]} */
	let people = $state([]);
	/** @type {string[]} */
	let assets = $state([]);
	let sphere = $state('');
	let asset = $state('');
	let due = $state('');
	let endeavor = $state('');
	// Who does it, when that is not the organization it is for (wave 13).
	let doneBy = $state('');
	// Expected change to its asset, like +1 (wave 14).
	let effectText = $state('');
	// Comes round again, and what a missed one costs (wave 16).
	let repeat = $state(/** @type {''|'daily'|'weekly'|'monthly'} */ (''));
	let missText = $state('');
	/** @type {import('$lib/tasks.js').EffortImpact | ''} */
	let effort = $state('');
	/** @type {import('$lib/tasks.js').EffortImpact | ''} */
	let impact = $state('');
	let more = $state(false);
	let saving = $state(false);
	let failed = $state(false);
	// "Where does it belong?" waits until it is asked for: a try to save, or the
	// organization being taken off. A fresh form is not an error.
	let askHome = $state(false);

	const seedKey = $derived(
		[initialName, jotId, initialOrg, initialPeople.join(','), initialAssets.join(','), initialSphere, initialEndeavor].join('|')
	);
	$effect(() => {
		const key = seedKey;
		untrack(() => {
			void key;
			name = initialName;
			const given = [...initialPeople].filter((p) => Object.hasOwn(work.people, p));
			// The first person's associate side stands in for them (plan 5c).
			const pOrg = given.length ? personOrgOf(given[0], book) : null;
			const chosen = initialOrg && Object.hasOwn(ORGS, initialOrg) ? initialOrg : '';
			org = chosen || pOrg || (book.chief ?? '');
			doneBy = chosen && pOrg && pOrg !== chosen ? pOrg : '';
			// Someone with no Person Org yet stays on the task as before.
			people = pOrg ? [] : given;
			assets = [...initialAssets].filter((a) => activeAssets().some((x) => x.id === a));
			asset = assets[0] ?? '';
			sphere = initialSphere && initialSphere !== 'all' ? initialSphere : org ? (orgSpheres(org, book)[0] ?? '') : '';
			due = '';
			effort = '';
			impact = '';
			more = false;
			failed = false;
			askHome = false;
			repeat = '';
			missText = '';
			endeavor = initialEndeavor && work.endeavors[initialEndeavor] ? initialEndeavor : '';
			taskState = 'now';
		});
	});

	const home = $derived(endeavor ? (work.endeavors[endeavor]?.org ?? org) : org);
	const orgOptions = orgChoices(ORGS);
	const endeavorOptions = $derived(
		endeavorRows(work.endeavors).map((e) => ({ value: e.id, label: `${e.name} · ${ORGS[e.org]?.name ?? ''}` }))
	);
	const assetOptions = $derived(activeAssets().map((a) => ({ value: a.id, label: a.name })));
	const tiedAsset = $derived(asset || assets[0] || '');
	const effectNum = $derived(tiedAsset ? parseEffect(effectText) : null);
	// A miss is typed as a plain number and always taken off.
	const missNum = $derived(repeat && tiedAsset && missText.trim() ? parseEffect(missText) : null);
	const canSave = $derived(
		Boolean(name.trim() && !saving && !Number.isNaN(effectNum) && !Number.isNaN(missNum))
	);

	/** @param {string} key */
	function dropPerson(key) {
		people = people.filter((p) => p !== key);
	}
	function dropOrg() {
		org = '';
		endeavor = '';
		more = true;
		askHome = true;
	}
	function dropSphere() {
		sphere = '';
	}
	/** @param {string} key */
	function dropAsset(key) {
		assets = assets.filter((a) => a !== key);
		if (asset === key) asset = assets[0] ?? '';
	}

	/** @param {SubmitEvent} e */
	async function create(e) {
		e.preventDefault();
		if (!canSave) return;
		if (!home) {
			askHome = true;
			more = true;
			return;
		}
		saving = true;
		const person = people[0] ?? null;
		const who =
			people.length === 0
				? 'You'
				: people.map((p) => work.people[p]?.name ?? 'Someone').join(', ');
		const id = await addTask({
			name: name.trim(),
			when: due ? `Due ${due}` : 'No date yet',
			due: due
				? new Date(Number(due.slice(0, 4)), Number(due.slice(5, 7)) - 1, Number(due.slice(8, 10)))
				: null,
			who,
			person,
			endeavor,
			org: home,
			tags: [],
			state: taskState,
			waitingOn: null,
			effort,
			impact,
			asset: asset || assets[0] || null,
			doneBy: doneBy && doneBy !== home ? doneBy : null,
			effect: effectNum && !Number.isNaN(effectNum) ? effectNum : null,
			effectDone: false,
			repeat,
			miss: missNum && !Number.isNaN(missNum) ? -Math.abs(missNum) : null
		});
		if (id && jotId && Object.hasOwn(work.jots, jotId)) await taskJot(jotId, id);
		saving = false;
		failed = !id;
		if (!id) return;
		ondone?.(id);
		if (stay || ondone) return;
		goto(`/work/tasks/${id}`);
	}
</script>

<form class="task-it" onsubmit={create}>
	<Field label="Task" placeholder="What needs to happen" bind:value={name} required />

	<div class="states" role="group" aria-label="When">
		{#each /** @type {const} */ (['now', 'soon', 'later']) as key (key)}
			<button type="button" class="state" class:on={taskState === key} aria-pressed={taskState === key} onclick={() => (taskState = /** @type {'now'|'soon'|'later'} */ (key))}>
				{key === 'now' ? 'Now' : key === 'soon' ? 'Soon' : 'Later'}
			</button>
		{/each}
	</div>

	{#if org || people.length || assets.length || sphere}
		<div class="chips">
			{#if org && ORGS[org]}
				<span class="chip">
					{ORGS[org].name}
					<button type="button" class="x" aria-label="Remove organization" onclick={dropOrg}>×</button>
				</span>
			{/if}
			{#if sphere}
				<span class="chip">
					{sphereOf(sphere).name}
					<button type="button" class="x" aria-label="Remove sphere" onclick={dropSphere}>×</button>
				</span>
			{/if}
			{#each people as p (p)}
				<span class="chip">
					{work.people[p]?.name ?? 'Someone'}
					<button type="button" class="x" aria-label="Remove {work.people[p]?.name ?? 'person'}" onclick={() => dropPerson(p)}>×</button>
				</span>
			{/each}
			{#each assets as a (a)}
				<span class="chip">
					{activeAssets().find((x) => x.id === a)?.name ?? 'Asset'}
					<button type="button" class="x" aria-label="Remove asset" onclick={() => dropAsset(a)}>×</button>
				</span>
			{/each}
		</div>
	{/if}

	<button type="button" class="more-btn" aria-expanded={more} onclick={() => (more = !more)}>
		{more ? 'Fewer details' : 'More details'}
	</button>

	{#if more}
		<Select label="Endeavor" options={endeavorOptions} bind:value={endeavor} placeholder="General (made when needed)" />
		{#if !endeavor}
			<Select label="Organization" options={orgOptions} bind:value={org} placeholder="Choose one" onchange={() => (askHome = true)} />
		{/if}
		<Select label="Done by" options={orgOptions} bind:value={doneBy} placeholder="The organization it is for" />
		{#if doneBy && doneBy !== home && ORGS[home]}
			<p class="for-by">For {ORGS[home].name} · by {ORGS[doneBy]?.name}</p>
		{/if}
		<Select label="Asset" options={assetOptions} bind:value={asset} placeholder="Not tied to an asset" />
		{#if tiedAsset && assetOf(tiedAsset)}
			<Field
				label="Expected effect on {assetOf(tiedAsset)?.name}"
				placeholder="+1"
				hint="Optional, like +1 or -2 in its own unit. You can record it when the task is done."
				bind:value={effectText}
			/>
			{#if Number.isNaN(effectNum)}<p class="for-by">Use a number, like +1 or -2.</p>{/if}
		{/if}
		<Select
			label="Effort"
			options={EFFORT_LEVELS.map((x) => ({ value: x.key, label: x.label }))}
			bind:value={effort}
		/>
		<Select
			label="Impact"
			options={EFFORT_LEVELS.map((x) => ({ value: x.key, label: x.label }))}
			bind:value={impact}
		/>
		<Field label="Due date" type="date" hint="Optional. Leave blank if there is no date yet." bind:value={due} />
		<Select
			label="Repeat"
			options={REPEATS.map((x) => ({ value: x.key, label: x.label }))}
			bind:value={repeat}
			placeholder="Does not repeat"
		/>
		{#if repeat && tiedAsset && assetOf(tiedAsset)}
			<Field
				label="If missed, take off {assetOf(tiedAsset)?.name}"
				placeholder="1"
				hint="Optional, in its own unit. A missed one is written to its log with the reason."
				bind:value={missText}
			/>
			{#if Number.isNaN(missNum)}<p class="for-by">Use a number, like 1.</p>{/if}
		{/if}
	{/if}

	<Btn t="cool" type="submit" label={saving ? 'Saving…' : 'Create task'} disabled={!canSave} />
	{#if !home && askHome}<Alert title="Where does it belong?" meta="Pick an organization under More details above." />{/if}
	{#if failed || status.error}<Alert title="Could not save" meta={status.error || 'Try again.'} />{/if}
</form>

<style>
	.task-it {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.states {
		display: flex;
		gap: 8px;
	}
	.state {
		flex: 1;
		min-height: 44px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 600;
		color: var(--ink-2);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.state.on {
		border-color: color-mix(in srgb, var(--tone-clay) 60%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-clay-tint) 100%);
		color: var(--ink);
		font-weight: 700;
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 0 0 1.5px color-mix(in srgb, var(--tone-clay) 55%, transparent),
			0 0 0 3px color-mix(in srgb, var(--tone-clay) 16%, transparent);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chip {
		display: flex;
		align-items: center;
		gap: 4px;
		min-height: 32px;
		padding: 0 6px 0 12px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-size: 14px;
		font-weight: 600;
		color: var(--ink-2);
		box-shadow: inset 0 1px 0 #ffffff;
	}
	.x {
		position: relative;
		width: 24px;
		height: 24px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--ink-3);
		font-size: 18px;
		line-height: 1;
		cursor: pointer;
	}
	/* Same look, but a thumb-sized area (44px) around the 24px ×. */
	.x::before {
		content: '';
		position: absolute;
		inset: -10px;
	}
	.more-btn {
		align-self: flex-start;
		border: 0;
		background: none;
		padding: 0;
		min-height: 36px;
		font-family: inherit;
		font-size: 14px;
		font-weight: 600;
		/* On the field, not a card: light and underlined, like a link. */
		color: var(--on-field);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.for-by {
		margin: -4px 0 4px;
		font-size: 14px;
		opacity: 0.8;
	}
</style>
