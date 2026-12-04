<script>
	/**
	 * B4 — R6 Reporting relationship.
	 * Cool: reporting detail stays a reversible sentence assembled from two
	 * Directory records. Editing the role or manager changes the graph and
	 * the list together, because they are two views of this one record.
	 *
	 * Either end links to its Directory record only when there is one.
	 * Who it is about is fixed; a different person is a different link.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Row, Field, Select, Btn } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { status, work } from '$lib/state.svelte.js';
	import { reportName, saveReport } from '$lib/live.js';
	import { currentBook } from '$lib/assets.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const id = $page.params.id ?? '';
	// The load has already refused an id that is not a reporting link.
	const r = $derived(work.reporting[id] ?? data.report);
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	// A person opens their person page; any other organization its own.
	const whoHref = $derived(
		r.whoPerson && Object.hasOwn(work.people, r.whoPerson)
			? `/people/${r.whoPerson}`
			: r.who && Object.hasOwn(ORGS, r.who)
				? `/organizations/${r.who}`
				: null
	);
	const first = (/** @type {string} */ name) => name.split(' ')[0];
	const OTHER = '__words__';
	// Both ends are organizations (wave 23); people through their Person Orgs.
	const people = $derived([
		...Object.entries(ORGS)
			.filter(([oid]) => oid !== r.who)
			.map(([value, o]) => ({ value, label: reportName(value) || o.name, person: Boolean(o.person) }))
			.sort((a, b) => Number(b.person) - Number(a.person) || a.label.localeCompare(b.label))
			.map(({ value, label }) => ({ value, label })),
		{ value: OTHER, label: 'Someone not on file' }
	]);
	// Seeds the fields once per record.
	// svelte-ignore state_referenced_locally
	let as = $state(data.report.as);
	// svelte-ignore state_referenced_locally
	let to = $state(data.report.to && Object.hasOwn(currentBook().orgs, data.report.to) ? data.report.to : OTHER);
	// svelte-ignore state_referenced_locally
	let words = $state(to !== OTHER || data.report.toName === 'No one yet' ? '' : data.report.toName);
	let busy = $state(false);
	let failed = $state(false);

	async function save() {
		if (busy) return;
		busy = true;
		const ok = await saveReport(id, to === OTHER ? { to: null, toText: words, as } : { to, as });
		busy = false;
		failed = !ok;
		if (ok) goto('/organizations/structure');
	}
</script>

<svelte:head><title>Reporting relationship · Chief</title></svelte:head>

<Screen back="/organizations/structure" nav={false}>
	<Banner
		t="cool"
		title="{first(r.whoName)} reports to {r.to ? first(r.toName) : r.toName.toLowerCase()}"
		meta="{r.as ? `As ${r.as} · ` : ''}{r.effective.toLowerCase()}"
	/>
	<Row
		t="cool"
		href={whoHref}
		title="Who"
		meta={r.whoName}
		trailing={whoHref ? '↗' : ''}
	/>
	<Select label="Reports to" options={people} bind:value={to} />
	{#if to === OTHER}<Field label="Their name or role" placeholder="The board" bind:value={words} />{/if}
	<Field label="As" bind:value={as} />
	<Row t="cool" title="Effective" meta={r.effective} />
	<Btn t="cool" label={busy ? 'Saving…' : 'Save changes'} onclick={save} disabled={busy} />
	{#if failed}<Alert title="Could not save" meta={status.error || 'Try again.'} />{/if}
</Screen>
