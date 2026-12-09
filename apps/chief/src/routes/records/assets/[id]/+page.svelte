<script>
	/**
	 * Assets — one asset.
	 *
	 * The head answers the three things asked of anything owned: who
	 * holds it, what it is worth, and whether that can be shown. Under it
	 * the page is the record's five parts, in the order they are needed:
	 * the proof, the attributes, what is owed against it, what work it is
	 * tied to, and what has happened to it. Its open tasks come first,
	 * with + Task to put it to work with an organization (AssetWork).
	 *
	 * An asset can sit inside another (decision 6). The page says which,
	 * and whose figure counts: a part of a whole-valued asset shows its
	 * own figure but is counted in its parent's; a sum-of-parts asset has
	 * no figure of its own.
	 *
	 * Verified, Insured and Stored are read off the claims on file. They
	 * are never set by hand, so the word cannot outlive the evidence.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { showDays } from '$lib/dates.js';
	import {
		PageHead,
		Chips,
		SphereTags,
		Alert,
		Banner,
		Row,
		SectionHead,
		Facts,
		Btn,
		Blank,
		ConfirmDelete,
		Note,
		Tabs
	} from '$lib/kit';
	import { ENDEAVORS } from '$lib/data.js';
	import { currentBook } from '$lib/assets.js';
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import { withNext } from '$lib/nav.js';
	import {
		ASSET_STAGES,
		assetEquity,
		activeAssets,
		assetOf,
		assetRow,
		assetSpheres,
		attention,
		categoryName,
		ASSET_UNITS,
		events,
		isMoneyUnit,
		money,
		valueWithUnit,
		owedAgainst,
		ownerLine,
		ownersOf,
		parentOf,
		partsOf,
		stageOf,
		statuses,
		valueModeOf,
		valueText,
		valuedLine
	} from '$lib/assets.js';
	import { shell, status } from '$lib/state.svelte.js';
	import { assetControl } from '$lib/holdings.js';
	import { countedShare, reachNote } from '$lib/reach.js';
	import { sphereName } from '$lib/rows.js';
	import { removeAsset, saveAssetStage, setAssetGroup } from '$lib/live.js';
	import { Select } from '$lib/kit';
	import { isLastMoneyAccount, LAST_MONEY_MESSAGE } from '$lib/foundations.js';
	import { isMoneyCategory } from '$lib/money.js';
	import AssetWork from '$lib/AssetWork.svelte';

	// Its group (wave 22): for browsing only; adds no value.
	const groupOptions = $derived(
		Object.entries(currentBook().groups ?? {}).map(([value, g]) => ({ value, label: g.name }))
	);
	let groupPick = $state('');
	$effect(() => {
		groupPick = currentBook().assets[String($page.params.id ?? '')]?.group ?? '';
	});
	let movingGroup = $state(false);
	/** @param {string} g */
	async function pickGroup(g) {
		movingGroup = true;
		await setAssetGroup(String($page.params.id ?? ''), g);
		movingGroup = false;
	}

	// The signed-in account's organizations once loaded, the sample ones otherwise.
	const ORGS = /** @type {Record<string, any>} */ (currentBook().orgs);

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();

	// The layout load has already refused an id that is not in the book.
	const id = $derived($page.params.id ?? '');
	const a = $derived(data.asset);
	const why = $derived(attention(id));
	const marks = $derived(statuses(a));
	const owners = $derived(ownersOf({ cls: 'asset', id }));
	// Who decides and manages it, directly and up the chain ("Through B").
	const control = $derived(assetControl(id, currentBook()));
	// Control has its own rows below, so the Owner row names owners only.
	const ownerMeta = $derived(
		ownerLine(id)
			.split(', ')
			.filter((s) => !/ · Control$/.test(s))
			.join(', ') || 'Only controlled, no owner written down'
	);
	// Seen through a sphere (step 5): the share it counts, and how.
	const share = $derived(countedShare(id, shell.sphere, currentBook()));
	const via = $derived(reachNote({ cls: 'asset', id }, shell.sphere, currentBook()));
	const shareText = $derived.by(() => {
		if (shell.sphere === 'all' || share >= 1 || a.value === null) return '';
		const part = Number((a.value * share).toFixed(2));
		const of = isMoneyUnit(a) ? `${money(part)} of ${money(a.value)}` : `${part.toLocaleString('en-US')} of ${valueWithUnit(a)}`;
		return [of, via].filter(Boolean).join(' · ');
	});
	const owed = $derived(owedAgainst(id));
	const fig = $derived(assetEquity(id));
	const history = $derived(events(id));
	const row = $derived(assetRow(id));
	const parent = $derived(parentOf(id));
	const parentAsset = $derived(parent ? assetOf(parent) : null);
	const parts = $derived(partsOf(id).map((p) => assetRow(p)));
	const byParts = $derived(valueModeOf(a) === 'parts');
	// Licenses (wave 24), both sides: what this is licensed out of, and the
	// licenses granted out of it, each with who holds it.
	const licensedFrom = $derived(a.licensedFrom ? assetOf(a.licensedFrom) : null);
	const granted = $derived(activeAssets().filter((x) => x.licensedFrom === id));
	/** @param {Date|null|undefined} d */
	const endsText = (d) => (d ? `ends ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}` : '');
	const headMeta = $derived(
		(a.storage || '').trim() ||
			(a.blurb || '').replace(/\s*Nobody has been written down as its owner\.?/i, '').trim()
	);
	const valueFact = $derived(
		byParts && row.rollup
			? `${valueText(row.rollup)} · sum of its parts`
			: parent && valueModeOf(parentAsset) === 'whole'
				? `${fig.value === null ? 'No value yet' : money(fig.value)} · counted in ${parentAsset?.name}`
				: fig.value === null
					? isMoneyCategory(a.category)
						? 'No balance yet'
						: 'No value yet'
					: valuedLine(a)
	);

	const loanHref = $derived.by(() => {
		const orgOwner = owners.find((l) => l.role === 'Owner' && l.owner.cls === 'organization');
		const borrower = orgOwner?.owner.id ?? currentBook().chief ?? '';
		const q = new URLSearchParams({ asset: id });
		if (borrower) q.set('borrower', borrower);
		return withNext(`/records/money/liabilities/new?${q}`, `/records/assets/${id}`);
	});

	const ownerHref = $derived(
		owners.length === 1
			? `/records/ownership/${owners[0].id}`
			: owners.length
				? `/records/ownership?owned=${id}`
				: `/records/ownership/add?owned=${id}`
	);

	const at = $derived(ASSET_STAGES.findIndex((s) => s.key === stageOf(a)));
	const lastMoney = $derived(isLastMoneyAccount(id, currentBook()));

	let deleting = $state(false);
	let staging = $state(false);

	/** @param {import('$lib/assets.js').AssetStage} stage */
	async function moveStage(stage) {
		if (staging || stage === stageOf(a)) return;
		staging = true;
		await saveAssetStage(id, stage);
		staging = false;
	}

	async function remove(opts = {}) {
		if (deleting) return;
		deleting = true;
		const ok = await removeAsset(id, opts);
		deleting = false;
		if (ok) goto('/records/assets');
	}

	const facts = $derived([
		{ label: 'Rights', value: a.rights || '—' },
		{ label: 'Period', value: a.period || '—' },
		{ label: 'Tangibility', value: a.tangibility },
		{ label: 'Liquidity', value: a.liquidity },
		{ label: 'Inventory', value: a.inventory },
		{ label: 'Quantity', value: String(a.quantity) }
	]);
</script>

<svelte:head><title>{a.name} · Chief</title></svelte:head>

<Screen back="/records/assets/in/{a.category}" backLabel="Back to {a.category === 'money' ? 'Money' : categoryName(a.category)}" nav={false}>
	<section class="blk">
		<div class="title-row">
			<PageHead plain eyebrow={categoryName(a.category)} title={a.name} meta={headMeta} />
			<a class="edit" href="/records/assets/{id}/edit" aria-label="Edit {a.name}">Edit</a>
		</div>
		{#if marks.length}<Chips t="warm" items={marks} active={-1} />{/if}
		<SphereTags keys={assetSpheres(id)} />
		<!-- Its group: the whole it belongs to on the Asset home (a book, an app, a property). -->
		{#if status.source === 'live'}
			<div class="group-pick">
				{#if groupOptions.length}
					<Select label="Group" options={groupOptions} placeholder="Not in a group" bind:value={groupPick} onchange={pickGroup} />
				{:else}
					<p class="group-none">Not in a group yet.</p>
				{/if}
				<a class="add-part" href={withNext('/records/groups/new', `/records/assets/${id}`)}>+ New group</a>
			</div>
		{:else if a.group && currentBook().groups?.[a.group]}
			<Row t="warm" href="/records/groups/{a.group}" title="Group" meta={currentBook().groups?.[a.group]?.name ?? ''} trailing="›" />
		{/if}

		<Tabs
			items={ASSET_STAGES.map((s) => s.label)}
			active={at < 0 ? 0 : at}
			onpick={(i) => moveStage(ASSET_STAGES[i].key)}
		/>
		{#if stageOf(a) === 'done'}
			<Banner title="Done" meta="No longer an asset. The record and its history stay." />
		{:else if why.length}
			<Alert title="Needs attention" meta={why.join(' · ')} />
		{/if}
	</section>
	{#if stageOf(a) !== 'done' && !isMoneyCategory(a.category)}
		<!-- Its work first: tasks on it, who does them, and + Task with an organization. -->
		<AssetWork {id} name={a.name} />
	{/if}
	<section class="blk">
		<Row
			t="warm"
			href={ownerHref}
			title="Owner"
			meta={owners.length ? ownerMeta : 'Nobody has been written down as its owner'}
			trailing={owners.length ? '›' : 'Add'}
		/>
		{#each control as r (r.node.id)}
			<Row
				t="cool"
				href="/organizations/{r.node.id}"
				title="Control · {ORGS[r.node.id]?.name ?? 'Organization'}"
				meta={r.direct ? r.note || 'Decides and manages' : `Through ${r.via.join(' → ')}`}
				trailing="›"
			/>
		{/each}
		{#if shareText}
			<Row t="warm" title="Counted in {sphereName(shell.sphere)}" meta={shareText} />
		{/if}
		<Facts
			items={!isMoneyUnit(a)
				? [
						{ label: 'Value', value: valueWithUnit(a) },
						{ label: 'Counted in', value: `${ASSET_UNITS.find((u) => u.key === a.unit)?.label ?? a.unit} · never added to money totals` }
					]
				: isMoneyCategory(a.category)
				? [
						{ label: 'Balance', value: valueFact },
						{ label: 'Owed against it', value: money(fig.owed) },
						...(fig.value === null
							? []
							: [{ label: 'Equity (after debts)', value: money(fig.equity ?? fig.value) }])
					]
				: [
						{ label: 'Value', value: valueFact },
						{ label: 'Owed against it', value: money(fig.owed) },
						{
							label: 'Equity (after debts)',
							value: fig.equity === null ? '—' : money(fig.equity)
						}
					]}
		/>
		<!-- The screen's one full-width action (audit M2). The rest sit on
		     their section heads or in the title row. -->
		<Btn t="warm" href={withNext(`/records/assets/${id}/valuation`, `/records/assets/${id}`)} label="Update value" />
		{#if parent && parentAsset}
			<Row
				t="warm"
				href="/records/assets/{parent}"
				title="Part of"
				meta="{parentAsset.name} · {valueModeOf(parentAsset) === 'whole'
					? 'valued as a whole'
					: 'adds up its parts'}"
				trailing="›"
			/>
		{/if}
		{#if parts.length}
			<SectionHead label="Parts" t="warm" count={parts.length} />
			{#each parts as p (p.id)}
				<Row
					t="warm"
					href="/records/assets/{p.id}"
					title={p.name}
					meta={p.value === null ? 'No value recorded' : money(p.value)}
					flag={p.value === null && byParts ? 'Needs value' : ''}
					trailing="›"
				/>
			{/each}
			{#if !byParts}
				<Blank>Valued as a whole: the parts’ own figures are shown, not added again.</Blank>
			{/if}
		{/if}
		{#if status.source === 'live'}
			<a class="add-part" href={withNext(`/records/assets/new?parent=${id}${a.group ? `&group=${a.group}` : ''}`, `/records/assets/${id}`)}>+ Add a part</a>
		{/if}
		{#if a.tangibility === 'Tangible'}
			<Row
				t="warm"
				href={status.source === 'live' ? null : `/records/assets/${id}/movement`}
				title={status.source === 'live' ? 'Storage' : 'Storage and movement'}
				meta={a.storage || 'Not recorded'}
				trailing={status.source === 'live' ? '' : a.movement ? '⚠' : '›'}
			/>
		{/if}
	</section>
	<section class="blk">
		<SectionHead label="Owed against it" t="warm" count={owed.length} action={{ href: loanHref, label: '+ Add', aria: 'Add a loan or mortgage against this' }} />
		{#each owed as l (l.id)}
			<Row
				t="warm"
				href={withNext(`/records/money/liabilities/${l.id}`, `/records/assets/${id}`)}
				title={l.name}
				meta="{money(l.balance)} left · {l.lender ? ORGS[l.lender]?.name : 'lender not linked'}"
				trailing="›"
			/>
		{:else}
			<Blank>Nothing is owed against it.</Blank>
		{/each}
		<a class="add-part" href={withNext(`/work/tasks/new?asset=${id}`, `/records/assets/${id}`)}>+ Add a task for this asset</a>
	</section>
	{#if licensedFrom || granted.length || status.source === 'live'}
		<section class="blk">
			<SectionHead
				label="Licenses"
				t="warm"
				count={granted.length + (licensedFrom ? 1 : 0) || null}
				action={status.source === 'live' ? { href: `/records/assets/${id}/license`, label: licensedFrom ? 'Edit' : 'Set', aria: 'Record this as a license out of another asset' } : null}
			/>
			{#if licensedFrom}
				<Row
					t="warm"
					href="/records/assets/{a.licensedFrom}"
					title="Licensed out of {licensedFrom.name}"
					meta={[a.licenseTerms, endsText(a.licenseEnds)].filter(Boolean).join(' · ') || 'A right granted out of it'}
					trailing="›"
				/>
			{/if}
			{#each granted as g (g.id)}
				<Row
					t="warm"
					href="/records/assets/{g.id}"
					title={g.name}
					meta={[`Held by ${ownerLine(g.id) || 'no owner written down'}`, g.licenseTerms, endsText(g.licenseEnds)].filter(Boolean).join(' · ')}
					trailing="›"
				/>
			{/each}
			{#if !licensedFrom && !granted.length}
				<Blank>Not a license, and none granted out of it. A license is an asset of its own: make it, then set what it is granted out of.</Blank>
			{/if}
		</section>
	{/if}
	<section class="blk">
		<SectionHead label="Linked endeavors" t="cool" count={a.endeavors.length} />
		{#each a.endeavors as e (e)}
			<Row
				t="cool"
				href="/work/endeavors/{e}"
				title={ENDEAVORS[e]?.name ?? e}
				meta={ENDEAVORS[e]?.next ? `Next: ${ENDEAVORS[e].next}` : ''}
				trailing="↗"
			/>
		{:else}
			<Blank>Not tied to an endeavor.</Blank>
		{/each}
	</section>
	<section class="blk">
		<SectionHead label="Timeline" t="warm" count={history.length} action={history.length > 3 ? { href: `/records/assets/${id}/timeline`, label: 'See all' } : null} />
		{#each history.slice(0, 3) as h (h.key)}
			<Row t="warm" title={h.line || h.type} meta={showDays(h.when)} />
		{:else}
			<Blank>Nothing recorded yet.</Blank>
		{/each}
	</section>
	<section class="blk">
		<SectionHead label="Claims & files" t="warm" count={a.claims.length} action={{ href: `/records/assets/${id}/proof/new`, label: '+ Add', aria: 'Add proof' }} />
		{#each a.claims as c (c.kind)}
			<Row
				t="warm"
				href="/records/assets/{id}/proof"
				title={c.kind}
				meta={c.detail}
				trailing={c.verified ? '✓' : '—'}
			/>
		{:else}
			<Blank>No proof on file yet. Add a deed, title or other document if you have one.</Blank>
		{/each}
	</section>
	<section class="blk">
		<SectionHead label="Attributes" t="warm" action={{ href: `/records/assets/${id}/details`, label: 'Edit', aria: 'Edit attributes' }} />
		<Facts items={facts} />
	</section>
	<section class="blk">
		{#if status.source === 'live'}
			{#if lastMoney}
				<Note>{LAST_MONEY_MESSAGE}</Note>
			{:else}
				<ConfirmDelete
					label="Delete asset"
					title="Delete {a.name}?"
					meta="Its valuations, claims and ownership links go with it. If another asset, jot or liability still points at it, Chief will say so."
					busy={deleting}
					error={status.error}
					blocked={status.blocked}
					onunlink={() => remove({ unlink: true })}
					onconfirm={remove}
				/>
			{/if}
		{/if}
		<a class="add-part" href="/jot">Jot an asset update</a>
	</section>
</Screen>

<style>
	.title-row {
		display: flex;
		align-items: flex-start;
		gap: 10px;
	}
	.title-row > :global(:first-child) {
		flex: 1;
		min-width: 0;
	}
	.edit {
		flex: none;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		padding: 0 16px;
		margin-top: 4px;
		border-radius: 999px;
		font-weight: 700;
		font-size: 15px;
		color: var(--on-field);
		text-decoration: none;
		background: rgba(255, 255, 255, 0.12);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.35);
	}
	.group-pick {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.group-none {
		margin: 0 4px;
		font-size: 14px;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.add-part {
		align-self: flex-start;
		min-height: 44px;
		display: inline-flex;
		align-items: center;
		padding: 0 4px;
		font-size: 14px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	/* Each section (its head and its rows) holds together at 6px; the
	   sections sit 12px apart, so where one ends and the next starts reads
	   at a glance. */
	.blk {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.blk + .blk {
		margin-top: 1px;
	}
</style>
