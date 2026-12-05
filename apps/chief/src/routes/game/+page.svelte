<script>
	/**
	 * Kingdom Trail: the Game behind the red circle (design: Donald,
	 * Seattle, Claude, on Robert's rules). An Oregon Trail–style run of
	 * real-life seasons: start with little, form and align organizations,
	 * then assets, and rise above natural and harmful forces.
	 *
	 * The run never changes your records. "Make it real" is the one bridge
	 * out: it turns a played scenario into a plan in one of your spheres, by
	 * your own act. The way back is Proven (proven.js): when that plan's
	 * near-term goals are done for real, you face the scenario stronger.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Note, Select } from '$lib/kit';
	import { addPlan, savePlan } from '$lib/live.js';
	import { shell, status, work } from '$lib/state.svelte.js';
	import { currentBook } from '$lib/assets.js';
	import { gamePlans, progressOf, provenIds } from '$lib/game/proven.js';
	import { sphereOf } from '$lib/spheres.js';
	import { sphereLabel } from '$lib/rows.js';
	import { scenarioById } from '$lib/game/scenarios.js';
	import { INTERESTS, offer, prepare, prepMoves, walkAway } from '$lib/game/negotiation.js';
	import { mirrorFrom } from '$lib/game/mirror.js';
	import { CAMPAIGNS } from '$lib/game/campaigns.js';
	import { forgetRun, loadRun, readLocal, saveRun } from '$lib/game/store.js';
	import { onMount } from 'svelte';
	import {
		DIFFICULTY,
		GAME_NAME,
		PACES,
		PROVEN_BONUS,
		LEVELS,
		campaignResult,
		lengthOf,
		levelsOf,
		newCampaign,
		turnLabel,
		turnsOf,
		STARTS,
		choose,
		draw,
		gradeOf,
		isProven,
		ledger,
		move,
		movesFor,
		newRun,
		planFrom,
		riseOf,
		setPace,
		settle,
		stagesOf,
		stalledOrgs
	} from '$lib/game/engine.js';

	// Kept on this device, and in your account once wave 25 is applied
	// (store.js), so a run follows you between devices.
	let run = $state(readLocal());
	onMount(async () => {
		const found = await loadRun();
		if (found && (!run || (found.savedAt ?? 0) > (run.savedAt ?? 0))) run = found;
	});
	function save() {
		saveRun(run ? /** @type {any} */ ($state.snapshot(run)) : null);
	}

	/* ── Start ── */
	// The trail (20 seasons, a start of your choosing) or a campaign (a set
	// story, week by week).
	let pickMode = $state(/** @type {'trail'|'campaign'} */ ('trail'));
	const CAMPAIGN = CAMPAIGNS.dependable;
	let pickStart = $state('paycheck');
	let pickDiff = $state(/** @type {'calm'|'real'|'hard'} */ ('real'));
	let purpose = $state('');
	// Play forward from where you are: a read-only copy of your records.
	const mirror = $derived(status.source === 'live' && pickStart === 'mirror' ? mirrorFrom() : null);
	let mirrorIn = $state('');
	let mirrorOut = $state('');
	$effect(() => {
		if (mirror && !mirrorIn && !mirrorOut) {
			mirrorIn = mirror.inMonthly ? String(mirror.inMonthly) : '';
			mirrorOut = mirror.outMonthly ? String(mirror.outMonthly) : '';
		}
	});
	const num = (/** @type {string} */ v) => Math.max(0, Math.round(Number(String(v).replace(/[^0-9.]/g, '')) || 0));
	function begin() {
		const m = mirror ? { ...mirror, inMonthly: num(mirrorIn), outMonthly: num(mirrorOut) } : null;
		const seed = Date.now() & 0x7fffffff;
		run = pickMode === 'campaign' ? newCampaign(CAMPAIGN.id, pickDiff, seed, purpose) : newRun(pickStart, pickDiff, seed, purpose, m);
		said = '';
		result = null;
		settled = [];
		save();
	}

	/* ── Season ── */
	let said = $state('');
	let forming = $state(false);
	let formRole = $state('Operating');
	let formName = $state('');
	const l = $derived(run ? ledger(run) : null);
	const stages = $derived(run ? stagesOf(run) : null);
	const lv = $derived(run && !run.campaign ? levelsOf(run) : null);
	const camp = $derived(run?.campaign ? campaignResult(run) : null);
	const turn = $derived(run ? (turnsOf(run)?.[run.season - 1] ?? null) : null);
	const total = $derived(run ? lengthOf(run) : 20);
	const moves = $derived(run ? movesFor(run) : []);
	const stalled = $derived(run ? stalledOrgs(run) : []);
	const fresh = $derived(run ? run.movesLeft === PACES[run.pace].moves : false);

	/** @param {string} id */
	function doMove(id) {
		if (!run) return;
		if (id === 'form' && !forming) {
			forming = true;
			return;
		}
		said = move(run, id, id === 'form' ? { role: formRole, name: formName } : {});
		forming = false;
		formName = '';
		save();
	}
	/** @param {'conserve'|'steady'|'push'} p */
	function pace(p) {
		if (!run) return;
		setPace(run, p);
		save();
	}

	/* ── The season's event ── */
	let picked = $state(-1);
	/** @type {import('$lib/game/engine.js').Entry|null} */
	let result = $state(null);
	/** @type {string[]} */
	let settled = $state([]);
	const scenario = $derived(run?.event ? scenarioById(run.event) : null);
	const grade = $derived(run && scenario ? gradeOf(run, scenario.severity, scenario.id) : null);
	const rise = $derived(run ? riseOf(run, run.event) : null);
	const provenHere = $derived(Boolean(run && scenario && isProven(run, scenario.id)));

	function face() {
		if (!run) return;
		said = '';
		picked = -1;
		const s = draw(run);
		if (!s) close([`A quiet season. Nothing arrived that fits where you are.`]);
		save();
	}
	function decide() {
		if (!run || picked < 0) return;
		result = choose(run, picked);
		picked = -1;
		if (run.table && scenario?.table) {
			picks = scenario.table.issues.map(() => 0);
			declined = '';
		}
		save();
	}

	/* ── The negotiation table ── */
	/** @type {number[]} */
	let picks = $state([]);
	let declined = $state('');
	const table = $derived(run?.table && scenario?.table ? scenario.table : null);
	const preps = $derived(run && table ? prepMoves(run) : []);
	/** @param {string} id */
	function prep(id) {
		if (!run) return;
		prepare(run, id);
		save();
	}
	/** @param {boolean} [press] */
	function makeOffer(press = false) {
		if (!run) return;
		const r = offer(run, picks, { press });
		if (!r) return;
		if ('declined' in r) declined = r.why;
		else {
			result = r.entry;
			declined = '';
		}
		save();
	}
	function leave() {
		if (!run) return;
		const r = walkAway(run);
		if (r) result = r.entry;
		declined = '';
		save();
	}
	/** @param {string[]} [extra] */
	function close(extra = []) {
		if (!run) return;
		settled = [...extra, ...settle(run)];
		result = null;
		realOf = null;
		save();
	}
	function next() {
		settled = [];
		said = '';
		provenSaid = '';
	}
	function endRun() {
		if (!run) return;
		run.ended = true;
		save();
	}
	function fresh_start() {
		const was = run ? /** @type {any} */ ($state.snapshot(run)) : null;
		run = null;
		settled = [];
		result = null;
		void forgetRun(was);
	}

	/* ── Make it real ── */
	/** @type {import('$lib/game/engine.js').Entry|null} */
	let realOf = $state(null);
	let realSphere = $state('');
	let making = $state(false);
	let madeId = $state('');
	let makeError = $state('');
	const live = $derived(status.source === 'live');

	/* ── Proven: the way back from your records ── */
	const provenNow = $derived(live ? provenIds(work.plans, work.endeavors, currentBook().assets) : []);
	const fromGame = $derived(live ? gamePlans(work.plans, work.endeavors, currentBook().assets) : []);
	let provenSaid = $state('');
	$effect(() => {
		if (!run || !live) return;
		const have = run.proven ?? [];
		if (provenNow.join() === have.join()) return;
		const fresh = provenNow.filter((x) => !have.includes(x));
		run.proven = [...provenNow];
		if (fresh.length) {
			const names = fresh.map((x) => `“${scenarioById(x)?.title ?? x}”`).join(', ');
			provenSaid = `Proven in your own records: ${names}. Every near-term goal is done, so you face ${fresh.length === 1 ? 'it' : 'them'} stronger in every run.`;
		}
		save();
	});
	/** A Journal entry's plan, with how far it has got. @param {import('$lib/game/engine.js').Entry} e */
	function planOf(e) {
		const p = e.plan ? work.plans[e.plan] : null;
		return p && e.plan ? { id: e.plan, ...progressOf(p, work.endeavors, currentBook().assets) } : null;
	}
	const sphereOptions = $derived(
		shell.spheres.filter((k) => k && k !== 'all').map((k) => ({ value: k, label: sphereLabel(sphereOf(k).name) }))
	);
	/** The Journal entry in the run itself (result may be a copy). @param {import('$lib/game/engine.js').Entry} e */
	const inJournal = (e) => run?.journal.find((x) => x.season === e.season && x.id === e.id) ?? null;
	/** @param {import('$lib/game/engine.js').Entry} e */
	function openReal(e) {
		realOf = e;
		// Made once already: open that plan rather than making a second.
		const had = inJournal(e)?.plan;
		madeId = had && work.plans[had] ? had : '';
		makeError = '';
		realSphere = realSphere || (shell.sphere !== 'all' ? shell.sphere : '');
		setTimeout(() => document.querySelector('.real')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
	}
	async function makeReal() {
		if (!realOf || !realSphere || making) return;
		making = true;
		makeError = '';
		const p = planFrom(realOf);
		const id = await addPlan({ title: p.title, purpose: p.purpose, sphere: realSphere });
		if (id) {
			await savePlan(id, {
				paragraphs: p.paragraphs.map((x, i) => ({ id: `g${Date.now().toString(36)}${i}`, ...x, pushed: null }))
			});
			madeId = id;
			const entry = inJournal(realOf);
			if (entry) {
				entry.plan = id;
				save();
			}
		} else makeError = status.error || 'Could not make the plan.';
		making = false;
	}

	/* ── Words ── */
	const money = (/** @type {number} */ n) =>
		`${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
	const when = (/** @type {number} */ s) => (run ? turnLabel(run, s) : '');
	const KIND = { natural: 'Natural force', evil: 'Harmful force', good: 'Good organization', inside: 'Inside your Sphere' };
	const GRADE = { neutralized: 'Neutralized', weathered: 'Weathered', hit: 'A hit: recovery ahead', none: '' };
	const ROLES = ['Operating', 'Holding', 'Family', 'Service'];
</script>

<svelte:head><title>{GAME_NAME} · Chief</title></svelte:head>

<Screen back="/" nav={false}>
	{#if !run}
		<!-- ── START ── -->
		<header class="hero">
			<p class="eyebrow">The Game</p>
			<h1>{GAME_NAME}</h1>
			<p class="lede">
				Start with little. Live through real-life seasons. Form your organizations and align them, then
				form and align your assets, and rise above what comes against you. Any scenario you play can
				become a real plan.
			</p>
		</header>

		<section class="surface rules" aria-label="The rules">
			<div class="surface-head"><span class="name">The rules</span></div>
			<ol class="surface-body">
				<li>If your organizations are not becoming and overcoming, neither are you.</li>
				<li>Good organizations outside yours do not need to fall for yours to rise.</li>
				<li>Negotiation is key: by persuasion and influence, not bullying.</li>
				<li>The forces against you are natural or harmful. You neutralize them by your strength to rise above.</li>
				<li>Money is one medium; assets are the other.</li>
				<li>Real life, not fantasy.</li>
				<li>A scenario you play can become a real plan.</li>
			</ol>
		</section>

		<div class="seg two" role="radiogroup" aria-label="Which game">
			<button type="button" role="radio" aria-checked={pickMode === 'trail'} onclick={() => (pickMode = 'trail')}>
				<strong>The trail</strong><span>Five years, season by season; climb five Sphere levels</span>
			</button>
			<button type="button" role="radio" aria-checked={pickMode === 'campaign'} onclick={() => (pickMode = 'campaign')}>
				<strong>A campaign</strong><span>Three months, week by week, one mission</span>
			</button>
		</div>

		{#if pickMode === 'campaign'}
			<section class="surface" aria-label="The campaign">
				<div class="surface-head"><span class="name">{CAMPAIGN.name}</span><span class="meta">{CAMPAIGN.turns.length} turns</span></div>
				<div class="surface-body">
					<p class="setup">{CAMPAIGN.meta}. $1,500 to start, a skill, borrowed tools, and limited time.</p>
					<p class="setup"><strong>Mission:</strong> {CAMPAIGN.goal}</p>
					<ol class="turns">
						{#each CAMPAIGN.turns as t (t.label)}<li><strong>{t.label}</strong> · {t.aim}</li>{/each}
					</ol>
					<p class="small">A modest, dependable service and a larger cooperative partnership can both succeed. Growth that breaks promises does not.</p>
				</div>
			</section>
		{:else}
		<section class="surface" aria-label="Choose a start">
			<div class="surface-head"><span class="name">Choose a start</span></div>
			<div class="surface-body">
				{#each STARTS as s (s.id)}
					<button type="button" class="opt" aria-pressed={pickStart === s.id} onclick={() => (pickStart = s.id)}>
						<span class="radio" aria-hidden="true"></span>
						<span class="ot"><strong>{s.name}</strong><span>{s.meta}</span><em>Aim: {s.goal}</em></span>
					</button>
				{/each}
				{#if live}
					<button type="button" class="opt" aria-pressed={pickStart === 'mirror'} onclick={() => (pickStart = 'mirror')}>
						<span class="radio" aria-hidden="true"></span>
						<span class="ot"><strong>From your own records</strong><span>A copy of your money, assets, organizations and what you owe</span><em>Aim: play forward from where you are. Your records are read, never changed.</em></span>
					</button>
				{/if}
			</div>
		</section>
		{/if}
		{#if mirror && pickMode === 'trail'}
			<section class="surface" aria-label="Your copy">
				<div class="surface-head"><span class="name">What is copied</span><span class="meta">read only</span></div>
				<div class="surface-body">
					<p class="setup">
						Cash {money(mirror.cash)} · {mirror.assets.length} asset{mirror.assets.length === 1 ? '' : 's'} worth {money(mirror.assets.reduce((n, a) => n + a.worth, 0))}
						· {mirror.orgs.length - 1} organization{mirror.orgs.length === 2 ? '' : 's'} · owed {money(mirror.debts.reduce((n, d) => n + d.balance, 0))}
					</p>
					<div class="form-org">
						<Field label="Cash in, a month" placeholder="For example: 4000" bind:value={mirrorIn} />
						<Field label="Cash out, a month (before loan payments)" placeholder="For example: 3500" bind:value={mirrorOut} />
					</div>
				</div>
			</section>
		{/if}

		<div class="seg" role="radiogroup" aria-label="How hard">
			{#each Object.entries(DIFFICULTY) as [k, d] (k)}
				<button type="button" role="radio" aria-checked={pickDiff === k} onclick={() => (pickDiff = /** @type {any} */ (k))}>
					<strong>{d.label}</strong><span>{d.meta}</span>
				</button>
			{/each}
		</div>
		<Field label="Your Sphere's purpose (optional)" placeholder="For example: provide, build, serve" bind:value={purpose} />
		{#if fromGame.length}
			{@render realWork()}
		{/if}
		<Btn t="warm" label={pickMode === 'campaign' ? 'Begin week 1' : 'Begin season 1'} onclick={begin} disabled={pickMode === 'trail' && pickStart === 'mirror' && !mirror} />
		<Note>
			Amounts are examples for learning, not financial, legal or tax advice. The game never changes your
			records: only Make it real does, by making a plan you asked for.
		</Note>
	{:else if run.ended}
		<!-- ── END ── -->
		<header class="hero">
			<p class="eyebrow">{GAME_NAME} · {run.campaign ? CAMPAIGNS[run.campaign]?.name : when(Math.min(run.season, total))}</p>
			{#if camp}
				<h1>{camp.outcome === 'cooperative' ? 'A cooperative partnership' : camp.outcome === 'dependable' ? 'A dependable service' : 'Not dependable yet'}</h1>
				<p class="lede">
					{camp.outcome === 'cooperative'
						? 'Both organizations came out stronger, and every measure held.'
						: camp.outcome === 'dependable'
							? 'Modest, reliable, and yours. Every measure held.'
							: 'Some measures did not hold. Cash alone cannot make up for them: see below, and try again.'}
					Cash {money(l?.cash ?? 0)}, {money(l?.inMonthly ?? 0)} a month coming in.
				</p>
			{:else}
				<h1>{(lv?.reached ?? 0) >= 5 ? 'Your Kingdom stands' : lv?.reached ? `Level ${lv.reached}: ${LEVELS[lv.reached - 1].name}` : 'The run is over'}</h1>
				<p class="lede">
					Net worth {money(l?.net ?? 0)}, from {money(run.startNet)} at the start. Real life continues: what you
					learned is in the Journal, and any of it can become a real plan.
				</p>
			{/if}
		</header>
		{@render standing()}
		{@render journal()}
		<Btn t="warm" label="Start a new run" onclick={fresh_start} />
	{:else if scenario && table && run.table}
		<!-- ── NEGOTIATION TABLE ── -->
		<p class="when">{when(run.season)} · at the table with {scenario.counterpart}</p>
		<section class="surface k-good event" aria-label="The other side">
			<div class="surface-head"><span class="name">{scenario.counterpart}</span><span class="meta">trust {run.trust[scenario.counterpart ?? ''] ?? 0}</span></div>
			<div class="surface-body">
				<p class="setup"><strong>Their position:</strong> {table.position}</p>
				<div class="chips-row">
					<span class="chips-label">Why they want it</span>
					{#each table.interests as i (i)}
						{#if run.table.revealed.includes(i)}
							<span class="chip on">{INTERESTS[i]}</span>
						{:else}
							<span class="chip">Not known yet</span>
						{/if}
					{/each}
				</div>
				{#each run.table.said as line (line)}<p class="small">{line}</p>{/each}
			</div>
		</section>

		{#if run.table.prep > 0}
			<section class="surface" aria-label="Prepare">
				<div class="surface-head"><span class="name">Prepare</span><span class="meta">{run.table.prep} left</span></div>
				<div class="surface-body">
					{#each preps as m (m.id)}
						<button type="button" class="mv" disabled={!m.open} onclick={() => prep(m.id)}>
							<strong>{m.label}</strong><span>{m.meta}</span>
						</button>
					{/each}
				</div>
			</section>
		{/if}

		<section class="surface" aria-label="Your offer">
			<div class="surface-head"><span class="name">Your offer</span><span class="meta">{3 - run.table.rounds} offer{3 - run.table.rounds === 1 ? '' : 's'} left</span></div>
			<div class="surface-body">
				{#each table.issues as iss, i (iss.id)}
					<div class="issue">
						<span class="chips-label">{iss.label}</span>
						<div class="roles" role="radiogroup" aria-label={iss.label}>
							{#each iss.options as o, j (o.label)}
								<button type="button" role="radio" aria-checked={picks[i] === j} onclick={() => (picks[i] = j)}>{o.label}</button>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		</section>
		{#if declined}<Alert title="They declined" meta={declined} />{/if}
		<Btn t="warm" label="Make the offer" onclick={() => makeOffer()} />
		<Btn primary={false} label="Walk away: no deal is a fine deal" onclick={leave} />
		<button type="button" class="quiet press" onclick={() => makeOffer(true)}>Press them to take it (pressure: costs trust and standing)</button>
	{:else if scenario && grade}
		<!-- ── EVENT ── -->
		<p class="when">{when(run.season)} · {run.purpose || 'Your Sphere'}</p>
		<section class="surface event k-{scenario.kind}" aria-label={scenario.title}>
			<div class="surface-head">
				<span class="name">{scenario.title}</span>
				<span class="meta">{KIND[scenario.kind]} · {scenario.force}</span>
			</div>
			<div class="surface-body">
				<p class="setup">{scenario.setup}</p>
				{#if scenario.severity}
					<div class="rise">
						<div class="rise-top">
							<span>Strength to rise above</span>
							<strong>{grade.have} of {grade.need} needed</strong>
						</div>
						<div class="bar" aria-hidden="true"><span style="width:{Math.min(100, (grade.have / Math.max(1, grade.need)) * 100)}%"></span></div>
						<p class="rise-parts">
							Reserve {rise?.reserve} · Coverage {rise?.coverage} · Proof {rise?.proof} · Allies {rise?.allies} · Standing {rise?.standing}
							{#if rise?.proven}· Proven {rise.proven}{/if} · Severity {scenario.severity} of 5
						</p>
						<p class="rise-grade g-{grade.grade}">{GRADE[/** @type {keyof typeof GRADE} */ (grade.grade)]}{grade.grade === 'neutralized' ? ': losses halved' : grade.grade === 'hit' ? ': losses are heavier' : ''}</p>
					</div>
				{:else if scenario.kind === 'good'}
					<p class="friend">Not an enemy. Their rise does not cost yours.</p>
				{/if}
				{#if provenHere}
					<p class="proven-line">✓ Proven: you have done this one for real.{scenario.severity ? ` +${PROVEN_BONUS} strength.` : scenario.table ? ' One more move to prepare at the table.' : ''}</p>
				{/if}
			</div>
		</section>
		<p class="label">Choose a way through</p>
		<div class="choices" role="radiogroup" aria-label="Choices">
			{#each scenario.choices as c, i (c.label)}
				<button type="button" role="radio" aria-checked={picked === i} class="choice" class:pressure={c.path === 'pressure'} onclick={() => (picked = i)}>
					<strong>{c.label}</strong>
					<span>{c.cost}</span>
					{#if c.path === 'pressure'}<em>Pressure: wins once, costs trust</em>{/if}
				</button>
			{/each}
		</div>
		<Btn t="warm" label={picked < 0 ? 'Pick one above' : 'Choose this'} disabled={picked < 0} onclick={decide} />
	{:else if result}
		<!-- ── RESULT ── -->
		<p class="when">{when(run.season)}</p>
		<section class="surface" aria-label="What happened">
			<div class="surface-head">
				<span class="name">{result.title}</span>
				{#if result.grade !== 'none'}<span class="meta">{GRADE[/** @type {keyof typeof GRADE} */ (result.grade)]}</span>{/if}
			</div>
			<div class="surface-body">
				<p class="setup"><strong>You chose:</strong> {result.choice}</p>
				{#each result.notes as n (n)}<p class="setup">{n}</p>{/each}
				<p class="lesson">{result.lesson}</p>
			</div>
		</section>
		<Btn t="cool" label="Make it real" onclick={() => result && openReal(result)} />
		<Btn primary={false} label={run.campaign ? 'Close the books' : "Close the season's books"} onclick={() => close()} />
	{:else if settled.length}
		<!-- ── SETTLED ── -->
		<p class="when">The books for {when(run.season - 1)} are closed</p>
		<section class="surface" aria-label="Season closed">
			<div class="surface-head"><span class="name">Season report</span></div>
			<div class="surface-body">
				{#each settled as n (n)}<p class="setup">{n}</p>{/each}
			</div>
		</section>
		<Btn t="warm" label={run.ended ? 'See how it ended' : `Begin ${when(run.season).toLowerCase()}`} onclick={next} />
	{:else}
		<!-- ── SEASON ── -->
		<header class="hero small">
			<p class="eyebrow">{GAME_NAME} · {run.campaign ? CAMPAIGNS[run.campaign]?.name : run.start === 'mirror' ? 'From your own records' : STARTS.find((s) => s.id === run?.start)?.name}</p>
			<h1>{when(run.season)}</h1>
			{#if turn}<p class="lede">This turn: {turn.aim}.</p>{/if}
			<div class="trail" style="grid-template-columns: repeat({total}, 1fr)" aria-label="Turn {run.season} of {total}">
				{#each Array.from({ length: total }, (_, i) => i + 1) as s (s)}
					<span class:past={s < (run?.season ?? 0)} class:now={s === run?.season}></span>
				{/each}
			</div>
		</header>

		{#if l}
			<section class="surface" aria-label="Ledger">
				<div class="surface-head"><span class="name">The ledger</span><span class="meta">{l.runway >= 99 ? '' : `${l.runway.toFixed(1)} months of runway`}</span></div>
				<div class="surface-body ledger">
					<div><span>Cash</span><strong class:neg={l.cash < 0}>{money(l.cash)}</strong></div>
					<div><span>Worth</span><strong>{money(l.worth)}</strong></div>
					<div><span>Owed</span><strong>{money(l.owed)}</strong></div>
					<div><span>Net worth</span><strong>{money(l.net)}</strong></div>
					<div><span>Cash In a month</span><strong>{money(l.inMonthly)}</strong></div>
					<div><span>Cash Out a month</span><strong>{money(l.outMonthly)}</strong></div>
				</div>
			</section>
		{/if}

		{#if stalled.length}
			<Alert title="If your organizations are not becoming and overcoming, neither are you" meta="{stalled.map((o) => o.name).join(', ')} {stalled.length === 1 ? 'has' : 'have'} stalled. A move that adds a customer, a Manager or an aim gets it going." />
		{/if}

		{@render standing()}

		<section class="surface" aria-label="Your organizations">
			<div class="surface-head"><span class="name">Your organizations</span><span class="meta">{run.orgs.length}</span></div>
			<div class="surface-body">
				{#each run.orgs as o (o.id)}
					{@const held = run.assets.filter((a) => a.org === o.id)}
					<div class="org">
						<strong>{o.name}</strong>
						<span>{o.id === 'me' ? 'You' : `${o.role} · ${o.manager ? 'Manager named' : 'no Manager yet'}`}{stalled.includes(o) ? ' · stalled' : ''}</span>
						{#if held.length}<span class="held">{held.map((a) => `${a.name}${a.worth ? ` ${money(a.worth)}` : ''}${a.leased ? ' (leased out)' : ''}`).join(' · ')}</span>{/if}
					</div>
				{/each}
			</div>
		</section>

		{#if fresh}
			<div class="seg" role="radiogroup" aria-label="Pace this season">
				{#each Object.entries(PACES) as [k, p] (k)}
					<button type="button" role="radio" aria-checked={run.pace === k} onclick={() => pace(/** @type {any} */ (k))}>
						<strong>{p.label}</strong><span>{p.meta}</span>
					</button>
				{/each}
			</div>
		{/if}

		<section class="surface" aria-label="Moves">
			<div class="surface-head"><span class="name">Your moves</span><span class="meta">{run.movesLeft} left this {run.campaign ? 'turn' : 'season'}</span></div>
			<div class="surface-body">
				{#each moves as m (m.id)}
					<button type="button" class="mv" disabled={!m.open || run.movesLeft <= 0} onclick={() => doMove(m.id)}>
						<strong>{m.label}</strong><span>{m.meta}</span>
					</button>
					{#if m.id === 'form' && forming}
						<div class="form-org">
							<div class="roles" role="radiogroup" aria-label="Role">
								{#each ROLES as r (r)}
									<button type="button" role="radio" aria-checked={formRole === r} onclick={() => (formRole = r)}>{r}</button>
								{/each}
							</div>
							<Field label="Name (optional)" placeholder="{formRole} organization" bind:value={formName} />
							<div class="row2">
								<Btn t="warm" label="Form it" onclick={() => doMove('form')} />
								<Btn primary={false} label="Cancel" onclick={() => (forming = false)} />
							</div>
						</div>
					{/if}
				{/each}
			</div>
		</section>
		{#if said}<p class="said" role="status">{said}</p>{/if}
		{#if provenSaid}<p class="said" role="status">✓ {provenSaid}</p>{/if}

		<Btn t="warm" label={run.campaign ? 'Face what comes' : 'Face the season'} onclick={face} />
		{@render journal()}
		<button type="button" class="quiet" onclick={endRun}>End this run</button>
	{/if}

	{#if realOf}
		<!-- ── MAKE IT REAL ── -->
		{@const p = planFrom(realOf)}
		<section class="surface real" aria-label="Make it real">
			<div class="surface-head"><span class="name">Make it real</span><span class="meta">a plan in one of your spheres</span></div>
			<div class="surface-body">
				<p class="setup"><strong>{p.title}</strong></p>
				<p class="setup">{p.purpose}</p>
				<ul class="tasks">
					{#each p.paragraphs.filter((x) => x.section === 'goals') as t (t.text)}<li>{t.text}</li>{/each}
				</ul>
				<p class="small">Game amounts come across as examples to verify. Nothing is posted to your books. Push each goal to an endeavor; when they are all done, this lesson is marked Proven and you face it stronger in every run.</p>
			</div>
		</section>
		{#if madeId}
			<Btn t="cool" href="/sphere/plans/{madeId}" label="Open the plan" />
			<button type="button" class="quiet" onclick={() => (realOf = null)}>Back to the game</button>
		{:else if live}
			<Select label="Which sphere" options={sphereOptions} placeholder="Choose a sphere" bind:value={realSphere} />
			{#if makeError}<Alert title="Could not make the plan" meta={makeError} />{/if}
			<Btn t="cool" label={making ? 'Making…' : 'Create the plan'} disabled={!realSphere || making} onclick={makeReal} />
			<button type="button" class="quiet" onclick={() => (realOf = null)}>Not now</button>
		{:else}
			<Note>Sign in to make it a real plan. The game never touches your records until you do this.</Note>
			<button type="button" class="quiet" onclick={() => (realOf = null)}>Not now</button>
		{/if}
	{/if}
</Screen>

{#snippet standing()}
	{#if run && camp}
		<section class="surface" aria-label="The mission">
			<div class="surface-head"><span class="name">The mission</span><span class="meta">{camp.dims.filter((d) => d.done).length} of {camp.dims.length} holding</span></div>
			<div class="surface-body">
				{#each camp.dims as d (d.key)}
					<div class="stage" class:done={d.done}>
						<span class="tick" aria-hidden="true">{d.done ? '✓' : ''}</span>
						<span><strong>{d.label}</strong>{#if !d.done}<em>{d.need}</em>{/if}</span>
					</div>
				{/each}
				<p class="counts">Kept {run.counts.kept} · Lifted {run.counts.lifted} · Overcome {run.counts.overcome}</p>
			</div>
		</section>
	{/if}
	{#if run && lv}
		<section class="surface" aria-label="Sphere level">
			<div class="surface-head">
				<span class="name">{lv.reached ? `Level ${lv.reached}: ${LEVELS[lv.reached - 1].name}` : 'Sphere level'}</span>
				<span class="meta">{lv.reached} of 5</span>
			</div>
			<div class="surface-body">
				<div class="ladder" aria-hidden="true">
					{#each lv.levels as x (x.n)}
						<span class:on={x.n <= lv.reached} class:next={x.n === lv.reached + 1}>{x.n}<em>{x.name}</em></span>
					{/each}
				</div>
				{#if lv.next}
					<p class="small">To reach level {lv.next.n}, {lv.next.name}: {lv.next.words.charAt(0).toLowerCase() + lv.next.words.slice(1)}</p>
					{#each lv.next.gates as g (g.label)}
						<div class="stage" class:done={g.done}>
							<span class="tick" aria-hidden="true">{g.done ? '✓' : ''}</span>
							<span><strong>{g.label}</strong></span>
						</div>
					{/each}
				{:else}
					<p class="setup">Every gate is open. Your Kingdom stands: keep it becoming.</p>
				{/if}
			</div>
		</section>
	{/if}
	{#if run && stages && !run.campaign}
		<section class="surface" aria-label="Establishing your Sphere">
			<div class="surface-head">
				<span class="name">Establishing your Sphere</span>
				<span class="meta">{stages.stages.filter((s) => s.done).length} of 4</span>
			</div>
			<div class="surface-body">
				{#each stages.stages as s (s.key)}
					<div class="stage" class:done={s.done}>
						<span class="tick" aria-hidden="true">{s.done ? '✓' : ''}</span>
						<span><strong>{s.label}</strong>{#if !s.done}<em>{s.need}</em>{/if}</span>
					</div>
				{/each}
				<p class="counts">
					Formed {run.counts.formed} · Aligned {run.counts.aligned} · Overcome {run.counts.overcome} · Kept {run.counts.kept} · Lifted {run.counts.lifted}
				</p>
				{#if run.proven?.length}
					<p class="counts proven-count">✓ Proven in your own records: {run.proven.map((x) => scenarioById(x)?.title ?? x).join(' · ')}</p>
				{/if}
			</div>
		</section>
	{/if}
{/snippet}

{#snippet realWork()}
	<section class="surface" aria-label="Played for real">
		<div class="surface-head"><span class="name">Played for real</span><span class="meta">{provenNow.length} of {fromGame.length} proven</span></div>
		<div class="surface-body">
			{#each fromGame as g (g.id)}
				<a class="entry real-row" href="/sphere/plans/{g.id}">
					<span class="ew">{g.proven ? '✓ ' : ''}{g.title}</span>
					<span>{g.proven ? `Proven: you face “${scenarioById(g.scenario ?? '')?.title ?? 'it'}” stronger in every run.` : g.total ? `${g.done} of ${g.total} near-term goals done` : 'No near-term goals yet'}</span>
				</a>
			{/each}
		</div>
	</section>
{/snippet}

{#snippet journal()}
	{#if run?.journal.length}
		<section class="surface" aria-label="Trail journal">
			<div class="surface-head"><span class="name">Trail journal</span><span class="meta">{run.journal.length}</span></div>
			<div class="surface-body">
				{#each [...run.journal].reverse() as e (e.season + e.id)}
					{@const pl = live ? planOf(e) : null}
					<div class="entry">
						<span class="ew">{when(e.season)} · {e.title}</span>
						<span>{e.choice}. {e.lesson}</span>
						{#if pl?.proven}
							<a class="mk proven" href="/sphere/plans/{pl.id}">✓ Proven in real life ›</a>
						{:else if pl}
							<a class="mk" href="/sphere/plans/{pl.id}">Plan made · {pl.done} of {pl.total} goals done ›</a>
						{:else}
							<button type="button" class="mk" onclick={() => openReal(e)}>Make it real ›</button>
						{/if}
					</div>
				{/each}
			</div>
		</section>
	{/if}
{/snippet}

<style>
	.hero h1 {
		margin: 2px 0 6px;
		font-family: var(--font-display);
		font-size: 32px;
		line-height: 1.1;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.hero.small h1 {
		font-size: 26px;
	}
	.eyebrow,
	.when {
		margin: 0;
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--on-field-2);
	}
	.lede {
		margin: 0;
		font-size: 15.5px;
		line-height: 1.5;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.trail {
		display: grid;
		grid-template-columns: repeat(20, 1fr);
		gap: 3px;
		margin-top: 8px;
	}
	.trail span {
		height: 8px;
		border-radius: 4px;
		background: rgba(255, 255, 255, 0.22);
	}
	.trail span.past {
		background: rgba(255, 255, 255, 0.7);
	}
	.trail span.now {
		background: var(--pop);
		box-shadow: var(--glow-pop);
	}
	.seg.two {
		grid-template-columns: 1fr 1fr;
	}
	.turns {
		margin: 0;
		padding: 6px 16px 10px 34px;
		font-size: 14px;
		line-height: 1.5;
		color: var(--ink-2);
	}
	.turns li {
		border: 0 !important;
		padding: 1px 0;
	}
	.ladder {
		display: grid !important;
		grid-template-columns: repeat(5, 1fr);
		gap: 4px;
		padding: 12px 16px 6px;
	}
	.ladder span {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		padding: 6px 2px;
		border-radius: 10px;
		background: #ece9f2;
		font-weight: 800;
		font-size: 15px;
		color: var(--ink-3);
	}
	.ladder em {
		font-style: normal;
		font-size: 11px;
		font-weight: 600;
	}
	.ladder span.on {
		background: #2e8b57;
		color: #ffffff;
	}
	.ladder span.next {
		outline: 2px solid var(--pop);
		color: var(--ink);
	}
	.rules ol {
		margin: 0;
		padding: 10px 16px 12px 36px;
		font-size: 14.5px;
		line-height: 1.5;
		color: var(--ink);
	}
	.rules li {
		border: 0 !important;
		padding: 2px 0;
	}
	.opt,
	.mv,
	.choice {
		display: flex;
		gap: 12px;
		align-items: flex-start;
		width: 100%;
		min-height: 56px;
		padding: 12px 16px;
		border: 0;
		background: transparent;
		font: inherit;
		color: var(--ink);
		text-align: left;
		cursor: pointer;
	}
	.opt:hover,
	.mv:hover:not(:disabled) {
		background: color-mix(in srgb, var(--tone-cool) 7%, #ffffff) !important;
	}
	.ot,
	.mv,
	.choice {
		flex-direction: column;
		gap: 2px;
	}
	.ot {
		display: flex;
	}
	.ot span,
	.mv span,
	.choice span {
		font-size: 14px;
		color: var(--ink-2);
	}
	.ot em {
		font-size: 13px;
		font-style: normal;
		color: var(--ink-3);
	}
	.radio {
		display: block;
		flex: none;
		width: 20px;
		height: 20px;
		margin-top: 2px;
		border-radius: 50%;
		border: 2px solid var(--tone-warm);
	}
	.opt[aria-pressed='true'] .radio {
		background: radial-gradient(circle, var(--tone-warm) 45%, transparent 50%);
	}
	.opt[aria-pressed='true'] {
		background: color-mix(in srgb, var(--tone-warm) 12%, #ffffff) !important;
	}
	.mv:disabled {
		cursor: default;
		opacity: 0.45;
	}
	.seg {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 6px;
	}
	.seg button {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-height: 60px;
		padding: 8px 10px;
		border-radius: 14px;
		border: 1.5px solid rgba(255, 255, 255, 0.35);
		background: rgba(255, 255, 255, 0.1);
		color: var(--on-field);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.seg button span {
		font-size: 12.5px;
		color: var(--on-field-2);
	}
	.seg button[aria-checked='true'] {
		background: #ffffff;
		color: var(--ink);
		border-color: var(--pop);
		box-shadow: var(--glow-pop);
	}
	.seg button[aria-checked='true'] span {
		color: var(--ink-2);
	}
	.ledger {
		display: grid !important;
		grid-template-columns: 1fr 1fr;
	}
	.ledger > div {
		display: flex;
		flex-direction: column;
		padding: 10px 16px;
	}
	.ledger > div:nth-child(odd) {
		border-right: 1px solid rgba(40, 30, 90, 0.11) !important;
	}
	.ledger > div:nth-child(2) {
		border-top: 0 !important;
	}
	.ledger span {
		font-size: 13px;
		color: var(--ink-3);
	}
	.ledger strong {
		font-size: 19px;
		font-variant-numeric: tabular-nums;
		color: var(--ink);
	}
	.ledger strong.neg {
		color: var(--tone-alert);
	}
	.org,
	.entry,
	.stage {
		display: flex;
		flex-direction: column;
		gap: 2px;
		padding: 10px 16px;
		color: var(--ink);
	}
	.org span,
	.entry span {
		font-size: 14px;
		color: var(--ink-2);
	}
	.org .held {
		font-size: 13px;
		color: var(--ink-3);
	}
	.ew {
		font-weight: 700;
		color: var(--ink) !important;
	}
	.stage {
		flex-direction: row;
		align-items: flex-start;
		gap: 10px;
	}
	.stage > span:last-child {
		display: flex;
		flex-direction: column;
	}
	.stage em {
		font-size: 13px;
		font-style: normal;
		color: var(--ink-3);
	}
	.tick {
		flex: none;
		width: 22px;
		height: 22px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		border: 2px solid #b9b2cc;
		font-size: 13px;
		font-weight: 800;
		color: #ffffff;
	}
	.stage.done .tick {
		background: #2e8b57;
		border-color: #2e8b57;
	}
	.counts {
		margin: 0;
		padding: 10px 16px;
		font-size: 13.5px;
		font-weight: 600;
		color: var(--ink-2);
	}
	.form-org {
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 10px 16px 14px;
		--label-ink: var(--ink-2);
	}
	.roles {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.roles button {
		min-height: 40px;
		padding: 0 14px;
		border-radius: 999px;
		border: 1.5px solid var(--tone-warm);
		background: #ffffff;
		font: inherit;
		font-weight: 600;
		color: var(--ink);
		cursor: pointer;
	}
	.roles button[aria-checked='true'] {
		background: var(--tone-warm);
		color: #ffffff;
	}
	.row2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	.said {
		margin: 0;
		padding: 10px 14px;
		border-radius: 12px;
		background: color-mix(in srgb, #2e8b57 18%, #ffffff);
		color: var(--ink);
		font-size: 14.5px;
	}
	/* The event's title on its own line, the kind and force under it. */
	.event .surface-head {
		flex-direction: column;
		align-items: flex-start;
		gap: 2px;
	}
	.event.k-natural {
		--s-ink: #4a7fb5;
	}
	.event.k-evil {
		--s-ink: var(--tone-alert);
	}
	.event.k-good {
		--s-ink: #2e8b57;
	}
	.event.k-inside {
		--s-ink: var(--tone-warm);
	}
	.setup,
	.friend,
	.lesson,
	.small {
		margin: 0;
		padding: 10px 16px;
		font-size: 15px;
		line-height: 1.5;
		color: var(--ink);
	}
	.friend {
		font-weight: 600;
		color: #2e7a4f;
	}
	.lesson {
		font-weight: 700;
		background: color-mix(in srgb, var(--pop) 18%, #ffffff) !important;
	}
	.small {
		font-size: 13px;
		color: var(--ink-3);
	}
	.rise {
		padding: 10px 16px 12px;
		color: var(--ink);
	}
	.rise-top {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		font-size: 14px;
	}
	.bar {
		height: 10px;
		margin: 6px 0;
		border-radius: 5px;
		background: #e7e3ef;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, #4a7fb5, #2e8b57);
	}
	.rise-parts {
		margin: 0;
		font-size: 12.5px;
		color: var(--ink-3);
	}
	.rise-grade {
		margin: 6px 0 0;
		font-weight: 700;
	}
	.g-neutralized {
		color: #2e7a4f;
	}
	.g-weathered {
		color: #8a5a12;
	}
	.g-hit {
		color: var(--tone-alert);
	}
	.label {
		margin: 6px 2px 0;
		font-size: 15px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	.choices {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.choice {
		border-radius: 16px;
		background: #ffffff;
		border: 2px solid transparent;
		box-shadow: 0 6px 16px -8px rgba(10, 6, 40, 0.6);
	}
	.choice[aria-checked='true'] {
		border-color: var(--pop);
		box-shadow: var(--glow-pop);
	}
	.choice em {
		font-size: 12.5px;
		font-style: normal;
		font-weight: 700;
		color: var(--tone-alert);
	}
	.tasks {
		margin: 0;
		padding: 4px 16px 8px 34px;
		font-size: 14.5px;
		color: var(--ink);
	}
	.tasks li {
		border: 0 !important;
		padding: 2px 0;
	}
	.mk {
		align-self: flex-start;
		min-height: 36px;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-size: 14px;
		font-weight: 700;
		color: var(--tone-cool);
		cursor: pointer;
	}
	.chips-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		padding: 4px 16px 10px;
	}
	.chips-label {
		font-size: 13px;
		font-weight: 700;
		color: var(--ink-3);
		width: 100%;
	}
	.chip {
		padding: 5px 10px;
		border-radius: 999px;
		border: 1.5px dashed #b9b2cc;
		font-size: 13.5px;
		color: var(--ink-3);
	}
	.chip.on {
		border: 1.5px solid #2e8b57;
		background: color-mix(in srgb, #2e8b57 14%, #ffffff);
		color: var(--ink);
		font-weight: 600;
	}
	.issue {
		display: flex;
		flex-direction: column;
		gap: 6px;
		padding: 10px 16px 12px;
	}
	.press {
		color: #ffd2c8;
	}
	.proven-line {
		margin: 0;
		padding: 10px 16px;
		font-size: 14.5px;
		font-weight: 700;
		color: #2e7a4f;
		background: color-mix(in srgb, #2e8b57 12%, #ffffff) !important;
	}
	.proven-count {
		color: #2e7a4f;
	}
	.mk.proven {
		color: #2e7a4f;
	}
	a.mk {
		display: inline-flex;
		align-items: center;
		text-decoration: none;
	}
	.real-row {
		text-decoration: none;
	}
	.real-row:hover {
		background: color-mix(in srgb, var(--tone-cool) 7%, #ffffff) !important;
	}
	.quiet {
		align-self: center;
		min-height: 44px;
		border: 0;
		background: none;
		font: inherit;
		font-weight: 600;
		color: var(--on-field-2);
		text-decoration: underline;
		cursor: pointer;
	}
</style>
