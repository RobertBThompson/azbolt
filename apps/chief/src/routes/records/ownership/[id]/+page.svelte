<script>
	/**
	 * Ownership — one link.
	 *
	 * Read as a sentence first, then as its terms: the role, the share,
	 * what it was worth when the link began and what it is worth now.
	 *
	 * The current value is never stored here. For an asset it is the
	 * asset's own value times the share; for an organization it is the
	 * share of that organization's net worth. Either way it cannot come
	 * to disagree. A manager holds no share and so carries no value.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { PageHead, Stats, Row, Facts, SectionHead, Btn, ConfirmDelete, Note } from '$lib/kit';
	import { page } from '$app/stores';
import { goto } from '$app/navigation';
	import { linkValue, money, nodeHref, nodeName, pct } from '$lib/assets.js';
import { status } from '$lib/state.svelte.js';
	import { removeAssetLinkRow, removeOrgLinkRow } from '$lib/live.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const l = $derived(data.link);
	const live = status.source === 'live';
	const rowId = $derived(l.rowId ?? null);
	let deleting = $state(false);
	async function remove() {
		if (!rowId || deleting) return;
		deleting = true;
		const ok = l.owned.cls === 'organization' ? await removeOrgLinkRow(rowId) : await removeAssetLinkRow(rowId);
		deleting = false;
		if (ok) goto('/records/ownership');
	}
	const verb = $derived(
		l.role === 'Owner' ? 'owns' : l.role === 'Control' ? 'controls' : 'guarantees'
	);

	const values = $derived([
		{ label: 'Start value', value: money(l.startValue) },
		{ label: 'Current value', value: money(linkValue(l)) },
		...(l.disposable !== null ? [{ label: 'Disposable', value: money(l.disposable) }] : []),
		{ label: 'Since', value: l.since || '—' }
	]);
</script>

<svelte:head><title>{nodeName(l.owner)} · {nodeName(l.owned)} · Chief</title></svelte:head>

<Screen back="/records/ownership" nav={false}>
	<PageHead eyebrow={l.role === 'Control' ? 'Control' : 'Ownership'} title="{nodeName(l.owner)} {verb} {nodeName(l.owned)}" />
	<Stats
		items={[
			[l.role, 'Role'],
			[pct(l.units), 'Share'],
			['Active', 'Status']
		]}
	/>

	<Row
		t="warm"
		href={nodeHref(l.owner)}
		title="Owner"
		meta="{nodeName(l.owner)} · {l.owner.cls}"
		trailing={l.owner.cls === 'organization' ? '↗' : '›'}
	/>
	<Row
		t="warm"
		href={nodeHref(l.owned)}
		title="Owned"
		meta="{nodeName(l.owned)} · {l.owned.cls}"
		trailing={l.owned.cls === 'organization' ? '↗' : '›'}
	/>

	<SectionHead label="Value" t="warm" />
	<Facts items={values} />

	{#if l.owned.cls === 'asset'}
		<Row
			t="warm"
			href="/records/assets/{l.owned.id}/proof"
			title="Claims and documents"
			meta="{l.claims} on file for this asset"
			trailing="›"
		/>
	{:else}
		<Row t="warm" title="Claims and documents" meta="{l.claims} on file" trailing="›" />
	{/if}

	{#if l.role !== 'Owner'}
		<Note>
			A {l.role.toLowerCase()} answers for it without holding a share of it, so no value sits on this
			link.
		</Note>
	{/if}

	<Btn primary={false} danger href="/records/ownership/{l.id}/edit" label="End this link" />
	{#if live && rowId}
		<ConfirmDelete
			label="Delete this link"
			title="Delete this ownership link?"
			meta="Ending it (on the edit screen) keeps it as history. Deleting removes it."
			busy={deleting}
			error={status.error}
			onconfirm={remove}
		/>
	{/if}
	<Btn t="warm" href="/records/ownership/{l.id}/edit" label="Edit ownership" />
</Screen>
