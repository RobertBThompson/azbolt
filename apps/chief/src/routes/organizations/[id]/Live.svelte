<script>
	/**
	 * One of the account's own organizations.
	 *
	 * The top layer of a card on the People tab (Robert, 2 Dec: "the top
	 * layer is a LinkedIn type layer"): its type, what it is for, the
	 * spheres it works in, its open tasks, the endeavors it carries, what
	 * it holds, and the jots filed for it. A person's own organization has
	 * a switch to the layer below, the person behind it.
	 * Members, rights and stewardship appear in the sample view because
	 * they are designed; they are left off here until there are records
	 * behind them, rather than drawn empty.
	 */
	import { goto } from '$app/navigation';
	import Screen from '$lib/shell/Screen.svelte';
	import {
		Alert,
		Blank,
		Btn,
		Field,
		Note,
		Row,
		SectionHead,
		SpherePick,
		TypeBadge,
		Delete
	} from '$lib/kit';
	import LensSwitch from '$lib/shell/LensSwitch.svelte';
	import { assetsHeldBy } from '$lib/assets.js';
	import { openBook } from '$lib/book.svelte.js';
	import { openTasksOf, progressOf, taskLine } from '$lib/work.js';
	import { LINKS, ORGS } from '$lib/assets.js';
	import { book } from '$lib/book.svelte.js';
	import {
		USUAL_SHARES,
		holdingsOf,
		managersOfOrg,
		ownersOfOrg,
		shareLine,
		sharesOf,
		whoDecides
	} from '$lib/partners.js';
	import { page } from '$app/state';
	import { needsAction, ruleLine } from '$lib/rules.js';
	import { jotsFor } from '$lib/pb.js';
	import { sphereOf } from '$lib/spheres.svelte.js';
	import { open as openWork, work } from '$lib/work.svelte.js';
	import { destroy, updateOrganization } from '$lib/pb.js';
	import { orgType } from '$lib/orgtypes.js';
	import TypePick from '../TypePick.svelte';

	/** @type {{ org: import('$lib/pb.js').OrgRow }} */
	let { org: first } = $props();

	// Keyed on the record id by the page, so the first value is the only one.
	// svelte-ignore state_referenced_locally
	let org = $state(first);
	const type = $derived(orgType(org.code));
	const rulesOf = $derived(work.rules.filter((rl) => rl.organizations.includes(org.id)));

	openWork();
	/* Every jot filed for it, waiting or done with, so none is lost. */
	// Read once, for the record this page was opened on.
	// svelte-ignore state_referenced_locally
	const filed = jotsFor(org.id);
	const carries = $derived(
		work.endeavors.filter((e) => e.organization === org.id && e.stage !== 'Done')
	);
	const open = $derived(openTasksOf(org.id, work.tasks, work.endeavors));
	/* What it holds, once the asset book is open. */
	let bookOpen = $state(false);
	// svelte-ignore state_referenced_locally
	const held = openBook().then(() => {
		bookOpen = true;
		return assetsHeldBy(org.id).length;
	});

	/* Owners and managers (stakes and sight, step 3), once the book is open. */
	const links = $derived(bookOpen ? (void book.source, [...LINKS]) : []);
	const owners = $derived(ownersOfOrg(org.id, links));
	const managers = $derived(managersOfOrg(org.id, links));
	const holdings = $derived(holdingsOf(org.id, links));
	const people = $derived(new Set(work.orgs.filter((o) => o.person || o.self).map((o) => o.id)));
	const decides = $derived(whoDecides(org.id, links, people));
	const units = $derived(org.units || USUAL_SHARES);
	const shareHeld = $derived(owners.reduce((n, l) => n + (l.units ?? 0), 0));
	/** The link just added, ringed. */
	const added = $derived(page.url.searchParams.get('added') ?? '');
	/** @param {string} id */
	const nameOf = (id) => {
		const o = work.orgs.find((x) => x.id === id);
		return o ? (o.self ? `${o.name} (you)` : o.name) : 'An organization';
	};
	/** @param {string} id */
	const endeavorName = (id) => work.endeavors.find((e) => e.id === id)?.name ?? 'one endeavor';
	/** Where a link's other end is read: a person's page, or the organization's. @param {string} id */
	const hrefOf = (id) => {
		const o = work.orgs.find((x) => x.id === id);
		return o?.person ? `/people/${o.person}` : `/organizations/${id}`;
	};
	/* A person's own organization is spoken of as them, not "it". */
	const it = $derived(org.self ? 'you' : org.person ? 'them' : 'it');
	/** The two layers of a person's card, when this is a person's own. */
	const layers = $derived(
		org.person
			? [
					{ label: 'Organization', href: `/organizations/${org.id}`, icon: 'sphere' },
					{ label: 'Personal', href: `/people/${org.person}`, icon: 'user' }
				]
			: []
	);
	/** @param {string} id */
	function endeavorLine(id) {
		const p = progressOf(id, work.tasks);
		return p.total ? `${p.done} of ${p.total} done` : 'No tasks yet';
	}

	let editing = $state(false);
	let name = $state('');
	let code = $state('');
	let charter = $state('');
	let busy = $state(false);
	let fault = $state('');

	function edit() {
		name = org.name;
		code = org.code;
		charter = org.charter;
		fault = '';
		editing = true;
	}

	/** @param {any} err */
	const why = (err) =>
		err?.response?.data?.name
			? 'Another organization already has that name.'
			: err?.message || 'The server did not answer.';

	async function save() {
		if (!name.trim() || busy) return;
		busy = true;
		fault = '';
		try {
			org = await updateOrganization(org.id, {
				name: name.trim(),
				code,
				charter: charter.trim()
			});
			editing = false;
		} catch (err) {
			fault = why(err);
		}
		busy = false;
	}

	/** @param {string[]} next */
	async function place(next) {
		const before = org.spheres;
		org = { ...org, spheres: next };
		fault = '';
		try {
			org = await updateOrganization(org.id, { spheres: next });
		} catch (err) {
			org = { ...org, spheres: before };
			fault = why(err);
		}
	}
</script>

<svelte:head><title>{org.name} · Chief</title></svelte:head>

<Screen back="/people">
	{#if layers.length}
		<LensSwitch label="Layer" replace items={layers} at="/organizations/{org.id}" />
	{/if}
	{#if editing}
		<form
			class="form"
			onsubmit={(e) => {
				e.preventDefault();
				save();
			}}
		>
			<Field label="Name" bind:value={name} required />
			{#if !org.self && !org.person}<TypePick bind:value={code} />{/if}
			<Field label="What it is for" bind:value={charter} lines={3} />
			{#if fault}<Alert title="Not saved" meta={fault} />{/if}
			<Btn
				t="cool"
				type="submit"
				label={busy ? 'Saving…' : 'Save changes'}
				disabled={busy || !name.trim()}
			/>
			<Btn primary={false} label="Cancel" onclick={() => (editing = false)} />
		</form>
	{:else}
		<header class="head">
			<div class="line">
				<TypeBadge code={org.code} />
				{#if org.self}<span class="persp">You</span>{/if}
			</div>
			<h1>{org.name}</h1>
			{#if org.charter}<p class="charter">{org.charter}</p>{/if}
		</header>

		<SectionHead
			label={org.person ? 'Which spheres are they in?' : 'Which spheres does it work in?'}
			t="cool"
			count={org.spheres.length}
		/>
		<SpherePick picked={org.spheres} onchange={place} />

		<!-- Who decides, and who owns it (stakes and sight, step 3). A person,
		     and you, decide for themselves and are owned by nobody. -->
		{#if bookOpen && !org.person && !org.self}
			{#if !decides.living}
				<Alert
					title="Nobody decides for this"
					meta={decides.none
						? 'No manager is recorded. Add who decides for it: control ends in a person.'
						: 'Its managers do not lead to a living person. Add a person who decides.'}
				/>
			{/if}
			<SectionHead label="Who decides" count={managers.length} />
			{#each managers as l (l.id)}
				<Row
					title={nameOf(l.owner.id)}
					meta={l.endeavor
						? `Manages ${endeavorName(l.endeavor)} only`
						: 'Manages the whole organization'}
					href="/records/ownership/{l.id}"
					trailing="›"
					marked={l.id === added}
				/>
			{/each}
			<Btn
				t="cool"
				primary={!managers.length}
				label="Add a manager"
				href="/organizations/{org.id}/partners/add?role=Manager"
			/>

			<SectionHead label="Who owns it" count={owners.length} />
			{#each owners as l (l.id)}
				<Row
					title={nameOf(l.owner.id)}
					meta={shareLine(l.units, units)}
					href="/records/ownership/{l.id}"
					trailing="›"
					marked={l.id === added}
				/>
			{/each}
			{#if owners.length}
				<p class="why">
					Split into {units === USUAL_SHARES ? 'the usual 10,000 shares' : `${units} shares`}; {shareHeld ===
					units
						? 'all of them held'
						: `${shareHeld} held, ${units - shareHeld} not`}.
				</p>
			{/if}
			<Btn
				t="cool"
				primary={false}
				label="Add an owner"
				href="/organizations/{org.id}/partners/add?role=Owner"
			/>
		{/if}
		{#if bookOpen && holdings.length}
			<SectionHead label="Owns part of, or manages" count={holdings.length} />
			{#each holdings as l (l.id)}
				<Row
					title={nameOf(l.owned.id)}
					meta={l.role === 'Owner'
						? `Owns ${shareLine(l.units, sharesOf(l.owned.id, ORGS))}`
						: l.endeavor
							? `Manages ${endeavorName(l.endeavor)} only`
							: 'Manages it'}
					href={hrefOf(l.owned.id)}
					trailing="›"
				/>
			{/each}
		{/if}

		<div id="work"></div>
		<SectionHead label="Open tasks" count={open.length} />
		{#each open as t (t.id)}
			<Row
				title={t.name}
				meta={taskLine(t, work.endeavors)}
				href="/work/tasks/{t.id}"
				trailing="›"
			/>
		{:else}
			<Blank>No open task is under {it}.</Blank>
		{/each}
		<!-- UX Level 2: start a task for them. Tasks tie to the organization,
		     a person's own included ("I tie tasks and assets to the Person Org"). -->
		<Btn
			t="cool"
			primary={false}
			label="Add a task for {org.self ? 'yourself' : org.name}"
			href="/work/tasks/new?organization={org.id}"
		/>

		<!-- Rules are held by organizations (UX levels: "hold Rules"). Only
		     shown once one is tied, so an organization with none is not
		     told so. -->
		{#if rulesOf.length}
			<SectionHead label="Rules it is under" count={rulesOf.length} />
			{#each rulesOf as rl (rl.id)}
				<Row
					t={needsAction(rl) ? 'alert' : 'neutral'}
					title={rl.text}
					meta={ruleLine(rl, work.tasks, work.orgs)}
					href="/work/rules/{rl.id}"
					trailing="›"
				/>
			{/each}
		{/if}

		<SectionHead label="Endeavors it carries" count={carries.length} />
		{#each carries as e (e.id)}
			<Row title={e.name} meta={endeavorLine(e.id)} href="/work/endeavors/{e.id}" trailing="›" />
		{:else}
			<Blank>No endeavor is under {it} yet.</Blank>
		{/each}
		{#await held then count}
			<Row
				title={org.person ? 'What they hold' : org.self ? 'What you hold' : 'What it holds'}
				meta={count
					? `${count} asset${count === 1 ? '' : 's'}, its shares and its net worth`
					: 'No assets yet: its shares and net worth'}
				href="/records/ownership?org={org.id}"
				icon="asset"
				hue="blue"
				trailing="›"
			/>
		{/await}

		<SectionHead label="Jots filed for {it}" />
		{#await filed then list}
			{#each list as j (j.id)}
				<Row
					title={j.text}
					meta={[
						j.sphere ? sphereOf(j.sphere).label : '',
						j.task ? 'made a task' : j.cleared ? 'kept on record' : 'waiting under Task it'
					]
						.filter(Boolean)
						.join(' · ')}
					href={j.task ? `/work/tasks/${j.task}` : j.cleared ? null : `/jot/${j.id}`}
					trailing={j.cleared && !j.task ? '' : '›'}
				/>
			{:else}
				<Blank>No jot is filed for {it} yet.</Blank>
			{/each}
		{:catch}
			<Blank>Its jots could not be read just now.</Blank>
		{/await}

		<SectionHead label="Standing" />
		<dl class="standing">
			<div>
				<dt>Type</dt>
				<dd>{org.code ? `${type.code} · ${type.name}` : 'Not chosen yet: choose it under Edit'}</dd>
			</div>
			<div>
				<dt>Identified by</dt>
				<dd>{type.identification}</dd>
			</div>
		</dl>

		{#if fault}<Alert title="Not saved" meta={fault} />{/if}

		<Btn t="cool" label="Edit" onclick={edit} />
		{#if !org.self}
			<Delete
				what={org.name}
				warn="Its ownership links go with it."
				ondelete={async () => {
					await destroy('organizations', org.id);
					await goto('/people', { replaceState: true });
				}}
			/>
		{/if}
		{#if org.self}
			<Note>
				This is you, as an organization. Nobody owns anything in person, so what you hold is held by
				this, and what you owe is owed by it.
			</Note>
		{:else}
			<Note>
				{type.controls
					? 'An individual is the only type that can control, being the only one that is itself an intelligence.'
					: `A ${type.name} does not control on its own. It governs how individuals are tied together and how assets move among them.`}
			</Note>
		{/if}
	{/if}
</Screen>

<style>
	.why {
		margin: -4px 4px 0;
		font-size: 14px;
		line-height: 1.4;
		color: var(--label-ink, rgba(255, 255, 255, 0.86));
	}
	.form {
		display: contents;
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
	.head h1 {
		margin: 7px 0 0;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 31px;
		line-height: 1.1;
		color: var(--on-field);
		letter-spacing: -0.015em;
		text-shadow: var(--on-field-shade);
	}
	.charter {
		margin: 4px 0 0;
		font-size: 16px;
		line-height: 1.45;
		color: var(--on-field-2);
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
</style>
