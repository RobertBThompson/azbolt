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
	 *   Link          two records already in Chief and how they are tied
	 *                 (owns, controls; a task on an asset; an asset in a group)
	 *
	 * Whatever KEY said is filled in already (key.js readThrow), including
	 * records it makes alongside (T.o New Farm LLC), and a throw that has
	 * all it needs says so and finishes in one tap (key-run.js). A name
	 * that matches more than one record is never guessed. Finishing makes
	 * the records and takes the throw out of Update it; its words stay in
	 * Throw history, where it can be reopened. A thought can also be kept
	 * as a thought, or discarded: it waits 30 days in Throw history, where it
	 * can be restored.
	 */
	import { Select } from '$lib/kit';
	import { currentBook } from '$lib/assets.js';
	import { orgChoices } from '$lib/org-options.js';
	import { claimJot, discardJot, finishJot, releaseJot, reopenJot, throwJot } from '$lib/live.js';
	import { isOpenJot } from '$lib/rows.js';
	import { missingFor, readThrow, RELATION_WORDS, typeLabel } from '$lib/key.js';
	import { runThrow } from '$lib/key-run.js';
	import { status, work } from '$lib/state.svelte.js';
	import { say } from '$lib/toast.svelte.js';

	const book = /** @type {any} */ (currentBook());

	/** Unfinished throws, oldest first. */
	const open = $derived(
		Object.entries(work.jots)
			.filter(([, j]) => isOpenJot(j))
			.reverse()
	);

	const KINDS = /** @type {{ key: import('$lib/key.js').Kind, label: string }[]} */ ([
		{ key: 't', label: 'Task' },
		{ key: 'a', label: 'Asset' },
		{ key: 'p', label: 'Person' },
		{ key: 'o', label: 'Organization' }
	]);
	const KIND_WORD = { t: 'Task', a: 'Asset', p: 'Person', o: 'Organization', link: 'Link' };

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
	/** What KEY names are looked up in. */
	const recs = $derived({
		orgs: book.orgs ?? {},
		assets: book.assets ?? {},
		people: work.people,
		categories: Object.fromEntries((book.categories ?? []).map((/** @type {any} */ c) => [c.id, c])),
		groups: book.groups ?? {},
		tasks: Object.fromEntries(Object.entries(work.tasks).filter(([, t]) => t.state !== 'done'))
	});
	/** @param {string} text */
	const read = (text) => readThrow(text, recs);

	/** @param {import('$lib/key.js').Draft} d @param {boolean} isKey */
	const summary = (d, isKey) => {
		if (d.kind === 'link') return d.from && d.to ? `Link: ${d.from.name} and ${d.to.name}` : 'Link';
		if (!d.kind) return 'A thought';
		return `${KIND_WORD[d.kind]}${isKey && d.name ? `: ${d.name}` : ''}`;
	};

	// The one being finished, and its working copy.
	let editing = $state('');
	let d = $state(/** @type {import('$lib/key.js').Draft} */ (read('').draft));
	let notes = $state(/** @type {string[]} */ ([]));
	let busy = $state(false);
	const need = $derived(missingFor(d));
	/** What finishing will make, in words. */
	const willMake = $derived(
		[
			!d.org && d.newOrg.trim() ? `organization “${d.newOrg.trim()}”` : '',
			!d.person && d.newPerson.trim() ? `person “${d.newPerson.trim()}”` : '',
			d.kind === 'a' && !d.category && d.newCategory.trim() ? `category “${d.newCategory.trim()}”` : '',
			d.kind === 'a' && !d.group && d.newGroup.trim() ? `group “${d.newGroup.trim()}”` : ''
		].filter(Boolean)
	);

	/** @param {string} id */
	function edit(id) {
		const j = work.jots[id];
		if (!j) return;
		const r = read(j.text);
		d = { ...r.draft, org: r.draft.org || j.org || '' };
		notes = r.notes;
		editing = id;
	}
	function next() {
		const after = open.find(([id]) => id !== editing && !work.jots[id]?.pending);
		if (after) edit(after[0]);
		else editing = '';
	}

	async function finish() {
		const id = editing;
		if (!id || need || busy) return;
		busy = true;
		status.error = '';
		const name = d.kind === 'link' ? '' : d.name.trim();
		// Claimed first, so two devices can never finish it twice.
		if (!(await claimJot(id))) {
			busy = false;
			say(status.error || 'Could not finish it now.');
			return;
		}
		const made = await runThrow($state.snapshot(d));
		if (!made) {
			const why = status.error;
			await releaseJot(id);
			busy = false;
			say(why || 'Could not finish it. Your words are still here.');
			return;
		}
		await finishJot(id, made.type === 'category' || made.type === 'group' ? null : /** @type {any} */ (made));
		busy = false;
		say(d.kind === 'link' ? 'Linked.' : `Added ${KIND_WORD[d.kind ?? 't'].toLowerCase()}: ${name}${willMake.length ? ` and ${willMake.length} more` : ''}`);
		next();
	}

	async function keep() {
		const id = editing;
		if (!id) return;
		await finishJot(id);
		say('Kept as a thought. It is in Throw history.');
		next();
	}
	async function discard() {
		const id = editing;
		const text = work.jots[id]?.text ?? '';
		if (!id) return;
		const how = await discardJot(id);
		if (!how) {
			say(status.error || 'Could not discard it.');
			return;
		}
		if (how === 'discarded') say('Discarded. Restore it from Throw history for 30 days.', { undo: () => reopenJot(id) });
		else say('Discarded', { undo: () => throwJot(text) });
		next();
	}
</script>

<div class="update">
	{#each open as [id, jot] (id)}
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
					{#if d.from || d.to}
						<button type="button" role="radio" aria-checked={d.kind === 'link'} onclick={() => (d.kind = 'link')}>Link</button>
					{/if}
				</div>

				{#if d.kind === 'link'}
					<div class="link">
						<p><span class="lk">{d.from ? typeLabel(d.from.type) : 'First'}</span> {d.from?.name ?? 'not found'}</p>
						<p><span class="lk">{d.to ? typeLabel(d.to.type) : 'Second'}</span> {d.to?.name ?? 'not found'}</p>
						{#if d.relations.length > 1}
							{@const holder = d.from && (d.from.type === 'o' || d.from.type === 'po') ? d.from : d.to}
							{@const held = holder === d.from ? d.to : d.from}
							<p class="fine">How does {holder?.name} hold {held?.name}?</p>
							<div class="kinds" role="radiogroup" aria-label="How they are linked">
								{#each d.relations as r (r)}
									<button type="button" role="radio" aria-checked={d.relation === r} onclick={() => (d.relation = r)}>
										{r === 'owner' ? 'Owns' : r === 'control' ? 'Controls' : RELATION_WORDS[r]}
									</button>
								{/each}
							</div>
						{:else if d.relation}
							<p class="fine">The {d.from?.type === 't' || d.to?.type === 't' ? 'task' : 'asset'} {RELATION_WORDS[d.relation]} the other.</p>
						{/if}
					</div>
				{:else if d.kind}
					<label class="fld">
						<span>Name</span>
						<input bind:value={d.name} maxlength="200" />
					</label>
					{#if d.kind === 't' || d.kind === 'a'}
						<Select label={d.kind === 'a' ? 'Held by' : 'Belongs to'} options={orgOptions} bind:value={d.org} placeholder={d.newOrg ? `New: ${d.newOrg}` : 'You (your own)'} />
					{/if}
					{#if d.kind === 'a'}
						<Select label="Category" options={categoryOptions} bind:value={d.category} placeholder={d.newCategory ? `New: ${d.newCategory}` : 'Choose a category'} required={!d.newCategory} />
						{#if d.value !== null}<p class="fine">Worth {d.value.toLocaleString()}, from KEY.</p>{/if}
					{/if}
					{#if d.kind === 't'}
						<Select label="On an asset" options={assetOptions} bind:value={d.asset} placeholder="None" />
						<Select label="With a person" options={personOptions} bind:value={d.person} placeholder={d.newPerson ? `New: ${d.newPerson}` : 'Nobody'} />
					{/if}
					{#if willMake.length}
						<div class="new">
							<span>Also makes</span>
							{#each willMake as w (w)}<span class="chip">{w}</span>{/each}
							<button
								type="button"
								onclick={() => {
									d.newOrg = '';
									d.newPerson = '';
									d.newCategory = '';
									d.newGroup = '';
								}}>Don't</button
							>
						</div>
					{/if}
				{/if}
				{#each notes as n (n)}<p class="note">{n}</p>{/each}
				<div class="acts">
					<button type="submit" class="go" disabled={!!need || busy}>{busy ? 'Working…' : need || 'Finish'}</button>
					<button type="button" onclick={keep}>Keep as thought</button>
					<button type="button" onclick={discard}>Discard</button>
					<button type="button" onclick={() => (editing = '')}>Close</button>
				</div>
			</form>
		{:else if jot.pending}
			<div class="item waiting">
				<span class="it">{jot.text}</span>
				<span class="is">Saved on this device · waits to sync</span>
			</div>
		{:else}
			{@const r = read(jot.text)}
			{@const miss = missingFor(r.draft)}
			<button type="button" class="item" onclick={() => edit(id)}>
				<span class="it">{jot.text}</span>
				<span class="is" class:ready={!miss}>
					{jot.refused ? 'The server did not take it · ' : ''}{summary(r.draft, r.isKey)} · {miss || 'ready to finish'}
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
	.waiting {
		cursor: default;
	}
	.waiting .is {
		color: var(--tone-clay);
		font-weight: 700;
	}
	.link {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.link p {
		margin: 0;
		font-size: 14.5px;
		font-weight: 600;
	}
	.lk {
		display: inline-block;
		min-width: 6.5em;
		font-size: 11.5px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--ink-3);
	}
	.fine {
		margin: 0;
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.new {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px;
		font-size: 12.5px;
		font-weight: 700;
		color: var(--ink-3);
	}
	.chip {
		padding: 2px 8px;
		border-radius: 7px;
		background: #ffffff;
		border: 1px solid #e0daf2;
		color: var(--ink);
	}
	.new button {
		border: 0;
		background: none;
		font: inherit;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.empty {
		margin: 0;
		padding: 4px 0;
		font-size: 13.5px;
		color: var(--ink-3);
	}
</style>
