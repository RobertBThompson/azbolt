<script>
	/**
	 * F1 Directory - D3 Person.
	 *
	 * A switch at the top picks the side: Friend (the person: how close,
	 * how to reach them personally, their spheres and jots) or Associate
	 * (their Person Org: role, work email, organizations, tasks). Each side
	 * shows only its own fields, so the two are never mixed (Robert,
	 * 5 Dec 2026). `?side=associate` opens the Associate side.
	 * Signed in, the fields save to the person's own record and the person
	 * can be deleted (what still links to them is named if the delete is
	 * blocked). Sphere chips that used to be local-only are stored too.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { showDays } from '$lib/dates.js';
	import { Alert, Btn, ConfirmDelete, Field, Icon, Level, LevelPicker, Note, PageHead, Row, SectionHead, StateSwitch } from '$lib/kit';
	import ContactActions from '$lib/ContactActions.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/stores';
	import { crumbLabel, returnTo, withNext } from '$lib/nav.js';
	import { sphereOf, PLACEABLE } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { addPersonOrg, removePerson, saveAssociate, saveFriendship, saveIsMe, savePerson } from '$lib/live.js';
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
	let relationship = $state('');
	let workEmail = $state('');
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
		relationship = p.relationship ?? '';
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
			relationship: relationship.trim(),
			email: email.trim(),
			phone: phone.trim(),
			cadence: cadence.trim(),
			notes: notes.trim(),
			spheres
		});
		// The work email lives on the Person Org.
		let okWork = true;
		if (ok && associate && workEmail.trim() !== (assocOrg?.workEmail ?? '')) {
			okWork = await saveAssociate(associate, { workEmail });
		}
		saving = false;
		if (!ok || !okWork) problem = status.error || 'Could not save.';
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
	// Friend side (wave 21): how close, 1–10. Associate side: how strong
	// the working tie is, kept on the Person Org.
	const friendship = $derived(work.people[person.id]?.friendship ?? null);
	const assocOrg = $derived(associate ? /** @type {any} */ (book.orgs?.[associate]) : null);
	$effect(() => {
		workEmail = assocOrg?.workEmail ?? '';
	});
	let levelBusy = $state(false);
	/** @param {number|null} v */
	async function setFriendship(v) {
		levelBusy = true;
		await saveFriendship(person.id, v);
		levelBusy = false;
	}
	/** @param {number|null} v */
	async function setAssocLevel(v) {
		if (!associate) return;
		levelBusy = true;
		await saveAssociate(associate, { level: v });
		levelBusy = false;
	}

	// Which side is showing: 0 Friend, 1 Associate. Kept in the address so
	// a link (or the back button) can land on either.
	let side = $state(0);
	$effect(() => {
		side = $page.url.searchParams.get('side') === 'associate' ? 1 : 0;
	});
	$effect(() => {
		const want = side === 1 ? 'associate' : null;
		const url = new URL($page.url);
		if ((url.searchParams.get('side') ?? null) === want) return;
		if (want) url.searchParams.set('side', want);
		else url.searchParams.delete('side');
		goto(url, { replaceState: true, noScroll: true, keepFocus: true });
	});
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
	<PageHead plain title={display} eyebrow="Person" meta={side === 1 ? role || person.role || '' : relationship || ''} />
	<div class="side-switch">
		<StateSwitch a="Friend" b="Associate" aIcon="user" bIcon="action" id="person-side" label="Which side of {display}" bind:active={side} />
	</div>

	{#if side === 0}
		<!-- FRIEND SIDE: the person. -->
		<div class="panel friend" role="tabpanel" id="person-side-panel-0" aria-labelledby="person-side-tab-0">
			<p class="lede">The person: how close you are, how to reach them personally, the spheres they are in.</p>
			<ContactActions phone={phone || person.phone} email={email || person.email} name={display} />
			{#if live}
				<LevelPicker label="Friendship" value={friendship} onpick={setFriendship} busy={levelBusy} />
			{:else}
				<Level label="Friendship" value={friendship} />
			{/if}
			<a class="act-btn lead-jot" href={withNext('/jot', `/people/${person.id}`)}><Icon name="throw" size={16} /> Jot about {first || person.first || display}</a>

			<SectionHead label="Spheres" t="cool" count={spheres.length} />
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
						<input autofocus bind:value={draft} placeholder="Sphere name" aria-label="New sphere name" />
						<button type="submit" disabled={!draft.trim()}>Add</button>
					</form>
				{:else}
					<button type="button" class="pick add" onclick={() => (adding = true)}>+ New sphere</button>
				{/if}
			</div>

			{#if rel && (person.last || person.next)}
				<SectionHead label="Relationship" t="cool" />
				<Note>
					{rel.says}. Last: {person.last || '—'}. Next: {person.next || '—'}. {rel.act}
				</Note>
			{/if}

			<SectionHead label="Jots" t="cool" count={theirJots.length} />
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

			<SectionHead label="Friend details" t="cool" />
			<Field label="First name" hint="Required to save." bind:value={first} />
			<Field label="Last name" hint="Optional." bind:value={last} />
			<Field label="Relationship" placeholder="For example: Spouse, Neighbor, Ward member" bind:value={relationship} />
			<Field label="Personal email" type="email" placeholder="name@example.com" bind:value={email} />
			<Field label="Phone" type="tel" placeholder="+1 555 0148" bind:value={phone} />
			<Field label="Cadence" placeholder="For example: Weekly" hint="How often you mean to be in touch." bind:value={cadence} />
			<Field label="Private notes" lines={3} hint="Only you see these." bind:value={notes} />
			{#if problem}<Alert title="Could not save" meta={problem} />{/if}
			{#if live}
				<Btn t="cool" label={saving ? 'Saving…' : 'Save'} onclick={save} disabled={!first.trim() || saving || deleting} />
				<ConfirmDelete
					label="Delete person"
					title="Delete {display}?"
					meta="This deletes both sides. It cannot be undone. If something still links to them, Chief will say what and let you open it."
					busy={deleting}
					error={deleteError}
					blocked={status.blocked}
					onunlink={() => remove({ unlink: true })}
					onconfirm={remove}
				/>
			{:else}
				<Note>Sign in to save changes or delete this person.</Note>
			{/if}
		</div>
	{:else}
		<!-- ASSOCIATE SIDE: their Person Org. -->
		<div class="panel assoc" role="tabpanel" id="person-side-panel-1" aria-labelledby="person-side-tab-1">
			<p class="lede">Their working side: role, work email, organizations and tasks. Tasks and assets are tied here.</p>
			{#if associate}
				<ContactActions email={workEmail || assocOrg?.workEmail || ''} name={display} emailLabel="Work email" show={['email']} />
				{#if live}
					<LevelPicker label="Associate level" value={assocOrg?.associateLevel} onpick={setAssocLevel} busy={levelBusy} ink="var(--tone-warm)" />
				{:else}
					<Level label="Associate" value={assocOrg?.associateLevel} />
				{/if}
				{#if live}
					<button type="button" class="me" aria-pressed={isMe} onclick={toggleMe} disabled={markingMe}>
						<span class="box" aria-hidden="true">{isMe ? '✓' : ''}</span>
						This is me
						<span class="hint">{isMe ? 'Shown as Us' : 'Shows their organization as Us'}</span>
					</button>
				{/if}

				<SectionHead label="Open tasks" t="warm" count={theirTasks.length} action={{ href: taskHref, label: '+ Add', aria: 'Add a task for this person' }} />
				{#each theirTasks as t (t.id)}
					<Row t="warm" href={withNext(`/work/tasks/${t.id}`, `/people/${person.id}?side=associate`)} title={t.name} meta={showDays(t.when)} trailing="›" />
				{:else}
					<Note>No open tasks with {display}.</Note>
				{/each}

				<SectionHead label="Organizations" t="warm" count={theirOrgs.length} />
				{#each theirOrgs as o (o.id)}
					<Row t="warm" href="/organizations/{o.id}" title={o.name} meta={o.role} trailing="›" />
				{:else}
					<Note>No organization is linked to {display} yet.</Note>
				{/each}

				<SectionHead label="Associate details" t="warm" />
				<Field label="Role" placeholder="For example: Operations lead" bind:value={role} />
				<Field label="Work email" type="email" placeholder="name@company.com" bind:value={workEmail} />
				{#if problem}<Alert title="Could not save" meta={problem} />{/if}
				{#if live}
					<Btn t="warm" label={saving ? 'Saving…' : 'Save'} onclick={save} disabled={!first.trim() || saving} />
				{/if}
				<Row href="/organizations/{associate}" title="Open the full associate record" meta="Ownership, assets, endeavors, notes" trailing="›" />
			{:else if live}
				<Note>{BRANCHES.associate.meta}</Note>
				<Btn t="warm" label={making ? 'Adding…' : 'Add the associate side'} onclick={makeAssociate} disabled={making} />
			{:else}
				<Note>Sample people have no associate side. Sign in to see your own.</Note>
			{/if}
		</div>
	{/if}
</Screen>

<style>
	.side-switch {
		display: flex;
	}
	.panel {
		display: flex;
		flex-direction: column;
		gap: 11px;
		padding: 12px;
		border-radius: 20px;
		border: 1px solid var(--glass-line);
	}
	/* Each side has its own colour, so you can tell at a glance which
	   one you are on: cool blue for Friend, warm for Associate. */
	.panel.friend {
		background: color-mix(in srgb, var(--tone-cool) 26%, transparent);
		border: 1.5px solid color-mix(in srgb, var(--tone-cool) 70%, transparent);
		box-shadow: inset 5px 0 0 var(--tone-cool);
	}
	.panel.assoc {
		background: color-mix(in srgb, var(--tone-warm) 28%, transparent);
		border: 1.5px solid color-mix(in srgb, var(--tone-warm) 75%, transparent);
		box-shadow: inset 5px 0 0 var(--tone-warm);
	}
	.lede {
		margin: 0 2px;
		font-size: 14px;
		line-height: 1.45;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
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
