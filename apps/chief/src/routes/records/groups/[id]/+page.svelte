<script>
	/**
	 * One asset group (wave 22, plan 7a): its members by category, and a
	 * total that says what it counts. A group adds no value of its own and
	 * passes on no ownership; each member keeps its own owners.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Blank, Btn, ConfirmDelete, Field, Note, PageHead, Row, SectionHead, Select } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { activeAssets, currentBook, money, valueWithUnit } from '$lib/assets.js';
	import { groupByCategory, groupTotal } from '$lib/groups.js';
	import { removeGroup, saveGroup, setAssetGroup } from '$lib/live.js';
	import { status } from '$lib/state.svelte.js';
	import { withNext } from '$lib/nav.js';

	const id = $derived(String($page.params.id ?? ''));
	const book = $derived(currentBook());
	const group = $derived(book.groups?.[id]);
	const live = $derived(status.source === 'live');
	const sections = $derived(group ? groupByCategory(id, book) : []);
	const t = $derived(groupTotal(id, book));
	const totalLine = $derived(
		[
			`${money(t.total)} from ${t.counted} ${t.counted === 1 ? 'asset' : 'assets'} with a value`,
			t.throughWhole ? `${t.throughWhole} counted through the whole ${t.throughWhole === 1 ? 'it is part of' : 'they are part of'}` : '',
			t.unvalued ? `${t.unvalued} without a value` : '',
			t.other ? `${t.other} counted in other units, not added` : ''
		]
			.filter(Boolean)
			.join(' · ')
	);

	/** Held assets not yet in this group, to add. */
	const addable = $derived(
		activeAssets()
			.filter((a) => book.assets[a.id]?.group !== id)
			.map((a) => ({ value: a.id, label: book.assets[a.id]?.group ? `${a.name} (in another group)` : a.name }))
	);
	let toAdd = $state('');
	let busy = $state(false);
	let editing = $state(false);
	let name = $state('');
	let kind = $state('');
	let deleting = $state(false);

	async function add() {
		if (!toAdd || busy) return;
		busy = true;
		if (await setAssetGroup(toAdd, id)) toAdd = '';
		busy = false;
	}
	/** @param {string} aid */
	async function takeOut(aid) {
		busy = true;
		await setAssetGroup(aid, '');
		busy = false;
	}
	function startEdit() {
		name = group?.name ?? '';
		kind = group?.kind ?? '';
		editing = true;
	}
	async function save() {
		if (!name.trim() || busy) return;
		busy = true;
		if (await saveGroup(id, { name, kind })) editing = false;
		busy = false;
	}
	async function remove() {
		deleting = true;
		const ok = await removeGroup(id);
		deleting = false;
		if (ok) goto('/records');
	}
</script>

<svelte:head><title>{group?.name ?? 'Group'} · Chief</title></svelte:head>

<Screen back="/records" backLabel="Back to Asset" nav={false}>
	{#if group}
		{#if editing}
			<form
				class="form"
				onsubmit={(e) => {
					e.preventDefault();
					save();
				}}
			>
				<Field label="Name" bind:value={name} required />
				<Field label="Kind" placeholder="Book, Application, Property…" hint="Optional." bind:value={kind} />
				<div class="btns">
					<Btn t="warm" type="submit" label={busy ? 'Saving…' : 'Save'} disabled={!name.trim() || busy} />
					<Btn primary={false} label="Cancel" onclick={() => (editing = false)} />
				</div>
			</form>
		{:else}
			<PageHead plain eyebrow={group.kind ? `Group · ${group.kind}` : 'Group'} title={group.name} meta={totalLine} />
			{#if live}<button type="button" class="link" onclick={startEdit}>Rename or change kind</button>{/if}
		{/if}
		<Note>A group is for browsing. It adds no value of its own, and each asset keeps its own owners.</Note>

		{#each sections as sec (sec.id)}
			<SectionHead label={sec.name} t="warm" count={sec.assets.length} />
			{#each sec.assets as aid (aid)}
				{@const a = book.assets[aid]}
				<div class="member">
					<Row
						t="warm"
						href={withNext(`/records/assets/${aid}`, `/records/groups/${id}`)}
						title={a.name}
						meta={[a.parent && book.assets[a.parent] ? `Part of ${book.assets[a.parent].name}` : '', valueWithUnit(a)].filter(Boolean).join(' · ')}
						trailing="›"
					/>
					{#if live}
						<button type="button" class="link small" disabled={busy} onclick={() => takeOut(aid)}>Take out of the group</button>
					{/if}
				</div>
			{/each}
		{:else}
			<Blank>No assets in this group yet.</Blank>
		{/each}

		{#if live}
			<SectionHead label="Add an asset" t="warm" />
			{#if addable.length}
				<Select label="Asset" options={addable} placeholder="Choose an asset" bind:value={toAdd} />
				<Btn t="warm" primary={false} label={busy ? 'Adding…' : 'Add to the group'} onclick={add} disabled={!toAdd || busy} />
			{:else}
				<Note>Every asset is already in this group.</Note>
			{/if}
			<Btn primary={false} href={withNext(`/records/assets/new?group=${id}`, `/records/groups/${id}`)} label="New asset in this group" />
			{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
			<ConfirmDelete
				label="Delete group"
				title="Delete {group.name}?"
				meta="Its assets stay, outside any group. Nothing else changes."
				busy={deleting}
				error={status.error}
				onconfirm={remove}
			/>
		{/if}
	{/if}
</Screen>

<style>
	.form,
	.member {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.btns {
		display: flex;
		gap: 8px;
	}
	.link {
		align-self: flex-start;
		min-height: 32px;
		padding: 0 4px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.link.small {
		font-size: 13px;
		font-weight: 600;
		color: var(--on-field-2);
	}
</style>
