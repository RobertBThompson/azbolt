<script>
	/**
	 * F1 Directory — Organization.
	 *
	 * Laid out the way the Lexicon defines an Organization: a type, a
	 * charter, the life Spheres it operates in, its members, and — kept
	 * apart on purpose — its two capacities.
	 *
	 * Asset Rights and Action Stewardship are never one list. Rights say
	 * what it may hold and claim; Stewardship says what it is answerable
	 * for having done. An Organization can steward actions over Assets it
	 * holds no right in (a manager, a trustee, a committee) and hold
	 * rights in Assets it never touches. Collapsing them would lose the
	 * distinction that makes a manager not an owner.
	 *
	 * Control is shown only where the vocabulary permits it. C is the
	 * only type that is itself an intelligence; every other type is a
	 * combination of Organizations, so what it shows is how Cs are tied
	 * together, not an intelligence of its own.
	 *
	 * Its spheres are where everything it holds and does is placed
	 * (decision 16): its assets, endeavors and tasks have none of their
	 * own. Signed in, they can be changed here, and this can be made the
	 * Chief's own organization.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, ConfirmDelete, Field, Level, Note, PageHead, Row, SectionHead, Select, SphereTags, Stats, TypeBadge, lossTone } from '$lib/kit';
	import ContactActions from '$lib/ContactActions.svelte';
	import { PEOPLE } from '$lib/data.js';
	import { orgType, perspective } from '$lib/orgtypes.js';
	import { currentBook, money, short, orgSpheres, orgWorth, ownedBy, ownersOf, runwayFor } from '$lib/assets.js';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { endeavorRows, stateOf, taskOrg, taskRows } from '$lib/tasks.js';
	import { goto } from '$app/navigation';
	import { returnTo, withNext } from '$lib/nav.js';
	import { makeChief, removeOrganization, saveAssociate, saveIsMe, saveOrganization, saveOrgSpheres, saveOutside } from '$lib/live.js';
	import { page } from '$app/stores';
	import { BRANCHES, personOfOrg } from '$lib/personorg.js';
	import Holdings from './Holdings.svelte';

	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	const live = status.source === 'live';

	const id = $derived($page.params.id ?? '');
	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const org = $derived(data.org);
	const type = $derived(orgType(org.code));
	const persp = $derived(
		perspective({ ...org, isMe: /** @type {any} */ (currentBook().orgs)[id]?.isMe, isChief: /** @type {any} */ (currentBook().orgs)[id]?.isChief })
	);
	// A Person Org's other side: the contact card with the same name.
	const contact = $derived(personOfOrg(id, book));
	const contactKnown = $derived(Boolean(contact && (work.people[contact] || /** @type {Record<string, any>} */ (PEOPLE)[contact])));

	/** @param {string} who */
	const nameOf = (who) =>
		who === 'me' ? 'You' : (/** @type {Record<string, any>} */ (PEOPLE)[who]?.name ?? ORGS[who]?.name ?? who);

	// Spheres of its own, or (when it names none) the ones it sits under.
	const inherited = $derived(org.spheres.length ? [] : orgSpheres(id, book));
	const endeavors = $derived(endeavorRows(work.endeavors, id));
	let editing = $state(false);
	/** @type {string[]} */
	let picked = $state([]);
	let busy = $state(false);
	let orgName = $state('');
	let orgBlurb = $state('');
	let editingOrg = $state(false);
	$effect(() => {
		orgName = org.name;
		orgBlurb = org.charter ?? org.blurb ?? '';
	});
	async function saveOrg() {
		if (!orgName.trim() || busy) return;
		busy = true;
		const ok = await saveOrganization(id, { name: orgName.trim(), blurb: orgBlurb.trim() });
		busy = false;
		if (ok) editingOrg = false;
	}
	async function removeOrg(opts = {}) {
		if (busy) return;
		busy = true;
		const ok = await removeOrganization(id, opts);
		busy = false;
		if (ok) goto(returnTo($page.url, '/organizations'));
	}
	/** @param {string} key */
	const toggle = (key) => (picked = picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key]);
	async function saveSpheres() {
		busy = true;
		if (await saveOrgSpheres(id, picked)) editing = false;
		busy = false;
	}
	async function chief() {
		busy = true;
		await makeChief(id);
		busy = false;
	}

	// The same links the Asset tab reads, counted from this organization's
	// side: what it holds, and what holds it.
	const owns = $derived(ownedBy({ cls: 'organization', id }).length);
	const heldBy = $derived(ownersOf({ cls: 'organization', id }).length);
	const worth = $derived(orgWorth(id));
	const run = $derived(runwayFor(id));
	const runLine = $derived(
		run.months === null ? 'Open' : run.months >= 24 ? `${Math.round(run.months / 12)} years` : `${Math.round(run.months * 10) / 10} months`
	);
	// Its own tasks, and those it does for someone else ("Done by").
	const orgTasks = $derived(
		taskRows(work.tasks).filter(
			(t) => stateOf(t) !== 'done' && (taskOrg(t, work.endeavors) === id || t.doneBy === id)
		)
	);
	// A jot that names a person shows on both sides (4 Dec 2026): here, on
	// their Person Org, as well as on their contact card.
	const jotsAbout = $derived(
		contact ? Object.entries(work.jots).filter(([, j]) => (j.people ?? []).includes(contact)) : []
	);
	// "This is me" / ours (wave 20): shown as Us. The Chief's own always is.
	const liveOrg = $derived(/** @type {Record<string, any>} */ (currentBook().orgs)[id]);
	const markedUs = $derived(Boolean(liveOrg?.isMe));
	let markingUs = $state(false);
	// Outside your world (wave 20): kept out of the front views.
	const isOutside = $derived(Boolean(liveOrg?.outside));
	let markingOutside = $state(false);
	async function toggleOutside() {
		if (!live || markingOutside) return;
		markingOutside = true;
		await saveOutside(id, !isOutside);
		markingOutside = false;
	}
	// Associate side (wave 21): work email and how strong the working tie is.
	const LEVELS = [...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} of 10` }))];
	let workEmail = $state('');
	let assocPick = $state('');
	let savingAssoc = $state(false);
	$effect(() => {
		workEmail = liveOrg?.workEmail ?? '';
		assocPick = liveOrg?.associateLevel ? String(liveOrg.associateLevel) : '';
	});
	/** @param {string} v */
	async function setAssocLevel(v) {
		await saveAssociate(id, { level: v ? Number(v) : null });
	}
	async function saveWorkEmail() {
		if (savingAssoc) return;
		savingAssoc = true;
		await saveAssociate(id, { workEmail });
		savingAssoc = false;
	}
	async function toggleUs() {
		if (!live || markingUs) return;
		markingUs = true;
		await saveIsMe(id, !markedUs);
		markingUs = false;
	}
	/** @param {string} who */
	function personHref(who) {
		if (!who || who === 'me') return null;
		return `/people/${who}`;
	}
</script>

<svelte:head><title>{org.name} · Chief</title></svelte:head>

<Screen back="/organizations" backLabel="Back to Organizations" nav={false}>
	<header class="head">
		<div class="line">
			<TypeBadge code={org.code} />
			<span class="persp">{persp}</span>
		</div>
		<PageHead plain title={org.name} meta={org.charter} />
		{#if contactKnown}
			<p class="side">{BRANCHES.associate.long}. Tasks and assets are tied here. <a href="/people/{contact}">Open their {BRANCHES.contact.label.toLowerCase()} side ›</a></p>
		{/if}
		{#if org.resolution !== 'known'}
			<p class="res">{org.resolution} — a real record that can resolve later</p>
		{/if}
		{#if live && !liveOrg?.isChief}
			<div class="marks">
				<button type="button" class="us" aria-pressed={markedUs} onclick={toggleUs} disabled={markingUs}>
					{markedUs ? '✓ Ours: shown as Us' : contact ? 'This is me: show as Us' : 'This is ours: show as Us'}
				</button>
				{#if !contact}
					<button type="button" class="us" aria-pressed={isOutside} onclick={toggleOutside} disabled={markingOutside}>
						{isOutside ? '✓ Outside: kept out of your lists' : 'Mark as outside (a lender, a payee)'}
					</button>
				{/if}
			</div>
		{/if}
	</header>
	<Stats
		items={[
			[short(worth.net), 'Equity (after debts)', lossTone(worth.net), money(worth.net)],
			[short(worth.value), 'Asset value', '', money(worth.value)],
			[short(worth.owed), 'Owed', '', money(worth.owed)],
			[runLine, 'Runway']
		]}
	/>
	{#if worth.unvalued}
		<Note>{worth.unvalued} asset{worth.unvalued === 1 ? '' : 's'} without a value — left out of the totals above.</Note>
	{/if}
	{#if contact}
		<!-- Associate side (plan section 6): work email and level. The personal phone and email stay on the Friend side. -->
		<SectionHead label="Associate" t="cool" size="large" />
		{#if live}
			<form
				class="assoc"
				onsubmit={(e) => {
					e.preventDefault();
					saveWorkEmail();
				}}
			>
				<Field label="Work email" type="email" placeholder="name@company.com" bind:value={workEmail} />
				<Btn t="cool" primary={false} type="submit" label={savingAssoc ? 'Saving…' : 'Save work email'} disabled={savingAssoc || workEmail.trim() === (liveOrg?.workEmail ?? '')} />
			</form>
			<Select label="Associate level" options={LEVELS} placeholder="Not set" bind:value={assocPick} onchange={setAssocLevel} />
		{:else}
			<Level label="Associate" value={liveOrg?.associateLevel} />
		{/if}
		<ContactActions email={liveOrg?.workEmail ?? ''} name={org.name} emailLabel="Work email" />
	{/if}

	<Btn t="cool" href={withNext(`/work/endeavors/new?org=${id}`, `/organizations/${id}`)} label="New endeavor here" />
	<Btn t="cool" href={withNext(`/work/tasks/new?org=${id}`, `/organizations/${id}`)} label="Add a task here" />

	<SectionHead label="Spheres" t="cool" size="large" count={org.spheres.length} />
	<p class="note">Areas of living this works in. A type is not a sphere.</p>
	<SphereTags keys={org.spheres} />
	{#if inherited.length}
		<p class="note">Names none of its own, so it is in the spheres of what it sits under:</p>
		<SphereTags keys={inherited} size="sm" />
	{/if}
	{#if live}
		{#if editing}
			<div class="grid" role="group" aria-label="Spheres it works in">
				{#each shell.spheres as key (key)}
					<button type="button" class="pick" class:on={picked.includes(key)} aria-pressed={picked.includes(key)} onclick={() => toggle(key)}>
						<span class="sw" style="background:{sphereOf(key).swatch}"></span>{sphereOf(key).name}
					</button>
				{/each}
			</div>
			<Btn t="cool" label={busy ? 'Saving…' : 'Save spheres'} onclick={saveSpheres} disabled={busy} />
		{:else}
			<Btn
				primary={false}
				label="Change spheres"
				onclick={() => {
					picked = [...org.spheres];
					editing = true;
				}}
			/>
		{/if}
	{/if}

	<SectionHead label="Endeavors" t="cool" size="large" count={endeavors.length} />
	{#each endeavors as e (e.id)}
		<Row t="cool" href="/work/endeavors/{e.id}" title={e.name} meta={e.outcome} trailing="›" />
	{/each}
	{#if !endeavors.length}
		<Note>No endeavors in this organization yet.</Note>
	{/if}

	<SectionHead label="Open tasks" t="cool" size="large" count={orgTasks.length} />
	{#each orgTasks as t (t.id)}
		<Row t="cool" href={withNext(`/work/tasks/${t.id}`, `/organizations/${id}`)} title={t.name} meta={t.when} trailing="›" />
	{:else}
		<Note>No open tasks in this organization yet.</Note>
	{/each}

	{#if contact}
		<SectionHead label="Jots" t="cool" size="large" count={jotsAbout.length} />
		{#each jotsAbout as [jid, j] (jid)}
			<Row t="cool" href={withNext(`/jot/${jid}/sphere`, `/organizations/${id}`)} title={j.text} trailing="›" />
		{:else}
			<Note>No jots name this person yet.</Note>
		{/each}
	{/if}

	<Holdings {id} {live} kind="own" />
	<Holdings {id} {live} kind="control" />

	<SectionHead label="Members" t="cool" size="large" count={org.members.length} />
	{#each org.members as m (m.who)}
		<Row
			t="cool"
			href={personHref(m.who)}
			title={nameOf(m.who)}
			meta={m.role}
			trailing={personHref(m.who) ? '›' : ''}
		/>
	{:else}
		<Note>No members are written down on this organization.</Note>
	{/each}

	<SectionHead label="Asset rights" t="warm" size="large" count={org.rights.length} />
	<p class="note">What it may hold and claim.</p>
	{#if org.rights.length}
		<ul class="caps">
			{#each org.rights as r (r)}<li>{r}</li>{/each}
		</ul>
	{:else}
		<p class="empty">Holds no asset rights. That is a position, not a gap.</p>
	{/if}

	<SectionHead label="Action stewardship" t="ai" size="large" count={org.stewardship.length} />
	<p class="note">What it is answerable for having done — separate from what it owns.</p>
	{#if org.stewardship.length}
		<ul class="caps">
			{#each org.stewardship as a (a)}<li>{a}</li>{/each}
		</ul>
	{:else}
		<p class="empty">Stewards no actions yet.</p>
	{/if}

	<SectionHead label="Standing" size="large" />
	<dl class="standing">
		<div>
			<dt>Type</dt>
			<dd>{type.code} · {type.name}</dd>
		</div>
		<div>
			<dt>Identified by</dt>
			<dd>{type.identification}</dd>
		</div>
	</dl>

	<Note>
		{type.controls
			? 'An individual is the only type that can control, being the only one that is itself an intelligence.'
			: `A ${type.name} does not control on its own. It governs how individuals are tied together and how assets move among them.`}
	</Note>

	<Row
		t="warm"
		href="/records/ownership?org={id}"
		title="Ownership"
		meta="Owns {owns} · owned by {heldBy}"
		trailing="↗"
	/>
	<Row
		t="cool"
		href="/organizations/structure?org={id}"
		title="Structure"
		meta="Leadership and reporting"
		trailing="›"
	/>

	{#if live}
		{#if book.chief === id}
			<Note>This is your own organization: your net worth is its net worth.</Note>
		{:else}
			<Btn primary={false} label="Make this my own organization" onclick={chief} disabled={busy} />
		{/if}
	{/if}
	{#if status.error}<Alert title="Could not save" meta={status.error} />{/if}
	{#if live}
		{#if editingOrg}
			<Field label="Name" hint="The name people will recognize." bind:value={orgName} />
			<Field label="What it is for" lines={2} hint="One sentence is enough." bind:value={orgBlurb} />
			<Btn t="cool" label={busy ? 'Saving.' : 'Save organization'} onclick={saveOrg} disabled={!orgName.trim() || busy} />
			<Btn primary={false} label="Cancel" onclick={() => (editingOrg = false)} disabled={busy} />
		{:else}
			<Btn primary={false} label="Edit organization" onclick={() => (editingOrg = true)} />
		{/if}
		<ConfirmDelete
			label="Delete organization"
			title="Delete {org.name}?"
			meta="This cannot be undone. If endeavors, tasks, money or other records still belong to it, Chief will say so."
			busy={busy}
			error={status.error}
			blocked={status.blocked}
			onunlink={() => removeOrg({ unlink: true })}
			onconfirm={removeOrg}
		/>
	{/if}
	<Btn primary={false} href="/organizations" label="Back to organizations" />
</Screen>

<style>
	.assoc {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.marks {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 6px;
	}
	.us {
		align-self: flex-start;
		min-height: 36px;
		padding: 0 12px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink-2);
		cursor: pointer;
	}
	.us[aria-pressed='true'] {
		color: var(--tone-cool);
		border-color: color-mix(in srgb, var(--tone-cool) 55%, #ffffff);
	}
	.side {
		margin: 4px 2px 0;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--on-field-2);
		text-shadow: var(--on-field-shade);
	}
	.side a {
		color: var(--on-field);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.head {
		padding: 2px 2px 0;
	}
	.line {
		display: flex;
		align-items: center;
		gap: 9px;
		--badge-ink: var(--on-field-2);
	}
	.persp {
		margin-left: auto;
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.1em;
		color: var(--on-field-2);
	}
	.res {
		margin: 6px 0 0;
		font-family: var(--font-label);
		font-size: 13px;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #ffd0c4;
		font-weight: 700;
	}
	.note {
		margin: 0;
		font-size: 14px;
		line-height: 1.45;
		color: var(--ink-2);
		background: var(--glass-dim);
		border-radius: var(--r-xs);
		padding: 9px 13px;
		box-shadow: inset 3px 0 0 rgba(255, 255, 255, 0.95);
	}
	.caps {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 1px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		overflow: hidden;
		background: var(--line-3);
		box-shadow: var(--glass-shadow);
	}
	.caps li {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 48px;
		padding: 0 16px;
		background: var(--card);
		font-size: 16px;
		color: var(--ink);
	}
	.empty {
		margin: 0;
		padding: 13px 16px;
		border: 1.5px dashed rgba(255, 255, 255, 0.75);
		border-radius: var(--r-sm);
		font-size: 14.5px;
		color: var(--on-field);
		background: rgba(255, 255, 255, 0.14);
	}
	.standing {
		display: flex;
		flex-direction: column;
		gap: 10px;
		margin: 0;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-md);
		background: var(--glass);
		padding: 14px 16px;
		box-shadow: var(--glass-shadow);
	}
	.standing div {
		display: flex;
		flex-direction: column;
		gap: 1px;
	}
	dt {
		font-family: var(--font-label);
		font-size: 13px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--ink-3);
		font-weight: 700;
	}
	dd {
		margin: 0;
		font-size: 15.5px;
		color: var(--ink);
	}
	.grid {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 7px;
		min-height: var(--tap-min);
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font: inherit;
		font-size: 15px;
		color: var(--ink-2);
		cursor: pointer;
	}
	.pick.on {
		color: var(--ink);
		font-weight: 700;
		box-shadow: inset 0 0 0 1.5px var(--ink-3);
	}
	.sw {
		width: 11px;
		height: 11px;
		border-radius: 50%;
	}
</style>
