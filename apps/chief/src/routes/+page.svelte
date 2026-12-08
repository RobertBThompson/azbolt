<script>
	/**
	 * Home (Robert, 8 Dec 2026): JOT, NOW and DASH, in that order.
	 *
	 *   JOT   Throw it: a thought out of your head at once, KEY if you
	 *         want to say what it is. Update it: finishes what a throw
	 *         needs to land (what it is, and its links between
	 *         organization, task and asset), nothing more.
	 *   NOW   live work: subjects (an asset, a person, an organization)
	 *         with tasks at Now, each saying what is going on and what can
	 *         be done with it. FRONT is the five you pinned; the rest
	 *         follow as one line each, opened in place.
	 *   DASH  where you stand, unchanged.
	 *
	 * A phone shows one at a time, JOT first, with a switch. From about
	 * 900px JOT keeps the left column and NOW or DASH shares the right;
	 * from about 1360px all three show, DASH in the summary column.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Banner, Blank, Btn, Icon, Row, SectionHead, SourceNote, Stats } from '$lib/kit';
	import { currentBook, dayLabel, inSentence, money, short, valueWithUnit } from '$lib/assets.js';
	import { dashboard, runwayText } from '$lib/dash.js';
	import { page } from '$app/stores';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { waitingLine } from '$lib/tasks.js';
	import ThrowIt from '$lib/ThrowIt.svelte';
	import UpdateIt from '$lib/UpdateIt.svelte';
	import WorkCard from '$lib/WorkCard.svelte';
	import { FRONT_MAX, nowWork, pinChanges, stalePins } from '$lib/now.js';
	import { ensureMarks, nowMarks, setMarks } from '$lib/now-marks.svelte.js';
	import { changeMarks } from '$lib/now-actions.js';
	import { homeUi } from '$lib/home-ui.svelte.js';
	import { say } from '$lib/toast.svelte.js';
	import { onMount } from 'svelte';

	/* ── How many show side by side ────────────────────────────────── */
	let two = $state(false);
	let three = $state(false);
	onMount(() => {
		const q2 = window.matchMedia('(min-width: 56rem)');
		const q3 = window.matchMedia('(min-width: 85rem)');
		const set = () => {
			two = q2.matches;
			three = q3.matches;
		};
		set();
		q2.addEventListener('change', set);
		q3.addEventListener('change', set);
		return () => {
			q2.removeEventListener('change', set);
			q3.removeEventListener('change', set);
		};
	});
	const mode = $derived(three ? 'three' : two ? 'two' : 'one');
	// ?view=now (or dash, or jot) opens that one, as the old Dash link did.
	onMount(() => {
		const v = $page.url.searchParams.get('view');
		if (v === 'dash' || v === 'jot' || v === 'now') homeUi.view = v;
		if (v === 'dash' || v === 'now') homeUi.right = v;
	});

	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	const dash = $derived(
		dashboard({
			book,
			tasks: work.tasks,
			endeavors: work.endeavors,
			jots: work.jots,
			focus: shell.sphere,
			overlaps: shell.overlaps
		})
	);
	const live = $derived(status.source === 'live');
	const emptyLive = $derived(live && Object.keys(currentBook().orgs).length === 0);
	const unfinished = $derived(Object.values(work.jots).filter((j) => j.stage !== 'tasked'));
	const toUpdate = $derived(unfinished.length);
	const newestThrow = $derived(unfinished[0]?.text ?? '');

	/* ── NOW ───────────────────────────────────────────────────────── */
	onMount(() => ensureMarks());
	const nw = $derived(
		nowWork({
			tasks: work.tasks,
			endeavors: work.endeavors,
			people: work.people,
			book,
			marks: nowMarks.marks,
			focus: shell.sphere,
			overlaps: shell.overlaps,
			now: new Date()
		})
	);
	const liveKeys = $derived(new Set([...nw.front, ...nw.rest].map((s) => s.key)));
	// A pin left on a record that is gone is cleared, so it never holds a
	// place in FRONT (only once the account's records are in).
	$effect(() => {
		if (!live || nowMarks.remote === 'unknown') return;
		const stale = stalePins(nowMarks.marks, liveKeys);
		if (Object.keys(stale).length) setMarks(stale);
	});

	/** The rest, as one line each until opened. */
	let opened = $state(/** @type {Record<string, boolean>} */ ({}));
	const REST_SHOWN = 12;
	let restAll = $state(false);
	const restShown = $derived(restAll ? nw.rest : nw.rest.slice(0, REST_SHOWN));
	// With room in FRONT, the busiest of the rest start open, so NOW never
	// opens as a list of names: three cards show what is going on.
	const openFirst = $derived(Math.max(0, 3 - nw.front.length));

	/** A subject waiting for a place in a full FRONT. */
	let replacing = $state('');
	const waitingPin = $derived(nw.rest.find((s) => s.key === replacing) ?? null);

	/** @param {import('$lib/now.js').Subject} s */
	function pin(s) {
		const r = pinChanges(nowMarks.marks, s.key, liveKeys);
		if (r.full) {
			replacing = s.key;
			return;
		}
		replacing = '';
		say(`Pinned to Front: ${s.name}`, { undo: changeMarks(r.changes) });
	}
	/** @param {string} out the pin it takes the place of */
	function replaceWith(out) {
		const s = waitingPin;
		replacing = '';
		if (!s) return;
		const r = pinChanges(nowMarks.marks, s.key, liveKeys, out);
		if (!r.full) say(`Pinned to Front: ${s.name}`, { undo: changeMarks(r.changes) });
	}
	/** @param {import('$lib/now.js').Subject} s */
	function unpin(s) {
		say(`Unpinned: ${s.name}`, { undo: changeMarks({ [s.key]: { front: 0 } }) });
	}

	/* ── Throw it from NOW or DASH on a phone ──────────────────────── */
	/** @type {HTMLButtonElement|undefined} */
	let fab = $state();
	function closeComposer() {
		homeUi.composer = false;
		fab?.focus();
	}
	/** @param {KeyboardEvent} e */
	function onKey(e) {
		if (e.key !== 'Escape') return;
		if (homeUi.composer) closeComposer();
		else if (replacing) replacing = '';
	}

	const now = new Date();
	const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });
	const date = now.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
	// One line under the date: the most pressing thing, plainly.
	const lead = $derived.by(() => {
		if (!live) return { text: 'Capture thoughts. Organize life. Live fully.', tone: 'neutral' };
		for (const s of [...nw.front, ...nw.rest]) {
			const t = s.tasks.find((w) => w.badge?.tone === 'alert');
			if (t?.badge) return { text: `${t.badge.text}: ${t.name}`, tone: 'alert' };
		}
		if (dash.tasks.waiting.length) return { text: `${dash.tasks.waiting.length} waiting on someone`, tone: 'warm' };
		const where = shell.sphere !== 'all' ? ` in ${sphereOf(shell.sphere).name}` : '';
		return { text: nw.tasks ? `${nw.tasks} ${nw.tasks === 1 ? 'task' : 'tasks'} in Now${where}` : `Nothing in Now${where}`, tone: 'neutral' };
	});

	const TABS = /** @type {const} */ ([
		['jot', 'Jot'],
		['now', 'Now'],
		['dash', 'Dash']
	]);
	/** @param {string} key */
	const countOf = (key) => (key === 'jot' ? toUpdate : key === 'now' ? nw.tasks : 0);
</script>

<svelte:window onkeydown={onKey} />
<svelte:head><title>Home · Chief</title></svelte:head>

{#snippet dashBody()}
<div class="dash-body">
		{#if live}
			<p class="eyebrow date">{weekday} · {date}</p>
		{:else}
			<SectionHead label="A sample Dash" t="cool" />
		{/if}

		{#if newestThrow}
			<Banner t="ai" title="{toUpdate} {toUpdate === 1 ? 'throw' : 'throws'} to update" meta="Newest: “{newestThrow}”" />
		{/if}

		<!-- One lead figure, one line under it, and the definitions behind
		     a fold (audit M9). -->
		<section class="lead-fig" aria-label="Net worth">
			<p class="lf-label">{dash.worth.unvalued ? 'Known net worth' : 'Net worth'} · {dash.chiefName}</p>
			<p class="lf-num" class:loss={dash.worth.net < 0}>{short(dash.worth.net)}</p>
			<p class="lf-line">
				Now assets{shell.sphere !== 'all' ? ` in ${sphereOf(shell.sphere).name}` : ''}: {short(dash.figures.value)} value ·
				{short(dash.figures.owed)} owed · {short(dash.figures.equity)} equity
			</p>
			{#if dash.needsValue}
				<a class="lf-link" href="/records/assets/in/all?show=unvalued">{dash.needsValue} without a value, not counted ›</a>
			{/if}
			<details class="how">
				<summary>How this is worked out</summary>
				<dl>
					<dt>Net worth</dt>
					<dd>
						What {dash.chiefName} owns, less what it owes: its share of every asset and organization it
						owns, whatever stage they are in. It stays the same when you focus a sphere.
					</dd>
					<dt>Now assets, owed and equity</dt>
					<dd>
						Only assets in the Now stage{shell.sphere !== 'all' ? `, counted by the share ${sphereOf(shell.sphere).name} owns` : ''}.
						Equity is their value less what is owed against them. It differs from net worth because it
						leaves out assets in other stages{shell.sphere !== 'all' ? ' and outside this sphere' : ''}.
					</dd>
					<dt>Everything tracked</dt>
					<dd>Every asset on file, whoever owns it: {short(dash.tracked.net)} after debts.</dd>
					{#if dash.figures.tokens.length}
						<dt>Kept out of money</dt>
						<dd>{dash.figures.tokens.map((t) => valueWithUnit({ unit: t.unit, value: t.total })).join(', ')}: counted in their own units, never added to money.</dd>
					{/if}
					<dt>Without a value</dt>
					<dd>An asset with no value recorded is left out of every figure until it has one.</dd>
				</dl>
			</details>
		</section>
		{#if dash.inFocus}
			<Row
				t="cool"
				href="/records/assets"
				title="Assets in {sphereOf(shell.sphere).name}"
				meta={[money(dash.inFocus.focused), ...dash.inFocus.beside.map((b) => `${money(b.total)} at ${b.level}%`)].join(' · ')}
				trailing="›"
			/>
		{/if}
		<Row
			t="warm"
			href="/records/money"
			title="Cash this month"
			meta="{money(dash.month.in)} in · {money(dash.month.out)} out{dash.due
				? ` · ${dash.due.l.name.toLowerCase()} due ${inSentence(dayLabel(dash.due.due))}`
				: ''}"
			trailing="›"
		/>
		{#if dash.attention}
			<Row
				t="warm"
				href="/records/assets"
				title="{dash.attention} {dash.attention === 1 ? 'asset needs' : 'assets need'} attention"
				meta="Each one says why"
				trailing="›"
			/>
		{/if}

		<SectionHead label="Tasks" t="warm" />
		<Stats
			items={[
				[String(dash.tasks.now.length), 'Now'],
				[String(dash.tasks.soon.length), 'Soon'],
				[String(dash.tasks.waiting.length), 'Waiting']
			]}
		/>
		{#each dash.tasks.now.slice(0, 3) as t (t.id)}
			<Row t="warm" href="/work/tasks/{t.id}" title={t.name} meta={t.when} trailing="›" />
		{/each}
		{#each dash.tasks.waiting.slice(0, 3) as t (t.id)}
			<Row t="cool" href="/work/tasks/{t.id}" title={t.name} meta={waitingLine(t)} trailing="›" />
		{/each}
		{#if !dash.tasks.open}<Blank>No open tasks{shell.sphere !== 'all' ? ' in this focus' : ''}.</Blank>{/if}
		{#if dash.tasks.hidden}
			<Row t="cool" href="/work" title="{dash.tasks.hidden} more outside this focus" meta="Switch to all spheres to see them" />
		{/if}

		{#if dash.runways.length}
			<SectionHead label="Runway" t="warm" />
			{#each dash.runways.slice(0, 4) as r (r.org)}
				<Row
					t="warm"
					href="/organizations/{r.org}"
					title={ORGS[r.org]?.name ?? 'Organization'}
					meta="{runwayText(r)} · {money(r.liquid)} liquid{r.monthly ? `, ${money(r.monthly)} out a month` : ''}{r.unvalued ? ` · ${r.unvalued} without a value` : ''}"
					trailing="›"
				/>
			{/each}
		{/if}

		{#if !live}
			<Row
				t="cool"
				href="/opportunities"
				title="3 things Chief noticed"
				meta="Patterns across records you already have"
				trailing="›"
			/>
		{/if}
		<SourceNote source={status.source} />
</div>
{/snippet}

{#snippet dashAside()}
	<div class="dash-aside">
		<h2 class="dash-h">Dash</h2>
		{@render dashBody()}
	</div>
{/snippet}

{#snippet jotSection(/** @type {boolean} */ titled)}
	<section class="pane" aria-labelledby={titled ? 'jot-h' : undefined} aria-label={titled ? undefined : 'Jot'}>
		{#if titled}
			<header class="pane-h"><h2 id="jot-h">Jot</h2></header>
		{/if}
		<div class="part">
			<h3 class="part-h">Throw it</h3>
			<ThrowIt />
			{#if !live}<p class="fine">Sample: throws stay on this screen until you sign in.</p>{/if}
		</div>
		<div class="part">
			<h3 class="part-h">Update it{#if toUpdate}<span class="n">{toUpdate}</span>{/if}</h3>
			<UpdateIt />
		</div>
	</section>
{/snippet}

{#snippet nowSection(/** @type {boolean} */ titled)}
	<section class="pane" aria-labelledby={titled ? 'now-h' : undefined} aria-label={titled ? undefined : 'Now'}>
		<header class="pane-h">
			{#if titled}<h2 id="now-h">Now</h2>{/if}
			<span class="ph-meta">
				{nw.tasks}
				{nw.tasks === 1 ? 'task' : 'tasks'} · {nw.subjects}
				{nw.subjects === 1 ? 'subject' : 'subjects'}{shell.sphere !== 'all' ? ` · ${sphereOf(shell.sphere).name}` : ''}
			</span>
		</header>

		{#if waitingPin}
			<div class="replace" role="group" aria-label="Front is full">
				<p>Front holds {FRONT_MAX}. Put <strong>{waitingPin.name}</strong> in place of:</p>
				<div class="rp">
					{#each nw.front as f (f.key)}
						<button type="button" onclick={() => replaceWith(f.key)}>{f.name}</button>
					{/each}
					<button type="button" class="cancel" onclick={() => (replacing = '')}>Cancel</button>
				</div>
			</div>
		{/if}

		<div class="part front">
			<h3 class="part-h">Front<span class="n">{nw.front.length} of {FRONT_MAX}</span></h3>
			<div class="list">
				{#each nw.front as s (s.key)}
					<div class="subj" style:opacity={s.weight < 1 ? 0.4 + 0.6 * s.weight : null}>
						<WorkCard subject={s} onunpin={() => unpin(s)} />
					</div>
				{:else}
					<p class="fine">Tap the tack on a subject to keep it here, up to {FRONT_MAX}.</p>
				{/each}
			</div>
		</div>

		<div class="part">
			<h3 class="part-h">The rest{#if nw.rest.length}<span class="n">{nw.rest.length}</span>{/if}</h3>
			<div class="list">
				{#each restShown as s, i (s.key)}
					<div class="subj" style:opacity={s.weight < 1 ? 0.4 + 0.6 * s.weight : null}>
						<WorkCard
							subject={s}
							open={opened[s.key] ?? i < openFirst}
							ontoggle={() => (opened[s.key] = !(opened[s.key] ?? i < openFirst))}
							onpin={s.kind === 'self' ? undefined : () => pin(s)}
						/>
					</div>
				{:else}
					<p class="fine">
						{nw.front.length ? 'No other work at Now.' : `Nothing at Now${shell.sphere !== 'all' ? ' in this sphere' : ''}. A task set to Now shows here under what it is about.`}
					</p>
				{/each}
			</div>
			{#if nw.rest.length > REST_SHOWN}
				<button type="button" class="more" onclick={() => (restAll = !restAll)}>
					{restAll ? 'Show fewer' : `Show all ${nw.rest.length}`}
				</button>
			{/if}
		</div>
	</section>
{/snippet}

{#snippet tabs(/** @type {readonly (readonly [string, string])[]} */ list, /** @type {string} */ value, /** @type {(k: string) => void} */ pick, /** @type {string} */ id)}
	<div class="sections" role="tablist" aria-label="Home" style:grid-template-columns="repeat({list.length}, 1fr)">
		{#each list as [key, label] (key)}
			<button
				type="button"
				role="tab"
				id="{id}-tab-{key}"
				aria-selected={value === key}
				aria-controls="{id}-panel"
				onclick={() => pick(key)}
			>
				{label}{#if countOf(key)}<span class="tn">{countOf(key)}</span>{/if}
			</button>
		{/each}
	</div>
{/snippet}

<Screen horizon aside={mode === 'three' ? dashAside : undefined}>
	<header class="hello">
		<h1 class="day">{weekday}, {date}</h1>
		<p class="lead" class:urgent={lead.tone === 'alert'}>{lead.text}</p>
	</header>

	{#if !live}
		<Banner t="cool" title="Welcome to Chief" meta="Sign in to keep your own records. What you see below is a sample." />
		<Btn t="cool" href="/signin" label="Sign in" />
	{:else if emptyLive}
		<Banner t="cool" title="This account is empty" meta="Set up your first organization to begin." />
		<Row href="/onboarding/welcome" title="Set up this account" trailing="›" />
	{/if}

	{#if mode === 'one'}
		{@render tabs(TABS, homeUi.view, (k) => (homeUi.view = /** @type {any} */ (k)), 'home')}
		<div class="panel" role="tabpanel" id="home-panel" aria-labelledby="home-tab-{homeUi.view}">
			{#if homeUi.view === 'jot'}
				{@render jotSection(false)}
			{:else if homeUi.view === 'now'}
				{@render nowSection(false)}
			{:else}
				{@render dashBody()}
			{/if}
		</div>
		{#if homeUi.view !== 'jot'}
			<button type="button" class="fab" bind:this={fab} onclick={() => (homeUi.composer = true)} aria-label="Throw it: capture a thought">
				<Icon name="throw" size={24} />
			</button>
		{/if}
	{:else}
		<div class="cols">
			<div class="col">{@render jotSection(true)}</div>
			<div class="col">
				{#if mode === 'three'}
					{@render nowSection(true)}
				{:else}
					{@render tabs(TABS.slice(1), homeUi.right, (k) => (homeUi.right = /** @type {any} */ (k)), 'side')}
					<div class="panel" role="tabpanel" id="side-panel" aria-labelledby="side-tab-{homeUi.right}">
						{#if homeUi.right === 'now'}{@render nowSection(false)}{:else}{@render dashBody()}{/if}
					</div>
				{/if}
			</div>
		</div>
	{/if}

	{#if homeUi.composer && mode === 'one'}
		<button type="button" class="scrim" aria-label="Close Throw it" tabindex="-1" onclick={closeComposer}></button>
		<div class="composer-sheet" role="dialog" aria-modal="true" aria-label="Throw it">
			<div class="cs-head">
				<strong>Throw it</strong>
				<button type="button" class="close" onclick={closeComposer}>Done</button>
			</div>
			<ThrowIt autofocus />
		</div>
	{/if}
</Screen>

<style>
	.lead-fig {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 16px 18px;
		border-radius: var(--r-md, 16px);
		background: var(--glass);
		border: 1px solid var(--glass-line);
		box-shadow: var(--pane-shadow, var(--glass-shadow));
		color: var(--ink);
	}
	.lf-label {
		margin: 0;
		font-size: 14px;
		font-weight: 600;
		color: var(--ink-2);
	}
	.lf-num {
		margin: 0;
		font-family: var(--font-display);
		font-size: 40px;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.05;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.lf-num.loss {
		color: var(--tone-alert);
	}
	.lf-line {
		margin: 0;
		font-size: 14.5px;
		line-height: 1.4;
		color: var(--ink-2);
	}
	.lf-link {
		font-size: 14px;
		font-weight: 600;
		color: var(--tone-cool);
		text-decoration: none;
		padding: 4px 0;
	}
	.how {
		margin-top: 6px;
		font-size: 14px;
		color: var(--ink-2);
	}
	.how summary {
		min-height: 44px;
		display: flex;
		align-items: center;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.how dl {
		margin: 0;
		display: grid;
		gap: 4px;
	}
	.how dt {
		font-weight: 700;
		color: var(--ink);
		margin-top: 6px;
	}
	.how dd {
		margin: 0;
		line-height: 1.45;
	}
	.dash-body {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.date {
		margin: 0 2px;
		color: var(--on-field-2);
	}

	.lead {
		margin: 3px 0 0;
		font-size: 15px;
		font-weight: 500;
		line-height: 1.35;
		color: var(--on-field-2);
		text-shadow: 0 1px 10px rgba(24, 16, 80, 0.4);
	}
	.lead.urgent {
		color: #ffd9ad;
		font-weight: 700;
	}

	/* ── FRONT: held in view while NOW scrolls ── */
	.day {
		margin: 0;
		font-family: var(--font-display);
		font-size: 22px;
		font-weight: 800;
		line-height: 1.15;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.hello {
		padding: 2px 2px 0;
	}

	/* ── The switch: Jot · Now · Dash on a phone, Now · Dash beside Jot ── */
	.sections {
		display: grid;
		gap: 4px;
		padding: 4px;
		border-radius: 999px;
		background: var(--smoke);
		border: 1px solid var(--smoke-line);
		backdrop-filter: blur(10px);
		-webkit-backdrop-filter: blur(10px);
	}
	.sections button {
		min-height: 42px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--on-field);
		font: inherit;
		font-size: 15.5px;
		font-weight: 700;
		cursor: pointer;
	}
	.sections button[aria-selected='true'] {
		background: #ffffff;
		color: var(--ink);
		box-shadow: 0 4px 12px -6px rgba(10, 6, 40, 0.6);
	}
	.sections button:focus-visible {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}
	.tn {
		display: inline-block;
		min-width: 20px;
		margin-left: 6px;
		padding: 0 6px;
		border-radius: 999px;
		background: rgba(255, 226, 184, 0.9);
		color: #3a2600;
		font-size: 12px;
		line-height: 20px;
	}
	.panel {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}

	/* ── Columns from about 900px ── */
	.cols {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		align-items: start;
		gap: clamp(16px, 2vw, 28px);
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: 11px;
		min-width: 0;
	}

	/* ── Sections: one panel each, its parts inside it ── */
	.pane {
		display: flex;
		flex-direction: column;
		border-radius: 18px;
		background: #fcfbff;
		color: var(--ink);
		box-shadow:
			0 1px 0 rgba(255, 255, 255, 0.9) inset,
			0 20px 44px -26px rgba(8, 4, 36, 0.95);
		overflow: hidden;
	}
	.pane-h {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 10px;
		padding: 11px 16px 9px;
		background: #f1eef9;
		border-bottom: 1px solid #e4dff2;
	}
	.pane-h h2 {
		margin: 0;
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 800;
		letter-spacing: 0.02em;
		color: #2a2160;
	}
	.ph-meta {
		margin-left: auto;
		font-size: 12.5px;
		font-weight: 600;
		color: var(--ink-3);
	}
	.part {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 11px 14px 12px;
	}
	.part + .part {
		border-top: 1px solid #e4dff2;
	}
	.part.front {
		background: #fffaf1;
	}
	.part-h {
		display: flex;
		align-items: center;
		gap: 6px;
		margin: 0;
		font-size: 11.5px;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #6a6191;
	}
	.front .part-h {
		color: #9a5a12;
	}
	.n {
		font-size: 11.5px;
		font-weight: 700;
		letter-spacing: 0;
		text-transform: none;
		color: var(--ink-3);
	}
	.list {
		display: flex;
		flex-direction: column;
	}
	.subj + .subj {
		border-top: 1px solid #ece8f5;
	}
	.fine {
		margin: 0;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--ink-3);
	}
	.more {
		align-self: flex-start;
		min-height: 32px;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 13.5px;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}

	/* ── A full FRONT: which pin gives up its place ── */
	.replace {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 16px;
		background: #fff1d9;
		border-bottom: 1px solid #f0dcb6;
		color: var(--ink);
	}
	.replace p {
		margin: 0;
		font-size: 14.5px;
	}
	.rp {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.rp button {
		min-height: 34px;
		padding: 0 12px;
		border: 1px solid #ead9bb;
		border-radius: 999px;
		background: #ffffff;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		color: var(--ink);
		cursor: pointer;
	}
	.rp .cancel {
		border-color: transparent;
		background: transparent;
		color: var(--ink-3);
	}

	/* ── Throw it from NOW or DASH on a phone ── */
	.scrim {
		position: fixed;
		inset: 0;
		z-index: 80;
		border: 0;
		padding: 0;
		background: rgba(14, 8, 48, 0.45);
		cursor: default;
	}
	.composer-sheet {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 81;
		max-height: 88dvh;
		overflow-y: auto;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 12px;
		padding: 18px var(--shell-gutter) calc(18px + env(safe-area-inset-bottom, 0px));
		border-radius: 22px 22px 0 0;
		background: #fcfbff;
		color: var(--ink);
		box-shadow: 0 -20px 50px -20px rgba(10, 6, 40, 0.7);
	}
	.cs-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.cs-head strong {
		font-family: var(--font-display);
		font-size: 18px;
	}
	.close {
		min-height: 44px;
		padding: 0 18px;
		border: 0;
		border-radius: 999px;
		background: #efecf8;
		font: inherit;
		font-weight: 800;
		color: var(--ink);
		cursor: pointer;
	}
	.fab {
		position: fixed;
		right: max(16px, env(safe-area-inset-right, 0px));
		bottom: calc(var(--nav, 96px) + 14px + env(safe-area-inset-bottom, 0px));
		z-index: 40;
		width: 56px;
		height: 56px;
		display: grid;
		place-items: center;
		border: 0;
		border-radius: 50%;
		background: var(--gloss), linear-gradient(135deg, #4b8dd3 0%, #2f6aa8 50%, #204d7b 100%);
		color: #ffffff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.6),
			0 14px 28px -10px rgba(16, 40, 80, 0.9);
		cursor: pointer;
	}
	.fab:focus-visible {
		outline: 3px solid #ffffff;
		outline-offset: 3px;
	}

	/* ── The Dash in the summary column ── */
	.dash-aside {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.dash-h {
		margin: 0;
		padding: 10px 2px 0;
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 800;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	@media (min-width: 48rem) {
		.day {
			font-size: 26px;
		}
		.composer-sheet {
			left: 50%;
			right: auto;
			bottom: 24px;
			width: min(36rem, calc(100vw - 48px));
			transform: translateX(-50%);
			border-radius: 22px;
		}
	}
</style>
