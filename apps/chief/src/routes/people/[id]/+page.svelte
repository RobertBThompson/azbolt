<script>
	/**
	 * F1 Directory - D3 Person.
	 *
	 * Three parts, in the order they matter: spheres, relationship, contact.
	 * Signed in, the fields save to the person's own record and the person
	 * can be deleted (what still links to them is named if the delete is
	 * blocked). Sphere chips that used to be local-only are stored too.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Btn, ConfirmDelete, Facts, Field, Icon, Level, Note, PageHead, Row, SectionHead, Select } from '$lib/kit';
	import ContactActions from '$lib/ContactActions.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo, withNext } from '$lib/nav.js';
	import { sphereOf, PLACEABLE } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { addPersonOrg, removePerson, saveFriendship, saveIsMe, savePerson } from '$lib/live.js';
	import { BRANCHES, personOrgOf } from '$lib/personorg.js';
	import { currentBook } from '$lib/assets.js';
	import { stateOf, taskOrg, taskRows } from '$lib/tasks.js';

	/** @type {{ data: import('./$types').PageData }} */
	let { data } = $props();
	const person = $derived(data.person);
	const live = $derived(status.source === 'live');

	let first = $state('');
	let last = $state('');
	let role = $state('');
	let email = $state('');
	let phone = $state('');
	let cadence = $state('');
	let notes = $state('');
	/** @type {string[]} */
	let spheres = $state([]);
	let adding = $state(false);
	let draft = $state('');
	let saving = $state(false);
	let deleting = $state(false);
	let problem = $state('');
	let deleteError = $state('');

	// Re-seed when the route changes to another person.
	$effect(() => {
		const p = person;
		first = p.first_name || p.first || '';
		last = p.last_name || '';
		role = p.role ?? '';
		email = p.email ?? '';
		phone = p.phone ?? '';
		cadence = p.cadence ?? '';
		notes = p.notes ?? '';
		spheres = [...(p.spheres ?? [])];
		adding = false;
		draft = '';
		problem = '';
	});

	/** @param {string} key */
	function toggle(key) {
		spheres = spheres.includes(key) ? spheres.filter((k) => k !== key) : [...spheres, key];
	}

	function addCustom() {
		const name = draft.trim().toLowerCase();
		if (name && !spheres.includes(name)) spheres = [...spheres, name];
		draft = '';
		adding = false;
	}

	async function save() {
		if (!live || !first.trim() || saving) return;
		saving = true;
		problem = '';
		const ok = await savePerson(person.id, {
			first_name: first.trim(),
			last_name: last.trim(),
			role: role.trim(),
			email: email.trim(),
			phone: phone.trim(),
			cadence: cadence.trim(),
			notes: notes.trim(),
			spheres
		});
		saving = false;
		if (!ok) problem = status.error || 'Could not save.';
	}

	async function remove(opts = {}) {
		if (!live || deleting) return;
		deleting = true;
		deleteError = '';
		const ok = await removePerson(person.id, opts);
		deleting = false;
		if (ok) goto(returnTo($page.url, '/people'));
		else deleteError = status.error || 'Could not delete.';
	}

	/** Spheres on offer: the Chief's own, plus any this person already has. */
	const offered = $derived([
		...[...(shell.spheres.length ? shell.spheres : PLACEABLE.filter(([k]) => k !== 'all').map(([k]) => k))],
		...spheres.filter((k) => !(shell.spheres.length ? shell.spheres : PLACEABLE.map(([pk]) => pk)).includes(k))
	]);

	/**
	 * What the relationship needs, stated as something to do. Drift is
	 * named rather than scored - "six weeks quiet" is actionable in a way
	 * that "strength: 2/5" is not.
	 * @type {Record<string, { tone: string, says: string, act: string }>}
	 */
	const STRENGTH = {
		strong: { tone: 'ai', says: 'Close and current', act: 'Nothing needed. Keep the rhythm.' },
		steady: { tone: 'cool', says: 'Steady', act: 'Next contact is already set.' },
		fading: {
			tone: 'alert',
			says: 'Drifting',
			act: 'No contact scheduled and the gap is growing.'
		},
		new: { tone: 'warm', says: 'New', act: 'One follow-up decides whether this becomes anything.' }
	};
	const rel = $derived(STRENGTH[person.strength ?? ''] ?? null);
	const display = $derived([first.trim(), last.trim()].filter(Boolean).join(' ') || person.name);
	const book = $derived(currentBook());
	const theirOrgs = $derived.by(() => {
		/** @type {{ id: string, name: string, role: string }[]} */
		const list = [];
		const seen = new Set();
		for (const [oid, raw] of Object.entries(book.orgs ?? {})) {
			const o = /** @type {{ name: string, members?: { who: string, role?: string }[] }} */ (raw);
			const mem = (o.members ?? []).find((m) => m.who === person.id);
			if (mem) {
				list.push({ id: oid, name: o.name, role: mem.role || 'Member' });
				seen.add(oid);
			}
		}
		for (const t of taskRows(work.tasks).filter((row) => row.person === person.id)) {
			const oid = taskOrg(t, work.endeavors);
			if (oid && !seen.has(oid) && book.orgs?.[oid]) {
				list.push({ id: oid, name: book.orgs[oid].name, role: 'On a task' });
				seen.add(oid);
			}
		}
		return list;
	});
	// The other side of the same name: their Person Org (associate).
	const associate = $derived(personOrgOf(person.id, book));
	let making = $state(false);
	async function makeAssociate() {
		if (!live || making) return;
		making = true;
		problem = '';
		const oid = await addPersonOrg(person.id);
		making = false;
		if (!oid) problem = status.error || 'Could not make the associate side.';
	}
	// Tasks sit on the Person Org (plan 5c): its own, and those it does for
	// someone else. Older tasks that still name the person are kept too.
	const theirTasks = $derived(
		taskRows(work.tasks).filter(
			(t) =>
				stateOf(t) !== 'done' &&
				(t.person === person.id ||
					(associate && (taskOrg(t, work.endeavors) === associate || t.doneBy === associate)))
		)
	);
	const isMe = $derived(Boolean(associate && /** @type {any} */ (book.orgs?.[associate])?.isMe));
	let markingMe = $state(false);
	// Friend side (wave 21): how close, 1–10.
	const LEVELS = [...Array.from({ length: 10 }, (_, i) => ({ value: String(i + 1), label: `${i + 1} of 10` }))];
	const friendship = $derived(work.people[person.id]?.friendship ?? null);
	let friendPick = $state('');
	$effect(() => {
		friendPick = friendship ? String(friendship) : '';
	});
	/** @param {string} v */
	async function setFriendship(v) {
		await saveFriendship(person.id, v ? Number(v) : null);
	}
	async function toggleMe() {
		if (!live || !associate || markingMe) return;
		markingMe = true;
		await saveIsMe(associate, !isMe);
		markingMe = false;
	}
	const theirJots = $derived(
		Object.entries(work.jots).filter(([, j]) => (j.people ?? []).includes(person.id))
	);
	/** @param {import('$lib/rows.js').Jot} j */
	function jotMeta(j) {
		if (j.stage === 'tasked') {
			const task = j.task ? work.tasks[j.task] : null;
			return task ? `Became a task · ${task.name}` : 'Became a task';
		}
		if (j.stage === 'sphered') {
			const org = j.org ? book.orgs?.[j.org]?.name : '';
			return org ? `Filed · ${org}` : 'Filed with an organization';
		}
		return 'Still in All life';
	}
	// A task for them goes on their Person Org, never on the person.
	const taskHref = $derived(
		withNext(associate ? `/work/tasks/new?org=${associate}` : `/work/tasks/new?who=${person.id}`, `/people/${person.id}`)
	);
	const orgLine = $derived(
		theirOrgs.length ? theirOrgs.map((o) => o.name).join(', ') : 'No organization written down'
	);
</script>

<svelte:head><title>{display} - Chief</title></svelte:head>

<Screen back="/people" backLabel="Back to People" nav={false}>
	<PageHead plain title={display} eyebrow="Person" meta={role || person.role || ''} />
	<ContactActions phone={phone || person.phone} email={email || person.email} name={display} />
	<Facts
		items={[
			{ label: 'Role', value: role || person.role || 'No role written yet' },
			{
				label: 'Organizations',
				value: orgLine,
				href: theirOrgs.length === 1 ? `/organizations/${theirOrgs[0].id}` : undefined
			}
		]}
	/>
	<div class="sides" role="group" aria-label="Two sides of {display}">
		<span class="side on">{BRANCHES.contact.long}</span>
		{#if associate}
			<a class="side" href="/organizations/{associate}">{BRANCHES.associate.long} ›</a>
		{:else if live}
			<button type="button" class="side add" onclick={makeAssociate} disabled={making}>
				{making ? 'Adding…' : `+ ${BRANCHES.associate.long}`}
			</button>
		{/if}
	</div>
	{#if !associate && live}
		<p class="note">{BRANCHES.associate.meta}</p>
	{/if}
	<!-- Friend side: how close you are. Work email and the associate level live on the Person Org. -->
	{#if live}
		<Select label="Friendship level" options={LEVELS} placeholder="Not set" bind:value={friendPick} onchange={setFriendship} />
	{:else}
		<Level label="Friendship" value={friendship} />
	{/if}
	{#if associate && live}
		<button type="button" class="me" aria-pressed={isMe} onclick={toggleMe} disabled={markingMe}>
			<span class="box" aria-hidden="true">{isMe ? '✓' : ''}</span>
			This is me
			<span class="hint">{isMe ? 'Shown as Us' : 'Shows their organization as Us'}</span>
		</button>
	{/if}
	<Btn t="cool" href={taskHref} label="Add a task for this person" />
	<a class="act-btn lead-jot" href={withNext('/jot', `/people/${person.id}`)}><Icon name="throw" size={16} /> Jot about {first || person.first || display}</a>

	<SectionHead label="Organizations" t="cool" size="large" count={theirOrgs.length} />
	{#each theirOrgs as o (o.id)}
		<Row t="cool" href="/organizations/{o.id}" title={o.name} meta={o.role} trailing="›" />
	{:else}
		<Note>No organization is linked to {display} yet.</Note>
	{/each}

	<SectionHead label="Open tasks" t="cool" size="large" count={theirTasks.length} />
	{#each theirTasks as t (t.id)}
		<Row t="cool" href={withNext(`/work/tasks/${t.id}`, `/people/${person.id}`)} title={t.name} meta={t.when} trailing="›" />
	{:else}
		<Note>No open tasks with {display}.</Note>
	{/each}

	<SectionHead label="Jots" t="cool" size="large" count={theirJots.length} />
	{#each theirJots as [jid, j] (jid)}
		<Row
			t="cool"
			href={withNext(`/jot/${jid}/sphere`, `/people/${person.id}`)}
			title={j.text}
			meta={jotMeta(j)}
			trailing="›"
		/>
	{:else}
		<Note>No jots name {display}.</Note>
	{/each}

	<SectionHead label="Spheres" t="cool" size="large" count={spheres.length} />
	<p class="note">Someone can belong to several. Add one that does not exist yet if you need to.</p>
	<div class="picks">
		{#each offered as key (key)}
			{@const s = sphereOf(key)}
			<button
				type="button"
				class="pick"
				class:on={spheres.includes(key)}
				aria-pressed={spheres.includes(key)}
				onclick={() => toggle(key)}
			>
				<span class="sw" style="background:{s.swatch}"></span>
				{s.name}
			</button>
		{/each}

		{#if adding}
			<form
				class="new"
				onsubmit={(e) => {
					e.preventDefault();
					addCustom();
				}}
			>
				<!-- svelte-ignore a11y_autofocus -->
				<input
					autofocus
					bind:value={draft}
					placeholder="Australian Rugby"
					aria-label="New sphere name"
				/>
				<button type="submit" disabled={!draft.trim()}>Add</button>
			</form>
		{:else}
			<button type="button" class="pick add" onclick={() => (adding = true)}>+ New sphere</button>
		{/if}
	</div>

	{#if rel && (person.last || person.next)}
		<SectionHead label="Relationship" t="cool" size="large" />
		<Note>
			{rel.says}. Last: {person.last || '—'}. Next: {person.next || '—'}. {rel.act}
		</Note>
	{/if}

	<SectionHead label="Contact" t="cool" size="large" />
	<Field label="First name" hint="Required to save." bind:value={first} />
	<Field label="Last name" hint="Optional." bind:value={last} />
	<Field label="Role or relationship" hint="For example: Operations lead, or Spouse." bind:value={role} />
	<Field label="Email" type="email" hint="Optional. For example: name@example.com." bind:value={email} />
	<Field label="Phone" type="tel" hint="Optional. For example: +1 555 0148." bind:value={phone} />
	<Field label="Cadence" placeholder="For example: Weekly" hint="How often you mean to be in touch." bind:value={cadence} />
	<Field label="Private notes" lines={3} hint="Only you see these." bind:value={notes} />
	{#if problem}<Alert title="Could not save" meta={problem} />{/if}
	{#if live}
		<Btn t="cool" label={saving ? 'Saving.' : 'Save person'} onclick={save} disabled={!first.trim() || saving || deleting} />
		<ConfirmDelete
			label="Delete person"
			title="Delete {display}?"
			meta="This cannot be undone. If something still links to them, Chief will say what and let you open it."
			busy={deleting}
			error={deleteError}
			blocked={status.blocked}
			onunlink={() => remove({ unlink: true })}
			onconfirm={remove}
		/>
	{:else}
		<Note>Sign in to save changes or delete this person.</Note>
	{/if}
	<Btn primary={false} href="/people" label="Back to people" />
</Screen>

<style>
	.sides {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.side {
		display: inline-flex;
		align-items: center;
		min-height: 30px;
		padding: 0 11px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass-dim);
		font: inherit;
		font-size: 13px;
		font-weight: 600;
		color: var(--ink-3);
		text-decoration: none;
	}
	.side.on {
		color: var(--tone-cool);
		font-weight: 700;
	}
	button.side {
		cursor: pointer;
	}
	.side:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.me {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 8px;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 14px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font: inherit;
		font-weight: 700;
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}
	.me .box {
		display: grid;
		place-items: center;
		width: 20px;
		height: 20px;
		border-radius: 6px;
		border: 1.5px solid var(--tone-cool);
		color: var(--tone-cool);
		font-size: 14px;
	}
	.me .hint {
		font-weight: 500;
		font-size: 13px;
		color: var(--ink-3);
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
	.picks {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.pick {
		display: flex;
		align-items: center;
		gap: 6px;
		min-height: 38px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1px solid var(--glass-line);
		background: var(--glass);
		font-family: var(--font-label);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.08em;
		color: var(--ink-3);
		cursor: pointer;
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 4px 10px -5px rgba(30, 20, 90, 0.45);
	}
	.pick.on {
		border-color: color-mix(in srgb, var(--tone-cool) 55%, #ffffff);
		background: linear-gradient(180deg, #ffffff 0%, var(--tone-cool-tint) 100%);
		color: var(--tone-cool);
		box-shadow:
			inset 0 1px 0 #ffffff,
			0 0 0 3px color-mix(in srgb, var(--tone-cool) 16%, transparent),
			0 5px 12px -5px color-mix(in srgb, var(--tone-cool) 60%, transparent);
	}
	.pick.add {
		border: 1.5px dashed rgba(255, 255, 255, 0.9);
		background: rgba(255, 255, 255, 0.16);
		box-shadow: none;
		color: var(--on-field);
	}
	.sw {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		box-shadow:
			inset 0 1px 1px rgba(255, 255, 255, 0.55),
			0 1px 3px rgba(30, 20, 90, 0.35);
	}
	.new {
		display: flex;
		gap: 5px;
	}
	.new input {
		min-height: 38px;
		width: 150px;
		border: 1px solid var(--glass-line);
		border-radius: 999px;
		padding: 0 14px;
		font-family: inherit;
		font-size: 16px;
		background: var(--glass);
		color: var(--ink);
		box-shadow: var(--glass-shadow);
	}
	.new button {
		min-height: 38px;
		padding: 0 16px;
		border: 0;
		border-radius: 999px;
		background: var(--gloss), linear-gradient(118deg, #4b8dd3 0%, #2f6aa8 45%, #204d7b 100%);
		color: #fff;
		font-family: var(--font-display);
		font-size: 14.5px;
		font-weight: 700;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.6),
			0 8px 16px -8px rgba(32, 77, 123, 0.9);
	}
	.new button:disabled {
		opacity: 0.45;
	}

	.act-btn {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: var(--tap-min);
		padding: 0 16px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-sm);
		background: var(--glass);
		font-size: 16px;
		font-weight: 600;
		color: var(--ink-2);
		text-decoration: none;
		box-shadow: var(--glass-shadow);
	}
</style>
