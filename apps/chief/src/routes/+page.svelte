<script>
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Blank, Btn, Expander, Icon, Row, SectionHead, SourceNote, StateSwitch, Stats } from '$lib/kit';
	import { currentBook, dayLabel, inSentence, money, short, valueWithUnit } from '$lib/assets.js';
	import { dashboard, runwayText } from '$lib/dash.js';
	import { page } from '$app/stores';
	import { sphereOf } from '$lib/spheres.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { waitingLine } from '$lib/tasks.js';
	import { throwJot } from '$lib/live.js';
	import SphereIt from '$lib/SphereIt.svelte';
	import TaskIt from '$lib/TaskIt.svelte';

	const viewId = 'home-view';
	import { onMount } from 'svelte';
	// From about 1200px Jot and Dash sit side by side (audit M8).
	let wide = $state(false);
	onMount(() => {
		const q = window.matchMedia('(min-width: 75rem)');
		const set = () => (wide = q.matches);
		set();
		q.addEventListener('change', set);
		return () => q.removeEventListener('change', set);
	});
	let view = $state($page.url.searchParams.get('view') === 'dash' ? 1 : 0);
	/** 0 = text, 1 = voice. Text is first because it needs no permission. */
	let draft = $state('');

	// Signed in, the account's own jots (decision 19); otherwise the sample's.
	const book = currentBook();
	const ORGS = /** @type {Record<string, any>} */ (book.orgs);
	// The Dash, from the records on screen: the account's own when signed
	// in, the sample's otherwise (decision 22).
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
	const jots = $derived(Object.entries(work.jots));
	const queue = $derived(jots.filter(([, j]) => j.stage === 'thrown'));
	const toTask = $derived(jots.filter(([, j]) => j.stage === 'sphered'));
	let throwing = $state(false);
	let failed = $state(false);
	let sphereJotId = $state('');
	/** The jot just sphered, said back so it does not seem to vanish. */
	let justSphered = $state(/** @type {{ text: string, org: string }|null} */ (null));
	const sphereAt = $derived(Math.max(0, queue.findIndex(([qid]) => qid === activeSphereId)));
	/** @param {number} step */
	const stepSphere = (step) => {
		if (!queue.length) return;
		const i = (sphereAt + step + queue.length) % queue.length;
		sphereJotId = queue[i][0];
	};
	let taskJotId = $state('');
	const canThrow = $derived(draft.trim().length > 0 && !throwing);
	const activeSphereId = $derived(queue.some(([id]) => id === sphereJotId) ? sphereJotId : (queue[0]?.[0] ?? ''));
	const activeTaskId = $derived(toTask.some(([id]) => id === taskJotId) ? taskJotId : (toTask[0]?.[0] ?? ''));

	async function throwIt() {
		if (!canThrow) return;
		throwing = true;
		const id = await throwJot(draft);
		throwing = false;
		failed = !id;
		if (id) {
			draft = '';
			sphereJotId = id;
		}
	}

	/**
	 * Enter throws; Shift+Enter still starts a new line. Ignore IME
	 * composition so a confirming Enter does not throw mid-character.
	 * @param {KeyboardEvent} e
	 */
	function onDraftKey(e) {
		if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
		e.preventDefault();
		throwIt();
	}

	/** @param {import('$lib/rows.js').Jot} j @param {string} id */
	const taskProps = (j, id) => ({
		name: j.text,
		jotId: id,
		org: j.org ?? '',
		people: [...(j.people ?? [])],
		assets: [...(j.assets ?? [])],
		sphere: j.sphere || ''
	});

	const now = new Date();
	const hour = now.getHours();
	const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
	const greetLead = $derived(greeting.slice(0, greeting.lastIndexOf(' ') + 1));
	const greetLast = $derived(greeting.slice(greeting.lastIndexOf(' ') + 1));
	const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });
	const date = now.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

	/**
	 * What the second line says. Ordered by what would hurt most to miss.
	 * @type {{ text: string, tone: string }[]}
	 */
	const PRESSING = [
		{ text: '1 overdue since Friday — storage walkthrough', tone: 'alert' },
		{ text: 'Carmen at 3:30 PM, then your daughter at 7:00', tone: 'warm' }
	];
	const TAGLINE = { text: 'Capture thoughts. Organize life. Live fully.', tone: 'neutral' };
	// Signed in, the line is the account's own most pressing thing.
	const lead = $derived(
		!live
			? TAGLINE
			: dash.tasks.now[0]
				? { text: `Now: ${dash.tasks.now[0].name}${dash.tasks.now.length > 1 ? ` and ${dash.tasks.now.length - 1} more` : ''}`, tone: 'warm' }
				: dash.tasks.waiting.length
					? { text: `${dash.tasks.waiting.length} waiting on someone`, tone: 'warm' }
					: TAGLINE
	);
</script>

<svelte:head><title>Today · Chief</title></svelte:head>

<!-- The Dash's content. On a wide screen it is the summary column beside
     Jot, both at once (audit M8); narrower, it is the second view. -->
{#snippet dashBody()}
<div class="dash-body">
		{#if live}
			<p class="eyebrow date">{weekday} · {date}</p>
		{:else}
			<SectionHead label="A sample Dash" t="cool" />
		{/if}

		{#if dash.jots.toSphere.length}
			<Banner
				t="ai"
				title="{dash.jots.toSphere.length} {dash.jots.toSphere.length === 1 ? 'jot' : 'jots'} to sphere"
				meta="Newest: “{dash.jots.toSphere[0][1].text}”"
			/>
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
	<div class="dash-aside">{@render dashBody()}</div>
{/snippet}

<Screen horizon aside={wide ? dashAside : undefined}>
	<div class="home-top">
		{#if live && !wide}
			<div class="home-switch">
				<StateSwitch
					a="Jot"
					b="Dash"
					aIcon="spark"
					bIcon="dash"
					id={viewId}
					label="Home view"
					bind:active={view}
				/>
			</div>
		{/if}

		<header class="hello">
			<p class="eyebrow hello-date">{weekday} · {date}</p>
			<h1>{greetLead}<span class="pop-word">{greetLast}</span></h1>
			<p class="lead" class:urgent={lead.tone === 'alert'}>{lead.text}</p>
		</header>
	</div>

	{#if !live}
		<Banner
			t="cool"
			title="Welcome to Chief"
			meta="Sign in to keep your own records. Nothing here is saved until you do."
		/>
		<Btn t="cool" href="/signin" label="Sign in" />
	{:else if emptyLive}
		<Banner
			t="cool"
			title="This account is empty"
			meta="Set up your first organization to begin."
		/>
		<Row href="/onboarding/welcome" title="Set up this account" trailing="›" />
	{/if}

	{#if live}
	<div
		class="jot-panel"
		role={wide ? undefined : 'tabpanel'}
		id="{viewId}-panel-0"
		aria-labelledby={wide ? undefined : `${viewId}-tab-0`}
		hidden={!wide && view !== 0}
	>
		<div class="stages">
			<Expander
				label="Throw it"
				icon="throw"
				t="brand"
				lead
				lede="No title, nothing to choose — it lands in All spheres."
			>
				<div class="composer">
					<textarea
						rows="3"
						bind:value={draft}
						aria-label="Jot text"
						placeholder="Type a thought. One line is enough."
						onkeydown={onDraftKey}
					></textarea>

					<!-- Text only for now: voice capture is not built, so it is not
					     offered (it used to lead to a mock listening screen). -->
					<div class="tools">
						<button class="go" type="button" disabled={!canThrow} onclick={throwIt}>
							<Icon name="throw" size={18} />
							Throw it
						</button>
					</div>
					{#if failed}<Alert title="Could not throw it" meta={status.error || 'Try again.'} />{/if}
				</div>
			</Expander>

			<div class="rest">
				<Expander
					label="Sphere it"
					icon="sphere"
					t="cool"
					count={queue.length}
					lede="Group your thoughts"
					open={queue.length > 0}
				>
					{#if justSphered}
						<div class="sphered-note" role="status">
							<strong>Sphered{justSphered.org ? ` to ${justSphered.org}` : ''}.</strong>
							“{justSphered.text}” now waits in Task it below.
							<a href="/jot/history">All sphered jots ›</a>
						</div>
					{/if}
					<!-- How many are waiting, and a way through them, at the top
					     where it is seen (Robert, 5 Dec 2026). -->
					{#if queue.length > 1}
						<div class="stepper">
							<button type="button" onclick={() => stepSphere(-1)} aria-label="Previous jot">‹</button>
							<span><strong>{sphereAt + 1}</strong> of <strong>{queue.length}</strong> waiting</span>
							<button type="button" onclick={() => stepSphere(1)} aria-label="Next jot">›</button>
						</div>
					{/if}
					{#each queue as [id, jot] (id)}
						{#if id === activeSphereId}
							<SphereIt
								{id}
								{jot}
								ondone={(next) => {
									const after = work.jots[id];
									justSphered = {
										text: jot.text.length > 60 ? `${jot.text.slice(0, 57)}…` : jot.text,
										org: after?.org ? (currentBook().orgs[after.org]?.name ?? '') : ''
									};
									if (next === 'task') {
										taskJotId = id;
										queueMicrotask(() =>
											document.querySelector('.task-it')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
										);
									}
								}}
							/>
						{:else}
							<button type="button" class="queued" onclick={() => (sphereJotId = id)}>{jot.text}</button>
						{/if}
					{:else}
						<Blank onCard>Nothing waiting. Every jot has a place.</Blank>
					{/each}
				</Expander>

				<Expander label="Task it" icon="task" t="warm" count={toTask.length} lede="Turn into action" open={toTask.length > 0}>
					{#each toTask as [id, jot] (id)}
						{#if id === activeTaskId}
							<TaskIt {...taskProps(jot, id)} stay ondone={() => (taskJotId = '')} />
						{:else}
							<button type="button" class="queued" onclick={() => (taskJotId = id)}>{jot.text}</button>
						{/if}
					{:else}
						<Blank onCard>Sphered jots wait here until you make one a task — or never do.</Blank>
					{/each}
				</Expander>
			</div>
		</div>
	</div>
	{/if}
	<!-- Signed out, Home shows the sample Dash under the welcome rather
	     than empty dusk (audit M1). -->
	{#if !wide}
		<div
			class="dash-panel"
			role={live ? 'tabpanel' : undefined}
			id="{viewId}-panel-1"
			aria-labelledby={live ? `${viewId}-tab-1` : undefined}
			hidden={live && view !== 1}
		>
			{@render dashBody()}
		</div>
	{/if}
</Screen>

<style>
	.sphered-note {
		padding: 10px 12px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--tone-cool) 12%, #ffffff);
		border: 1px solid color-mix(in srgb, var(--tone-cool) 35%, #ffffff);
		font-size: 14px;
		line-height: 1.45;
		color: var(--ink);
	}
	.sphered-note a {
		display: inline-block;
		margin-left: 4px;
		font-weight: 700;
		color: var(--tone-cool);
	}
	.stepper {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 4px;
		border-radius: 999px;
		background: color-mix(in srgb, var(--tone-cool) 14%, #ffffff);
		font-size: 15px;
		color: var(--ink);
	}
	.stepper button {
		width: 44px;
		height: 44px;
		border: 0;
		border-radius: 50%;
		background: #ffffff;
		box-shadow: 0 2px 6px rgba(20, 12, 60, 0.18);
		font-size: 22px;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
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
	.queued {
		display: block;
		width: 100%;
		text-align: left;
		min-height: 44px;
		padding: 8px 14px;
		border: 1px solid var(--glass-line);
		border-radius: var(--r-sm);
		background: var(--glass);
		font-family: inherit;
		font-size: 15px;
		color: var(--ink-2);
		cursor: pointer;
		box-shadow: var(--pane-shadow, var(--glass-shadow));
	}
	.home-top,
	.dash-body {
		display: flex;
		flex-direction: column;
		gap: 11px;
	}
	.jot-panel {
		container-type: inline-size;
	}
	.stages,
	.rest {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 24px;
	}

	.hello {
		padding: 6px 2px 0;
		margin-bottom: 11px;
	}
	.hello-date {
		display: none;
	}
	/* The one line of display type on the screen, set heavy enough to
	   hold against the sunrise behind it. */
	.hello h1 {
		margin: 0;
		font-family: var(--font-display);
		font-weight: 700;
		font-size: 33px;
		line-height: 1.08;
		letter-spacing: -0.018em;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.lead {
		margin: 5px 0 0;
		font-size: 15px;
		font-weight: 500;
		line-height: 1.4;
		color: var(--on-field-2);
		text-shadow: 0 1px 10px rgba(24, 16, 80, 0.4);
	}
	/* Still the attention tone, lifted to carry on the field. */
	.lead.urgent {
		color: #ffd9ad;
		font-weight: 600;
	}
	.date {
		margin: 0 2px;
		color: var(--on-field-2);
	}

	/* A light object held inside the coloured panel: lit along its top,
	   shaded underneath, with the panel's own shadow falling on it. */
	.composer {
		border: 1px solid rgba(255, 255, 255, 0.95);
		border-radius: var(--r-md);
		background: linear-gradient(180deg, #ffffff 0%, #fbf9ff 55%, #f1edfc 100%);
		padding: 6px;
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 -12px 18px -14px rgba(86, 66, 170, 0.3),
			0 12px 26px -12px rgba(24, 4, 50, 0.7);
	}
	.composer:focus-within {
		box-shadow:
			inset 0 1px 0 #ffffff,
			inset 0 -12px 18px -14px rgba(86, 66, 170, 0.3),
			0 0 0 3px rgba(255, 255, 255, 0.45),
			0 12px 26px -12px rgba(24, 4, 50, 0.7);
	}
	textarea {
		display: block;
		width: 100%;
		border: 0;
		background: transparent;
		padding: 12px 12px 6px;
		font-family: inherit;
		font-size: 17px;
		line-height: 1.45;
		color: var(--ink);
		resize: none;
	}
	textarea:focus {
		outline: none;
	}
	textarea::placeholder {
		color: var(--ink-4);
	}
	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 7px;
		padding: 4px 4px 4px;
	}
	.go {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		padding: 0 16px;
		border: 0;
		border-radius: 999px;
		background: var(--gloss), linear-gradient(118deg, #4b8dd3 0%, #2f6aa8 45%, #204d7b 100%);
		color: #ffffff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.6),
			0 0 0 1px rgba(32, 77, 123, 0.35),
			0 10px 20px -8px rgba(32, 77, 123, 0.9);
		font-family: var(--font-display);
		font-size: 16px;
		font-weight: 700;
		letter-spacing: 0.01em;
		text-decoration: none;
		text-shadow: 0 1px 2px rgba(10, 30, 60, 0.4);
		cursor: pointer;
	}
	/* Disabled reads as waiting, not as a different colour of button:
	   the same pill in unlit glass. */
	.go:disabled {
		background: linear-gradient(180deg, #ebe7f8 0%, #dcd6f0 100%);
		color: #6a6592;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.9),
			inset 0 0 0 1px rgba(86, 66, 170, 0.14);
		text-shadow: none;
		cursor: default;
	}
	.go:focus-visible {
		outline: 2px solid var(--tone-cool);
		outline-offset: 2px;
	}

	@media (max-width: 23.5rem) {
		.go {
			padding-inline: 13px;
			font-size: 15px;
		}
	}

	@media (min-width: 48rem) {
		.home-top {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas: 'greeting switch';
			align-items: start;
			gap: 18px;
			padding: clamp(20px, 2.5vw, 32px);
			margin-bottom: 11px;
			/* Smoke, not paper: the greeting stays white on the field at
			   every width, and the sunrise shows through behind it. */
			border: 1px solid var(--smoke-line);
			border-radius: var(--r-lg);
			background: rgba(26, 18, 92, 0.16);
			box-shadow: var(--smoke-shadow);
		}
		.home-switch {
			grid-area: switch;
		}
		.hello {
			grid-area: greeting;
			margin: 0;
			padding: 0;
		}
		.hello-date {
			display: block;
			margin: 0 0 9px;
			color: var(--on-field-2);
		}
		.hello h1 {
			font-size: clamp(2.25rem, 3.6vw, 3.1rem);
		}
		.lead {
			margin-top: 8px;
			font-size: 16.5px;
		}
		.dash-panel .date {
			display: none;
		}
		.stages,
		.rest {
			gap: 18px;
		}
		.composer {
			padding: 8px;
		}
		textarea {
			min-height: 8rem;
			padding: 14px;
			font-size: 18px;
		}
		textarea {
			resize: vertical;
		}
		textarea::placeholder {
			color: var(--ink-3);
		}

		@container (min-width: 42rem) {
			.stages {
				grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
				align-items: start;
				gap: 20px;
			}
		}
	}
</style>
