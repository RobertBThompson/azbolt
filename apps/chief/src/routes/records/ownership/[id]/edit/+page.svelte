<script>
	/**
	 * Ownership — edit a link.
	 * The two ends are fixed; a different owner is a different link. What
	 * changes here is the terms between them.
	 *
	 * Current value is not a term. It is worked out from the share and
	 * the value of what is held, so it shows here read-only and the place
	 * to change it is Valuation.
	 *
	 * Signed in, an organization's link to an asset or to another
	 * organization saves here: its role, share and dates. Ending it keeps it
	 * as history and frees its share from its end date on (decisions 27 and
	 * 31). PocketBase refuses shares past 100% (decisions 25 and 31), and
	 * its words are shown. Changing a role to Owner, or clearing a past end
	 * date, can close a loop of Owner links; the form and the hook refuse it
	 * with a sentence that names the loop (decision 35).
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, PageHead, Select, Field, Btn, Note, SourceNote } from '$lib/kit';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo } from '$lib/nav.js';
	import { OWNER_TYPES, currentBook, linkValue, money, nodeName, orgUnitsLeft, ownerUnitsLeft, pct, unitsFromPct } from '$lib/assets.js';
	import { dayOpen, orgLoopMessage } from '$lib/cycles.js';
	import { unitsTotal } from '$lib/holdings.js';
	import { status } from '$lib/state.svelte.js';
	import { endAssetLink, endOrgLink, saveAssetLink, saveOrgLink } from '$lib/live.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	// Seeds the form once; the layout load has refused an unknown id.
	// svelte-ignore state_referenced_locally
	const l = data.link;
	const rowId = l.rowId ?? null;
	// A stored link, to an asset or to an organization.
	const editable = status.source === 'live' && rowId !== null;
	const toOrg = l.owned.cls === 'organization';

	let role = $state(/** @type {string} */ (l.role));
	let shares = $state(l.units !== null ? pct(l.units).replace('%', '') : '');
	let start = $state(l.startValue !== null ? String(l.startValue) : '');
	const worth = linkValue(l);
	const current = worth !== null ? money(worth) : 'No value yet';
	let since = $state(l.since);
	let started = $state(l.started ?? '');
	// An end date still to come; the link counts until then.
	let ends = $state(l.ended ?? '');
	let ended = $state('');
	let busy = $state(false);
	let problem = $state('');
	let ending = $state(false);

	// Counted in the owned side's own units ("1 of 6") when it is divided (wave 13).
	const total = unitsTotal(l.owned, currentBook());
	let parts = $state(l.parts !== null && l.parts !== undefined ? String(l.parts) : '');
	const partsNum = $derived(parts.trim() === '' ? null : Number(parts.replace(/,/g, '')));
	const unitsMode = $derived(role === 'Owner' && total !== null);
	const badShare = $derived(
		role === 'Owner' && (unitsMode ? partsNum === null || !Number.isFinite(partsNum) || partsNum <= 0 : unitsFromPct(shares) === null)
	);
	// What the other owners leave; this link does not count against itself.
	const left = $derived(
		toOrg
			? orgUnitsLeft(l.owned.id, undefined, l.id)
			: ownerUnitsLeft(l.owned.id) + (l.role === 'Owner' ? (l.units ?? 0) : 0)
	);
	const tooMuch = $derived(
		role === 'Owner' &&
			left !== null &&
			!badShare &&
			(unitsMode && total ? (partsNum ?? 0) * (10000 / total) : (unitsFromPct(shares) ?? 0)) > left + 1e-6
	);
	const loopMsg = $derived(
		toOrg && (role === 'Owner' || role === 'Control') && dayOpen(ends)
			? orgLoopMessage(l.owner.id, l.owned.id, currentBook(), rowId ?? undefined, /** @type {'Owner'|'Control'} */ (role))
			: ''
	);

	async function save() {
		if (!rowId || busy || badShare || tooMuch || loopMsg) return;
		busy = true;
		problem = '';
		const terms = unitsMode
			? { role, parts: partsNum, started, ended: ends }
			: { role, units: role === 'Owner' ? unitsFromPct(shares) : 0, started, ended: ends };
		const ok = toOrg ? await saveOrgLink(rowId, terms) : await saveAssetLink(rowId, terms);
		busy = false;
		if (ok) goto(returnTo($page.url, toOrg ? '/records/ownership' : `/records/assets/${l.owned.id}`));
		else problem = status.error || 'Could not save.';
	}

	async function end() {
		if (!rowId || busy) return;
		busy = true;
		problem = '';
		const ok = toOrg ? await endOrgLink(rowId, ended) : await endAssetLink(rowId, ended);
		busy = false;
		if (ok) goto(returnTo($page.url, toOrg ? '/records/ownership' : `/records/assets/${l.owned.id}`));
		else problem = status.error || 'Could not end it.';
	}
</script>

<svelte:head><title>Edit ownership · Chief</title></svelte:head>

<Screen back={returnTo($page.url, `/records/ownership/${l.id}`)} backLabel={crumbLabel(returnTo($page.url, `/records/ownership/${l.id}`), 'Back to the link')} nav={false}>
	<PageHead eyebrow="Edit ownership" title="{nodeName(l.owner)} → {nodeName(l.owned)}" />
	<Select label="Role" options={OWNER_TYPES} bind:value={role} />
	{#if role === 'Control'}
		<Note>Control is who decides and manages. It holds no share.</Note>
	{/if}
	{#if unitsMode && total}
		<Field label="Units held" placeholder="1" hint="Counted out of {total.toLocaleString('en-US')}, what it is divided into." bind:value={parts} />
	{:else if role === 'Owner'}
		<Field label="Percent held" type="percent" placeholder="100" hint="100 is the whole asset. Hundredths are allowed, for example 12.25." bind:value={shares} />
			<Note>Each asset is 10,000 units, so 100% is the whole asset. Hundredths are allowed, for example 12.25. {unitsFromPct(shares) === null ? '' : `${unitsFromPct(shares)} of 10,000 units.`}</Note>
	{/if}
	{#if editable}
		<Field label="Since" type="date" hint="When this ownership began." bind:value={started} />
		<Field label="Ends (optional)" type="date" hint="Leave blank if it has no end date." bind:value={ends} />
		<Field label="Current value" value={current} disabled />
		<Btn t="warm" label={busy ? 'Saving…' : 'Save changes'} onclick={save} disabled={busy || badShare || tooMuch || !!loopMsg} />
		{#if badShare}
			<Note>{unitsMode ? 'Units must be a number more than 0, like 1.' : 'A share is a percent from 0 to 100, to at most two decimals — 50, or 2.25.'}</Note>
		{:else if tooMuch && left !== null}
			<Note>The other owners hold {pct(10000 - left)}; at most {pct(left)} is left for this link.</Note>
		{:else if loopMsg}
			<Note>{loopMsg}</Note>
		{/if}
		{#if ending}
			<Field label="Ends on (blank for today)" type="date" hint="Leave blank to end it today." bind:value={ended} />
			<Btn primary={false} danger label="End this link" onclick={end} disabled={busy} />
			<Note>It stays in the records as history. From that day on it holds nothing, so its share is free for someone else; until then it still counts.</Note>
		{:else}
			<Btn primary={false} danger label="End this link…" onclick={() => (ending = true)} disabled={busy} />
		{/if}
		{#if problem}<Alert title="Not saved" meta={problem} />{/if}
	{:else}
		<Field label="Start value" type="money" placeholder="50,000" hint="What it was worth when this began, like 50000." bind:value={start} />
		<Field label="Current value" value={current} disabled />
		<Field label="Since" placeholder="When this began" bind:value={since} />
		<Btn t="warm" href="/records/ownership/{l.id}" label="Save changes" />
	{/if}
	{#if l.owned.cls === 'asset'}
		<Note>
			Current value is not edited here. It follows the asset's own value and the share — change the
			value in <a href="/records/assets/{l.owned.id}/valuation">Valuation</a>, or the share above.
		</Note>
	{:else}
		<Note>
			Current value is not edited here. It is the share of {nodeName(l.owned)}'s net worth, which
			comes from what it holds — change those values in Valuation, or the share above.
		</Note>
	{/if}
	<SourceNote source={status.source} />
</Screen>
