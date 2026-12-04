<script>
	/**
	 * B4 Structure & Ownership — R2 Add a link.
	 * Three fields that assemble into the sentence shown above them. The user
	 * never sees the words "node", "edge" or "relationship type".
	 *
	 * Both ends are organizations (wave 23): a person is picked through
	 * their Person Org and listed by their own name, people first.
	 *
	 * Signed in, it is stored as the account's own; otherwise it is kept for
	 * this session beside the sample's.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Field, Select, Btn } from '$lib/kit';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { currentBook } from '$lib/assets.js';
	import { status, work } from '$lib/state.svelte.js';
	import { addReport, reportName } from '$lib/live.js';

	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const q = $page.url.searchParams;
	const OTHER = '__words__';
	let who = $state('');
	let to = $state('');
	let words = $state('');
	let as = $state('');
	let org = $state(Object.hasOwn(ORGS, q.get('org') ?? '') ? String(q.get('org')) : '');
	let busy = $state(false);
	let failed = $state(false);

	// People (through their Person Orgs) first, then the other organizations.
	const everyone = $derived(
		Object.entries(ORGS)
			.map(([value, o]) => ({ value, label: reportName(value) || o.name, person: Boolean(o.person) }))
			.sort((a, b) => Number(b.person) - Number(a.person) || a.label.localeCompare(b.label))
			.map(({ value, label }) => ({ value, label }))
	);
	const others = $derived([...everyone.filter((p) => p.value !== who), { value: OTHER, label: 'Someone not on file' }]);
	const orgOptions = Object.entries(ORGS).map(([value, o]) => ({ value, label: o.name }));
	const whoName = $derived(reportName(who).split(' ')[0] || 'Someone');
	const toName = $derived(to === OTHER ? words.trim() || 'someone' : reportName(to).split(' ')[0] || 'someone');
	const ready = $derived(Boolean(who) && Boolean(to) && (to !== OTHER || Boolean(words.trim())));

	async function save() {
		if (!ready || busy) return;
		busy = true;
		const id = await addReport({
			from: who,
			...(to === OTHER ? { to: null, toText: words } : { to }),
			as,
			org: org || null,
			since: new Date()
		});
		busy = false;
		failed = !id;
		if (id) goto(org ? `/organizations/structure?org=${org}` : '/organizations/structure');
	}
</script>

<svelte:head><title>Add a link · Chief</title></svelte:head>

<Screen back="/organizations/structure" nav={false}>
	<Banner
		t="cool"
		title="Build one sentence"
		meta={who || to ? `${whoName} reports to ${toName}${as.trim() ? ` as ${as.trim()}` : ''}.` : 'Pick who reports, then who they report to.'}
	/>
	<Select label="Who" options={everyone} bind:value={who} placeholder="Choose a person or organization" />
	<Select label="Reports to" options={others} bind:value={to} placeholder="Choose" />
	{#if to === OTHER}<Field label="Their name or role" placeholder="The board" bind:value={words} />{/if}
	<Field label="As" placeholder="Operations lead" bind:value={as} />
	<Select label="Organization" options={orgOptions} bind:value={org} placeholder="Any" />
	<Btn t="cool" label={busy ? 'Saving…' : 'Save this connection'} onclick={save} disabled={!ready || busy} />
	{#if failed}<Alert title="Could not save" meta={status.error || 'Try again.'} />{/if}
</Screen>
