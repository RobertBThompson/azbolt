<script>
	/**
	 * One Rule, built out by level: place it with organizations, create
	 * an endeavor to follow through, then add tasks under that endeavor.
	 */
	import { orgChoices } from '$lib/org-options.js';
	import Screen from '$lib/shell/Screen.svelte';
	import { showDays } from '$lib/dates.js';
	import {
		Alert,
		Banner,
		Btn,
		ConfirmDelete,
		Field,
		Note,
		Row,
		SectionHead,
		SourceNote,
		Tabs
	} from '$lib/kit';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo, withNext } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { currentBook, orgSpheres } from '$lib/assets.js';
	import { followThroughName } from '$lib/liferules.js';
	import { followThroughRule, removeLifeRule, saveLifeRule } from '$lib/live.js';
	import { status, work } from '$lib/state.svelte.js';
	import { SPHERES } from '$lib/spheres.js';
	import { stateOf, taskRows } from '$lib/tasks.js';

	const id = $derived(String($page.params.id ?? ''));
	const rule = $derived(work.lifeRules[id]);
	const book = $derived(currentBook());
	const ORGS = $derived(/** @type {Record<string, any>} */ (book.orgs));
	const orgOptions = $derived(orgChoices(ORGS));
	const back = $derived(returnTo($page.url, '/work/rules'));

	let title = $state('');
	let kindAt = $state(0);
	let watch = $state('');
	let guards = $state('');
	let known = $state('');
	let saving = $state(false);
	let following = $state(false);
	let showMore = $state(false);
	let picking = $state(false);
	const unpicked = $derived(rule ? orgOptions.filter((o) => !rule.orgs.includes(o.value)) : []);

	$effect(() => {
		if (!rule || known === id) return;
		title = rule.title;
		kindAt = rule.kind === 'dont' ? 1 : 0;
		watch = rule.watch;
		guards = rule.guards;
		known = id;
		showMore = Boolean(rule.watch || rule.guards);
	});

	const KINDS = /** @type {const} */ (['do', 'dont']);
	const tasks = $derived(
		rule?.endeavor
			? taskRows(work.tasks).filter((t) => t.endeavor === rule.endeavor && stateOf(t) !== 'done')
			: []
	);
	const endeavor = $derived(rule?.endeavor ? work.endeavors[rule.endeavor] : null);

	async function saveBasics() {
		if (!rule || !title.trim() || saving) return;
		saving = true;
		await saveLifeRule(id, { title: title.trim(), kind: KINDS[kindAt], watch, guards });
		saving = false;
	}

	/** @param {string} org */
	async function toggleOrg(org) {
		if (!rule) return;
		const orgs = rule.orgs.includes(org) ? rule.orgs.filter((/** @type {string} */ o) => o !== org) : [...rule.orgs, org];
		await saveLifeRule(id, { orgs });
	}

	async function followThrough() {
		if (!rule || following) return;
		following = true;
		await followThroughRule(id);
		following = false;
	}

	async function remove() {
		const ok = await removeLifeRule(id);
		if (ok) goto('/work/rules');
	}
</script>

<svelte:head><title>{rule ? rule.title : 'Rule'} · Chief</title></svelte:head>

<Screen {back} backLabel={crumbLabel(back, 'Back to Rules')} nav={false}>
	{#if !rule}
		<Banner title="This rule is not here" meta="It may have been removed, or it belongs to another account." />
		<Btn t="cool" href="/work/rules" label="Back to Rules" />
	{:else}
		<Field label="The rule" bind:value={title} />
		<Tabs items={['Must', 'Must not']} active={kindAt} onpick={(i) => (kindAt = i)} />
		<Btn t="cool" primary={false} label={saving ? 'Saving…' : 'Save'} onclick={saveBasics} disabled={!title.trim() || saving} />

		<SectionHead label="Organizations affected" t="cool" />
		<div class="chips" role="group" aria-label="Organizations affected">
			{#each rule.orgs as oid (oid)}
				<span class="chip">
					<a href="/organizations/{oid}">{ORGS[oid]?.name ?? 'Organization'}</a>
					<button type="button" class="x" aria-label="Remove {ORGS[oid]?.name ?? 'organization'}" onclick={() => toggleOrg(oid)}>×</button>
				</span>
			{:else}
				<span class="none">Not placed yet.</span>
			{/each}
			{#if unpicked.length}
				<button type="button" class="add" aria-expanded={picking} onclick={() => (picking = !picking)}>
					{picking ? 'Done' : '+ Add organization'}
				</button>
			{/if}
		</div>
		{#if picking}
			<div class="picks" role="group" aria-label="Add an organization">
				{#each unpicked as o (o.value)}
					<button type="button" class="pick" onclick={() => toggleOrg(o.value)}>
						{o.label}
						{#if orgSpheres(o.value, book).length}
							<span class="sph">{orgSpheres(o.value, book).map((k) => SPHERES[k]?.name ?? k).join(', ')}</span>
						{/if}
					</button>
				{/each}
			</div>
		{/if}
		{#if !orgOptions.length}
			<Note>Add an organization first, then come back to place this rule.</Note>
		{/if}

		<SectionHead label="Follow through" t="cool" />
		{#if endeavor}
			<Row
				t="cool"
				href={withNext(`/work/endeavors/${rule.endeavor}`, `/work/rules/${id}`)}
				title={endeavor.name}
				meta="The endeavor that follows this rule through"
				trailing="›"
			/>
			{#each tasks as t (t.id)}
				<Row t="cool" href={withNext(`/work/tasks/${t.id}`, `/work/rules/${id}`)} title={t.name} meta={showDays(t.when)} trailing="›" />
			{:else}
				<Note>No open tasks yet. Add one to start the work.</Note>
			{/each}
			<Btn
				t="cool"
				href={withNext(`/work/tasks/new?endeavor=${rule.endeavor}&org=${endeavor.org ?? ''}`, `/work/rules/${id}`)}
				label="Add a task"
			/>
		{:else}
			<Note>Level 3: create an endeavor to follow through. Level 4 is the tasks under it.</Note>
			<Btn
				t="cool"
				label={following ? 'Creating…' : 'Create an endeavor to follow through'}
				onclick={followThrough}
				disabled={following}
			/>
			<p class="hint">{followThroughName(rule.title)} will be created on {rule.orgs[0] ? (ORGS[rule.orgs[0]]?.name ?? 'that organization') : 'the Chief organization'}.</p>
		{/if}

		<button type="button" class="more" onclick={() => (showMore = !showMore)}>
			{showMore ? 'Hide details' : 'Build it out'}
		</button>
		{#if showMore}
			<Field label="Watch date" type="date" bind:value={watch} hint="Optional. For example, April 15 for taxes." />
			<Field label="What this guards" placeholder="A supplier, a filing, a boundary…" bind:value={guards} hint="Optional." />
			<Btn t="cool" primary={false} label={saving ? 'Saving…' : 'Save details'} onclick={saveBasics} disabled={saving} />
		{/if}

		{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
		<ConfirmDelete
			title="Delete this rule?"
			meta={`${rule.title} will be removed. Any follow-through endeavor stays.`}
			onconfirm={remove}
		/>
		<SourceNote source={status.source} />
	{/if}
</Screen>

<style>
	.chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 2px 4px 2px 10px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass-dim);
		font-size: 13px;
		font-weight: 600;
		color: var(--ink-3);
	}
	.chip a {
		color: inherit;
		text-decoration: none;
	}
	.chip .x {
		min-width: 26px;
		min-height: 26px;
		border: 0;
		background: none;
		font-size: 16px;
		line-height: 1;
		color: var(--ink-3);
		cursor: pointer;
	}
	.none {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.add {
		min-height: 30px;
		padding: 0 10px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pick {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 1px;
		min-height: 36px;
		padding: 5px 12px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font: inherit;
		font-size: 14px;
		color: var(--ink-2);
		cursor: pointer;
		text-align: left;
	}
	.sph {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.hint {
		margin: 0 4px;
		font-size: 13px;
		color: var(--ink-3);
	}
	.more {
		align-self: flex-start;
		margin: 8px 4px 0;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 15px;
		font-weight: 600;
		color: var(--tone-cool);
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
