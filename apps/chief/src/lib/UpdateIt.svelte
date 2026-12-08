<script>
	/**
	 * Update it: the second half of JOT (Robert, 8 Dec 2026). Throw it is
	 * fast and asks for nothing; Update it finishes only what must be there
	 * for a throw to land: what it is, and the links between organization,
	 * task and asset. No optional fields and no data entry.
	 *
	 *   Task          its name, the organization it belongs to; the asset
	 *                 and person it is tied to when it has them
	 *   Asset         its name, its category, the organization that holds it
	 *   Person        a name (their Person Org comes with them)
	 *   Organization  a name
	 *
	 * Whatever KEY said is filled in already ("A.a Lawn mower 300 T..o
	 * Thompson LLC" arrives as an asset held by Thompson LLC), and a throw
	 * that has all it needs says so and finishes in one tap. A name that
	 * matches more than one record is never guessed: it is left for a pick.
	 * Finishing makes the record and takes the throw out of Update it; its
	 * words stay in the jot history. A thought can also be kept as a
	 * thought, or discarded (with an undo).
	 */
	import { Select } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { orgChoices } from '$lib/org-options.js';
	import { addAsset, addOrganization, addPerson, finishJot, removeJot, throwJot } from '$lib/live.js';
	import { addTaskFor } from '$lib/now-actions.js';
	import { findByName, intentOf, parseKey, typeLabel } from '$lib/key.js';
	import { status, work } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';

	const book = /** @type {any} */ (currentBook());
	const chief = book.chief ?? '';

	/** Unfinished throws, oldest first. */
	const open = $derived(
		Object.entries(work.jots)
			.filter(([, j]) => j.stage !== 'tasked')
			.reverse()
	);

	/** @typedef {'t'|'a'|'p'|'o'} Kind */
	const KINDS = /** @type {{ key: Kind, label: string }[]} */ ([
		{ key: 't', label: 'Task' },
		{ key: 'a', label: 'Asset' },
		{ key: 'p', label: 'Person' },
		{ key: 'o', label: 'Organization' }
	]);

	const orgOptions = orgChoices(book.orgs ?? {});
	const categoryOptions = (book.categories ?? []).filter((/** @type {any} */ c) => c.id !== 'money').map((/** @type {any} */ c) => ({ value: c.id, label: c.name }));
	const assetOptions = $derived(
		Object.entries(book.assets ?? {})
			.filter(([, a]) => /** @type {any} */ (a).category !== 'money' && /** @type {any} */ (a).stage !== 'done')
			.map(([value, a]) => ({ value, label: /** @type {any} */ (a).name }))
			.sort((x, y) => x.label.localeCompare(y.label))
	);
	const personOptions = $derived(
		Object.entries(work.people)
			.map(([value, p]) => ({ value, label: p.name }))
			.sort((x, y) => x.label.localeCompare(y.label))
	);
	const categories = Object.fromEntries((book.categories ?? []).map((/** @type {any} */ c) => [c.id, c]));

	/**
	 * What a throw is read as, with what KEY could fill in.
	 * @param {string} text
	 */
	function readThrow(text) {
		const parsed = parseKey(text);
		const { make, links, extra } = intentOf(parsed);
		/** @type {Kind|null} */
		const kind = make ? (make.type === 'po' ? 'p' : make.type === 'a' || make.type === 't' || make.type === 'p' || make.type === 'o' ? make.type : 't') : null;
		const notes = /** @type {string[]} */ ([]);
		if (make && !['a', 't', 'p', 'po', 'o'].includes(make.type)) notes.push(`A new ${typeLabel(make.type).toLowerCase()} is made on its own screen for now; this one starts as a task.`);
		for (const x of extra) notes.push(`Also new: ${typeLabel(x.type).toLowerCase()} “${x.name}”. Add it after this one.`);
		const draft = { kind, name: make?.name || (parsed.isKey ? parsed.plain : text.trim()), org: '', asset: '', person: '', category: '', value: make?.value ?? null };
		for (const l of links) {
			/** @param {Record<string, any>} recs @param {string} what */
			const pick = (recs, what) => {
				const f = findByName(l.name, recs);
				if (f.id) return f.id;
				notes.push(f.matches.length > 1 ? `More than one ${what} is called “${l.name}”: pick one.` : `No ${what} called “${l.name}” yet: pick one, or add it first.`);
				return '';
			};
			if (l.type === 'o' || l.type === 'po') draft.org = pick(book.orgs ?? {}, 'organization');
			else if (l.type === 'p') draft.person = pick(work.people, 'person');
			else if (l.type === 'a') draft.asset = pick(book.assets ?? {}, 'asset');
			else if (l.type === 'ac') draft.category = pick(categories, 'category');
			else notes.push(`“${l.name}” (${typeLabel(l.type).toLowerCase()}) is noted, not linked yet.`);
		}
		return { draft, notes, isKey: parsed.isKey };
	}

	/** @param {{ kind: Kind|null, name: string, org: string, category: string }} d */
	function missing(d) {
		if (!d.kind) return 'What is it?';
		if (!d.name.trim()) return 'Needs a name';
		if (d.kind === 'a' && !d.category) return 'Needs a category';
		return '';
	}
	/** @param {{ kind: Kind|null }} d */
	const kindWord = (d) => (d.kind ? KINDS.find((k) => k.key === d.kind)?.label : 'A thought');

	// The one being finished, and its working copy.
	let editing = $state('');
	let d = $state(/** @type {ReturnType<typeof readThrow>['draft']} */ ({ kind: null, name: '', org: '', asset: '', person: '', category: '', value: null }));
	let notes = $state(/** @type {string[]} */ ([]));
	let busy = $state(false);

	/** @param {string} id */
	function edit(id) {
		const j = work.jots[id];
		if (!j) return;
		const r = readThrow(j.text);
		d = { ...r.draft, org: r.draft.org || j.org || '' };
		notes = r.notes;
		editing = id;
	}
	function next() {
		const after = open.find(([id]) => id !== editing);
		if (after) edit(after[0]);
		else editing = '';
	}

	async function finish() {
		const id = editing;
		if (!id || missing(d) || busy) return;
		busy = true;
		status.error = '';
		const name = d.name.trim();
		const org = d.org || chief;
		let made = null;
		let task = null;
		if (d.kind === 't') {
			task = await addTaskFor(name, { kind: 'self', id: 'me' }, { org, asset: d.asset || null, person: d.person || null });
			made = task;
		} else if (d.kind === 'a') {
			made = await addAsset({ name, category: d.category, org, value: typeof d.value === 'number' ? d.value : null, stage: 'now' });
		} else if (d.kind === 'p') {
			const [first, ...rest] = name.split(/\s+/);
			made = await addPerson({ first_name: first, last_name: rest.join(' ') });
		} else if (d.kind === 'o') {
			made = await addOrganization({ name, code: 'B', spheres: [] });
		}
		if (!made) {
			busy = false;
			say(status.error || 'Could not add it. Your words are still here.');
			return;
		}
		await finishJot(id, task);
		busy = false;
		say(`Added ${kindWord(d)?.toLowerCase()}: ${name}`);
		next();
	}

	async function keep() {
		const id = editing;
		if (!id) return;
		await finishJot(id);
		say('Kept as a thought. It is in your jot history.');
		next();
	}
	async function discard() {
		const id = editing;
		const text = work.jots[id]?.text ?? '';
		if (!id || !(await removeJot(id))) return;
		say('Discarded', { undo: () => throwJot(text) });
		next();
	}
</script>

<div class="update">
	{#each open as [id, jot] (id)}
		{@const r = readThrow(jot.text)}
		{@const need = missing(r.draft)}
		{#if editing === id}
			<form
				class="item editing"
				onsubmit={(e) => {
					e.preventDefault();
					finish();
				}}
				aria-label="Finish this throw"
			>
				<p class="raw">{jot.text}</p>
				<div class="kinds" role="radiogroup" aria-label="What it is">
					{#each KINDS as k (k.key)}
						<button type="button" role="radio" aria-checked={d.kind === k.key} onclick={() => (d.kind = k.key)}>{k.label}</button>
					{/each}
				</div>
				{#if d.kind}
					<label class="fld">
						<span>Name</span>
						<input bind:value={d.name} maxlength="200" />
					</label>
					{#if d.kind === 't' || d.kind === 'a'}
						<Select label={d.kind === 'a' ? 'Held by' : 'Belongs to'} options={orgOptions} bind:value={d.org} placeholder="You (your own)" />
					{/if}
					{#if d.kind === 'a'}
						<Select label="Category" options={categoryOptions} bind:value={d.category} placeholder="Choose a category" required />
					{/if}
					{#if d.kind === 't'}
						<Select label="On an asset" options={assetOptions} bind:value={d.asset} placeholder="None" />
						<Select label="With a person" options={personOptions} bind:value={d.person} placeholder="Nobody" />
					{/if}
				{/if}
				{#each notes as n (n)}<p class="note">{n}</p>{/each}
				<div class="acts">
					<button type="submit" class="go" disabled={!!missing(d) || busy}>{missing(d) || 'Finish'}</button>
					<button type="button" onclick={keep}>Keep as thought</button>
					<button type="button" onclick={discard}>Discard</button>
					<button type="button" onclick={() => (editing = '')}>Close</button>
				</div>
			</form>
		{:else}
			<button type="button" class="item" onclick={() => edit(id)}>
				<span class="it">{jot.text}</span>
				<span class="is" class:ready={!need}>
					{kindWord(r.draft)}{r.draft.kind && r.draft.name && r.isKey ? `: ${r.draft.name}` : ''} · {need || 'ready to finish'}
				</span>
			</button>
		{/if}
	{:else}
		<p class="empty">Nothing to update. Every throw has landed.</p>
	{/each}
</div>

<style>
	.update {
		--label-ink: var(--ink-2);
		display: flex;
		flex-direction: column;
	}
	.item {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 1px;
		width: 100%;
		padding: 8px 0;
		border: 0;
		border-top: 1px solid #ece8f5;
		border-radius: 0;
		background: transparent;
		font: inherit;
		text-align: left;
		color: var(--ink);
		cursor: pointer;
	}
	.item:first-child {
		border-top: 0;
	}
	.it {
		font-size: 14.5px;
		font-weight: 600;
		line-height: 1.35;
		overflow-wrap: anywhere;
	}
	.is {
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.is.ready {
		color: #2e7a4f;
		font-weight: 700;
	}
	.editing {
		gap: 8px;
		margin: 2px -8px;
		padding: 10px 8px;
		border-top: 0;
		border-radius: 12px;
		background: #f5f3fb;
		cursor: default;
	}
	.editing + .item {
		border-top: 0;
	}
	.raw {
		margin: 0;
		font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
		font-size: 13px;
		color: var(--ink-2);
		overflow-wrap: anywhere;
	}
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.kinds button,
	.acts button {
		min-height: 34px;
		padding: 0 10px;
		border: 1px solid #dcd5f0;
		border-radius: 9px;
		background: #ffffff;
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}
	.kinds button[aria-checked='true'] {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.fld {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-2);
	}
	.fld input {
		min-height: 40px;
		padding: 0 10px;
		border: 1px solid #d9d3ee;
		border-radius: 10px;
		background: #ffffff;
		font: inherit;
		font-size: 16px;
		font-weight: 500;
		color: var(--ink);
	}
	.note {
		margin: 0;
		font-size: 13px;
		line-height: 1.4;
		color: var(--tone-clay);
	}
	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
	}
	.acts button:not(.go) {
		border-color: transparent;
		background: transparent;
		color: var(--ink-3);
	}
	.acts .go {
		background: #221a4d;
		border-color: #221a4d;
		color: #ffffff;
	}
	.acts .go:disabled {
		background: #e7e3f3;
		border-color: #e7e3f3;
		color: var(--ink-3);
		cursor: default;
	}
	.item:focus-visible,
	.kinds button:focus-visible,
	.acts button:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}
	.empty {
		margin: 0;
		padding: 4px 0;
		font-size: 13.5px;
		color: var(--ink-3);
	}
</style>
