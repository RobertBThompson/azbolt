<script>
	/**
	 * Ownership — add a link.
	 *
	 * A link joins two records that already exist. The owner may be an
	 * organization or an asset; what is owned may be an organization or
	 * an asset. Nothing is created here except the link.
	 *
	 * It reads back as a sentence before it is saved, because "A owns B"
	 * and "B owns A" are one mis-tap apart.
	 *
	 * Signed in, it saves an organization's link to an asset (decision 27)
	 * or to another organization (decision 31): its role, its share when it
	 * is an Owner, and when it began and, if it has, ends. The owners of one
	 * asset or organization hold at most 100% between them; this screen
	 * says so first, and PocketBase refuses it anyway (decisions 25 and 31),
	 * in which case its words are shown here. A link with an end date still
	 * to come counts until that day. An organization cannot hold itself, or
	 * close a loop of Owner links (A holds B, B holds A, or longer). The
	 * form says so first, and the hook refuses it with a sentence that names
	 * the loop (decision 35).
	 */
	import { orgChoices } from '$lib/org-options.js';
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Select, Field, Btn, Note, SourceNote } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { page } from '$app/stores';
	import { OWNER_TYPES, activeAssets, currentBook, orgUnitsLeft, ownerUnitsLeft, pct, unitsFromPct } from '$lib/assets.js';
	import { status } from '$lib/state.svelte.js';
	import { addAssetLink, addOrgLink, addOwnership } from '$lib/live.js';
	import { ownershipProblem, ownershipRoom } from '$lib/holdings.js';
	import { dayOpen, orgLoopMessage } from '$lib/cycles.js';

	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);
	const live = status.source === 'live';

	const orgs = orgChoices(ORGS).map((o) => ({ ...o, value: `organization:${o.value}` }));
	const assets = activeAssets().map((a) => ({
		value: `asset:${a.id}`,
		label: `${a.name} · asset`
	}));
	const either = [...orgs, ...assets];
	// What can be saved: an organization's link to an asset or to another
	// organization. An asset holding an asset is still sample-only.
	const owners = live ? orgs : either;
	const owneds = either;

	const preset = $page.url.searchParams.get('owned');
	let owner = $state('');
	const presetOrg = $page.url.searchParams.get('org');
	let owned = $state(preset ? `asset:${preset}` : presetOrg ? `organization:${presetOrg}` : '');
	let role = $state('Owner');
	let shares = $state('100');
	// "Out of N" (wave 13): the owned side counted in its own units, like 1 of 6.
	let outOf = $state('');
	let parts = $state('1');
	let started = $state('');
	let ended = $state('');
	let busy = $state(false);
	let problem = $state('');

	/** @param {string} v */
	const label = (v) => either.find((o) => o.value === v)?.label.replace(' · asset', '') ?? '…';
	const verb = $derived(
		role === 'Owner' ? 'owns' : role === 'Control' ? 'controls' : 'guarantees'
	);
	const same = $derived(owner !== '' && owner === owned);
	/** @type {import('$lib/assets.js').Node|null} */
	const heldNode = $derived(
		owned.startsWith('asset:')
			? { cls: 'asset', id: owned.slice('asset:'.length) }
			: owned.startsWith('organization:')
				? { cls: 'organization', id: owned.slice('organization:'.length) }
				: null
	);
	const room = $derived(heldNode ? ownershipRoom(heldNode, currentBook()) : null);
	const outOfNum = $derived(outOf.trim() === '' ? null : Number(outOf.replace(/,/g, '')));
	// Units mode: the owned side is already divided, or an "out of" other than 100 is given.
	const unitsMode = $derived(live && role === 'Owner' && Boolean(room?.total || (outOfNum !== null && outOfNum !== 100)));
	const partsNum = $derived(parts.trim() === '' ? null : Number(parts.replace(/,/g, '')));
	const unitsMsg = $derived(
		!unitsMode || !heldNode || !owner.startsWith('organization:')
			? ''
			: outOfNum !== null && !(Number.isFinite(outOfNum) && outOfNum > 0)
				? 'Out of must be a number more than 0, like 6.'
				: partsNum === null || !Number.isFinite(partsNum)
					? 'Units must be a number, like 1.'
					: ownershipProblem(
							{ from: owner.slice('organization:'.length), held: heldNode, parts: partsNum, of: room?.total ?? outOfNum ?? 100 },
							currentBook()
						)
	);
	/** A share is kept as units of 10,000; here it is typed as a percent. */
	const badShare = $derived(role === 'Owner' && !unitsMode && unitsFromPct(shares) === null);
	// The owners of one asset hold at most 100% between them (decision 5).
	const left = $derived(
		owned.startsWith('asset:')
			? ownerUnitsLeft(owned.slice('asset:'.length))
			: owned.startsWith('organization:')
				? orgUnitsLeft(owned.slice('organization:'.length))
				: null
	);
	const tooMuch = $derived(
		role === 'Owner' && !unitsMode && left !== null && !badShare && (unitsFromPct(shares) ?? 0) > left
	);
	const badDates = $derived(started !== '' && ended !== '' && ended < started);
	const loopMsg = $derived(
		!same &&
			(role === 'Owner' || role === 'Control') &&
			dayOpen(ended) &&
			owner.startsWith('organization:') &&
			owned.startsWith('organization:')
			? orgLoopMessage(
					owner.slice('organization:'.length),
					owned.slice('organization:'.length),
					currentBook(),
					undefined,
					/** @type {'Owner'|'Control'} */ (role)
				)
			: ''
	);
	const ready = $derived(owner !== '' && owned !== '' && !same && !badShare && !tooMuch && !badDates && !loopMsg && !unitsMsg);

	/** @param {SubmitEvent} e */
	async function save(e) {
		e.preventDefault();
		if (!ready || busy) return;
		if (!live) {
			goto(returnTo($page.url, '/records/ownership'));
			return;
		}
		busy = true;
		problem = '';
		const from = owner.slice('organization:'.length);
		if (unitsMode && heldNode) {
			const done = await addOwnership({ from, held: heldNode, parts: partsNum, of: room?.total ?? outOfNum ?? 100, started, ended });
			busy = false;
			if (done) goto(returnTo($page.url, heldNode.cls === 'organization' ? '/records/ownership' : `/records/assets/${heldNode.id}`));
			else problem = status.error || 'Could not save the link.';
			return;
		}
		const terms = { role, units: role === 'Owner' ? unitsFromPct(shares) : 0, started, ended };
		const toOrg = owned.startsWith('organization:');
		const to = toOrg ? owned.slice('organization:'.length) : owned.slice('asset:'.length);
		const ok = toOrg ? await addOrgLink({ from, to, ...terms }) : await addAssetLink({ org: from, asset: to, ...terms });
		busy = false;
		if (ok) goto(returnTo($page.url, toOrg ? '/records/ownership' : `/records/assets/${to}`));
		else problem = status.error || 'Could not save the link.';
	}
</script>

<svelte:head><title>Add ownership link · Chief</title></svelte:head>

<Screen back={returnTo($page.url, '/records/ownership')} backLabel={crumbLabel(returnTo($page.url, '/records/ownership'), 'Back to Ownership')} nav={false}>
	<Banner
		t="warm"
		title="{label(owner)} {verb} {label(owned)}"
		meta="Link two records that already exist."
	/>
	<form onsubmit={save}>
		<Select label="Owner" options={owners} bind:value={owner} placeholder={live ? 'Organization' : 'Organization or asset'} />
		<Select label="Owned" options={owneds} bind:value={owned} placeholder="Organization or asset" />
		<Select label="Role" options={OWNER_TYPES} bind:value={role} />
		{#if role === 'Control'}
			<Note>Control is who decides and manages. It holds no share.</Note>
		{/if}
		{#if role === 'Owner' && live}
			{#if room?.total}
				<Field label="Units held" placeholder="1" hint="Counted out of {room.total.toLocaleString('en-US')}, what it is divided into." bind:value={parts} />
			{:else}
				<Field label="Out of (optional)" placeholder="100" hint="Leave blank for percent. 6 divides it into 6 units, like 1 of 6." bind:value={outOf} />
				{#if unitsMode}
					<Field label="Units held" placeholder="1" hint="Counted out of {(outOfNum ?? 0).toLocaleString('en-US')}." bind:value={parts} />
				{/if}
			{/if}
		{/if}
		{#if role === 'Owner' && !unitsMode}
			<Field label="Percent held" type="percent" placeholder="100" hint="100 is the whole asset. Hundredths are allowed, for example 12.25." bind:value={shares} />
			<Note>Each asset is 10,000 units, so 100% is the whole asset. Hundredths are allowed, for example 12.25. {unitsFromPct(shares) === null ? '' : `${unitsFromPct(shares)} of 10,000 units.`}</Note>
		{/if}
		{#if live}
			<Field label="Since (optional)" type="date" hint="When this ownership began. Leave blank if you are not sure." bind:value={started} />
			<Field label="Ends (optional)" type="date" hint="Leave blank if it has no end date." bind:value={ended} />
		{/if}
		<Btn t="warm" type="submit" label={busy ? 'Saving…' : 'Create ownership link'} disabled={!ready || busy} />
	</form>
	{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	{#if same}
		<Note>A thing cannot own itself.</Note>
	{:else if loopMsg}
		<Note>{loopMsg}</Note>
	{:else if unitsMsg}
		<Note>{unitsMsg}</Note>
	{:else if badShare}
		<Note>A share is a percent from 0 to 100, to at most two decimals — 50, or 2.25.</Note>
	{:else if tooMuch && left !== null}
		<Note>Its owners already hold {pct(10000 - left)}; at most {pct(left)} is left.</Note>
	{:else if badDates}
		<Note>It cannot end before it began.</Note>
	{:else if live}
		<Note>The owner is an organization. A link with an end date still to come counts until that day.</Note>
	{:else if owner.startsWith('asset:')}
		<Note>
			An asset can own an asset, as long as the chain ends at an organization somewhere above it.
		</Note>
	{/if}
	<SourceNote source={status.source} />
</Screen>

<style>
	form {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
</style>
