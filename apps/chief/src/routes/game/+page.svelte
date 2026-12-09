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
	 *
	 * Pictures (Robert's art, art.js): the title card at the start; the
	 * season set in the scene of the level you have reached, with the trail
	 * lit season by season and the ledger counting to its new numbers; your
	 * organizations as a tree; each force in its own scene and weather, met
	 * by the Rise meter; the other side's portrait at the table; and a badge
	 * for every Sphere level.
	 */
	import Screen from '$lib/shell/Screen.svelte';
	import { Alert, Banner, Btn, Field, Icon, Note, Select } from '$lib/kit';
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
	import { LEVEL_ART, ROAD, TITLE, YOU, counterpartArt, scenarioArt, seasonScene } from '$lib/game/art.js';
	import KingdomTree from '$lib/game/KingdomTree.svelte';
	import RiseMeter from '$lib/game/RiseMeter.svelte';
	import StatTiles from '$lib/game/StatTiles.svelte';
	import TrailLights from '$lib/game/TrailLights.svelte';
	import Weather from '$lib/game/Weather.svelte';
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
	// The pictures for where you are: the force's scene, the other side's
	// portrait, and the season's scene (the level reached, or the road).
	const scenePic = $derived(scenario ? scenarioArt(scenario) : null);
	const themPic = $derived(counterpartArt(scenario?.counterpart));
	const backPic = $derived(run?.campaign ? ROAD : seasonScene(lv?.reached ?? 0));
	const resultScenario = $derived.by(() => {
		const r = /** @type {import('$lib/game/engine.js').Entry|null} */ (result);
		return r ? scenarioById(r.id) : null;
	});
	const resultPic = $derived(resultScenario ? scenarioArt(resultScenario) : null);

	function face() {
		if (!run) return;
		said = '';
		picked = -1;
		const s = draw(run);
		if (!s) close([`A quiet season. Nothing arrived that fits where you are.`]);
		save();
	}
	/* What a choice changed, shown on the result as chips. */
	/** @typedef {{ text: string, good: boolean }} Change */
	/** @type {Change[]} */
	let changes = $state([]);
	/** The numbers a choice can move, read now. @param {string|null|undefined} who */
	function snap(who) {
		if (!run) return null;
		const m = ledger(run);
		return {
			cash: m.cash, runway: m.runway, worth: m.worth, owed: m.owed, inMonthly: m.inMonthly, outMonthly: m.outMonthly,
			proof: run.proof, coverage: run.coverage, standing: run.reputation, allies: run.allies,
			orgs: run.orgs.length, trust: who ? (run.trust[who] ?? 0) : 0
		};
	}
	/** Runs a choice and keeps what it changed. @param {() => void} act */
	function tracked(act) {
		const who = scenario?.counterpart;
		const a = snap(who);
		act();
		const b = result ? snap(who) : null;
		changes = a && b ? changed(a, b, who) : [];
	}
	/**
	 * @param {NonNullable<ReturnType<typeof snap>>} a @param {NonNullable<ReturnType<typeof snap>>} b
	 * @param {string|null|undefined} who
	 * @returns {Change[]}
	 */
	function changed(a, b, who) {
		/** @type {Change[]} */
		const out = [];
		const sign = (/** @type {number} */ d) => (d > 0 ? '+' : '−');
		/** @param {string} k @param {number} d @param {(n: number) => string} f @param {boolean} [less] lower is better */
		const add = (k, d, f, less = false) => {
			if (d) out.push({ text: `${k} ${sign(d)}${f(Math.abs(d))}`, good: less ? d < 0 : d > 0 });
		};
		const usd = (/** @type {number} */ n) => money(n);
		add('Cash', b.cash - a.cash, usd);
		add('Income', b.inMonthly - a.inMonthly, (n) => `${usd(n)}/mo`);
		add('Costs', b.outMonthly - a.outMonthly, (n) => `${usd(n)}/mo`, true);
		if (a.runway < 99 && b.runway < 99 && Math.abs(b.runway - a.runway) >= 0.1) add('Runway', Math.round((b.runway - a.runway) * 10) / 10, (n) => `${n.toFixed(1)} mo`);
		add('Assets', b.worth - a.worth, usd);
		add('Owed', b.owed - a.owed, usd, true);
		add('Proof', b.proof - a.proof, (n) => `${n}%`);
		add('Coverage', b.coverage - a.coverage, String);
		add('Standing', b.standing - a.standing, String);
		add('Allies', b.allies - a.allies, String);
		add('Organizations', b.orgs - a.orgs, String);
		if (who) add(`Trust with ${who}`, b.trust - a.trust, String);
		return out;
	}
	/** An icon for a choice, from what it does. @param {import('$lib/game/scenarios.js').Choice} c */
	function choiceIcon(c) {
		if (c.negotiate) return 'user';
		if (c.path === 'pressure') return 'action';
		const fx = c.effects ?? c.then ?? {};
		if (fx.owed) return 'owed';
		if (fx.cash || fx.inMonthly || fx.sellAsset) return 'cash';
		if (fx.org || fx.asset || fx.manager) return 'sphere';
		if (fx.proof || fx.coverage) return 'doc';
		if (fx.allies || fx.trust || fx.reputation) return 'user';
		return 'spark';
	}

	function decide() {
		if (!run || picked < 0) return;
		tracked(() => {
			if (run) result = choose(run, picked);
		});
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
		/** @type {ReturnType<typeof offer>} */
		let r = null;
		tracked(() => {
			if (!run) return;
			r = offer(run, picks, { press });
			if (r && !('declined' in r)) result = r.entry;
		});
		if (!r) return;
		const done = /** @type {NonNullable<ReturnType<typeof offer>>} */ (r);
		if ('declined' in done) declined = done.why;
		else declined = '';
		save();
	}
	function leave() {
		if (!run) return;
		tracked(() => {
			if (!run) return;
			const r = walkAway(run);
			if (r) result = r.entry;
		});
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
			<figure class="banner"><img src={TITLE.src} alt={TITLE.alt} width="1280" height="720" /></figure>
			<p class="eyebrow">The Game</p>
			<h1 class="sr">{GAME_NAME}</h1>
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
						{#if YOU[s.id]}<img class="face" src={YOU[s.id].src} alt="" width="56" height="56" loading="lazy" />{/if}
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
		<figure class="banner tall"><img src={backPic.src} alt={backPic.alt} width="1280" height="853" /></figure>
		{#if lv?.reached}
			<div class="earned" aria-label="Badges earned">
				{#each LEVEL_ART.slice(0, lv.reached) as a, i (i)}<img src={a.badge} alt="Level {i + 1}: {LEVELS[i].name}" width="64" height="64" />{/each}
			</div>
		{/if}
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
				<div class="table-top">
					{#if scenePic}<img class="table-bg" src={scenePic.src} alt="" width="1280" height="853" />{/if}
					<figure class="seat">
						<img class="them" src={themPic.src} alt={themPic.alt} width="180" height="225" />
						<figcaption>{scenario.counterpart}</figcaption>
					</figure>
					<p class="says">“{table.position}”</p>
					{#if YOU[run.start]}
						<figure class="seat mine">
							<img class="them" src={YOU[run.start].src} alt="" width="180" height="180" />
							<figcaption>You</figcaption>
						</figure>
					{/if}
				</div>
				<div class="chips-row">
					<span class="chips-label">Why they want it</span>
					{#each table.interests as i (i)}
						{#if run.table.revealed.includes(i)}
							<span class="chip on reveal">{INTERESTS[i]}</span>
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
		<section class="scene k-{scenario.kind}" class:dim={scenePic?.dim} aria-label={scenario.title}>
			{#if scenePic}
				<img src={scenePic.src} alt={scenePic.alt} width="1280" height="853" />
				<Weather kind={scenePic.weather} />
			{/if}
			<div class="scene-words">
				<span class="kind-tag">{KIND[scenario.kind]} · {scenario.force}{scenario.severity ? ` · severity ${scenario.severity} of 5` : ''}</span>
				<h2>{scenario.title}</h2>
				{#if scenario.counterpart && scenario.kind === 'good'}
					<img class="them-chip" src={themPic.src} alt="" width="48" height="60" />
				{/if}
			</div>
		</section>
		<section class="surface event k-{scenario.kind}" aria-label="What is happening">
			<div class="surface-body">
				<p class="setup">{scenario.setup}</p>
				{#if scenario.kind === 'good'}
					<p class="friend">Not an enemy. Their rise does not cost yours.</p>
				{/if}
				{#if provenHere}
					<p class="proven-line">✓ Proven: you have done this one for real.{scenario.severity ? ` +${PROVEN_BONUS} strength.` : scenario.table ? ' One more move to prepare at the table.' : ''}</p>
				{/if}
			</div>
		</section>
		{#if scenario.severity && rise}
			<RiseMeter {rise} need={grade.need} severity={scenario.severity} grade={grade.grade} />
		{/if}
		<p class="label">Choose a way through</p>
		<div class="choices" role="radiogroup" aria-label="Choices">
			{#each scenario.choices as c, i (c.label)}
				<button type="button" role="radio" aria-checked={picked === i} class="choice" class:pressure={c.path === 'pressure'} onclick={() => (picked = i)}>
					<span class="c-top">
						<span class="c-ic" aria-hidden="true"><Icon name={choiceIcon(c)} size={18} /></span>
						<strong><span class="c-n">{i + 1}.</span> {c.label}</strong>
					</span>
					<span class="c-cost">{c.cost}</span>
					{#if c.path === 'pressure'}<em class="c-tag warn">Pressure: wins once, costs trust</em>{/if}
				</button>
			{/each}
		</div>
		<Btn t="warm" label={picked < 0 ? 'Pick one above' : 'Choose this'} disabled={picked < 0} onclick={decide} />
	{:else if result}
		<!-- ── RESULT ── -->
		<p class="when">{when(run.season)}</p>
		{#if resultPic}
			<figure class="scene after" class:dim={resultPic.dim}>
				<img src={resultPic.src} alt={resultPic.alt} width="1280" height="853" />
				{#if result.grade !== 'none'}
					<p class="stamp on-scene s-{result.grade}" aria-hidden="true">{GRADE[/** @type {keyof typeof GRADE} */ (result.grade)]}</p>
				{/if}
			</figure>
		{/if}
		<section class="surface" aria-label="What happened">
			<div class="surface-head">
				<span class="name">{result.title}</span>
				{#if result.grade !== 'none'}<span class="meta">{GRADE[/** @type {keyof typeof GRADE} */ (result.grade)]}</span>{/if}
			</div>
			<div class="surface-body">
				{#if result.grade !== 'none' && !resultPic}
					<p class="stamp s-{result.grade}" aria-hidden="true">{GRADE[/** @type {keyof typeof GRADE} */ (result.grade)]}</p>
				{/if}
				{#if changes.length}
					<ul class="deltas" aria-label="What changed">
						{#each changes as ch (ch.text)}<li class:good={ch.good} class:bad={!ch.good}>{ch.text}</li>{/each}
					</ul>
				{/if}
				<p class="setup"><strong>You chose:</strong> {result.choice}</p>
				{#each result.notes as n (n)}<p class="setup">{n}</p>{/each}
			</div>
		</section>
		<section class="keep" aria-label="Keep this in mind">
			<span>Keep this in mind</span>
			<p>{result.lesson}</p>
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
		<header class="season-hero">
			<img class="bg" src={backPic.src} alt="" width="1280" height="853" />
			<div class="season-in">
				<div class="season-top">
					{#if YOU[run.start]}<img class="you" src={YOU[run.start].src} alt="" width="56" height="56" />{/if}
					<div>
						<p class="eyebrow">{GAME_NAME} · {run.campaign ? CAMPAIGNS[run.campaign]?.name : run.start === 'mirror' ? 'From your own records' : STARTS.find((s) => s.id === run?.start)?.name}</p>
						<h1>{when(run.season)}</h1>
						{#if turn}<p class="lede">This turn: {turn.aim}.</p>{/if}
					</div>
				</div>
				<TrailLights total={total} at={run.season} label="{run.campaign ? 'Turn' : 'Season'} {run.season} of {total}" />
				{#if l}<StatTiles cash={l.cash} runway={l.runway} worth={l.worth} owed={l.owed} />{/if}
			</div>
		</header>

		{#if l}
			<p class="month">
				A month: <strong>{money(l.inMonthly)}</strong> in · <strong>{money(l.outMonthly)}</strong> out · net worth <strong>{money(l.net)}</strong>
			</p>
		{/if}

		{#if stalled.length}
			<Alert title="If your organizations are not becoming and overcoming, neither are you" meta="{stalled.map((o) => o.name).join(', ')} {stalled.length === 1 ? 'has' : 'have'} stalled. A move that adds a customer, a Manager or an aim gets it going." />
		{/if}

		{@render standing()}

		<section class="surface" aria-label="Your organizations">
			<div class="surface-head"><span class="name">Your Kingdom</span><span class="meta">{run.orgs.length - 1} organization{run.orgs.length === 2 ? '' : 's'}</span></div>
			<div class="surface-body">
				<div class="tree-band">
					<KingdomTree orgs={run.orgs} assets={run.assets} stalled={stalled.map((o) => o.id)} {money} />
				</div>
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
						<span class:on={x.n <= lv.reached} class:next={x.n === lv.reached + 1}>
							<img src={LEVEL_ART[x.n - 1].badge} alt="" width="52" height="52" loading="lazy" />
							<em>{x.name}</em>
						</span>
					{/each}
				</div>
				{#if lv.next}
					<figure class="next-scene">
						<img src={LEVEL_ART[lv.next.n - 1].scene} alt={LEVEL_ART[lv.next.n - 1].alt} width="1280" height="853" loading="lazy" />
						<figcaption>Next: {lv.next.name}</figcaption>
					</figure>
				{/if}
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
		background: #e3f4e9;
		color: #1f6b43;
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
	.small {
		font-size: 13px;
		color: var(--ink-3);
	}
	.label {
		margin: 6px 2px 0;
		font-size: 15px;
		font-weight: 700;
		color: var(--on-field);
		text-shadow: var(--on-field-shade);
	}
	/* The choices as cards: what it does at a glance, what it costs, numbered. */
	.choices {
		display: grid;
		grid-template-columns: 1fr;
		gap: 10px;
	}
	@media (min-width: 40rem) {
		.choices {
			grid-template-columns: 1fr 1fr;
		}
	}
	.choice {
		gap: 6px;
		padding: 14px 16px 16px;
		border-radius: 18px;
		background: linear-gradient(160deg, rgba(58, 40, 120, 0.82), rgba(30, 20, 66, 0.9));
		border: 2px solid rgba(255, 255, 255, 0.16);
		box-shadow: 0 10px 24px -14px rgba(6, 3, 30, 0.9);
		color: #ffffff;
		backdrop-filter: blur(10px);
		transition:
			border-color 0.15s,
			transform 0.15s,
			box-shadow 0.15s;
	}
	.choice:hover {
		border-color: rgba(255, 255, 255, 0.34);
	}
	.choice:active {
		transform: scale(0.99);
	}
	.choice[aria-checked='true'] {
		border-color: #f2b632;
		background: linear-gradient(160deg, rgba(96, 62, 40, 0.88), rgba(46, 28, 70, 0.92));
		box-shadow:
			0 0 0 3px rgba(242, 182, 50, 0.25),
			0 14px 28px -14px rgba(242, 182, 50, 0.55);
	}
	.choice .c-top {
		display: flex;
		align-items: flex-start;
		gap: 12px;
		width: 100%;
	}
	.choice .c-ic {
		display: grid;
		place-items: center;
		width: 34px;
		height: 34px;
		border-radius: 11px;
		background: rgba(255, 255, 255, 0.1);
		color: #ffe39a;
	}
	.choice[aria-checked='true'] .c-ic {
		background: #f2b632;
		color: #2a1a00;
	}
	.choice .c-cost {
		padding-left: 46px;
		font-size: 14px;
		color: rgba(255, 255, 255, 0.78);
	}
	.choice strong {
		align-self: center;
		color: #ffffff;
		font-size: 16px;
		line-height: 1.3;
	}
	.choice .c-ic {
		flex: none;
	}
	.choice .c-n {
		color: #ffd36b;
	}
	.choice .c-tag {
		padding-left: 46px;
		font-size: 12.5px;
		font-style: normal;
		font-weight: 700;
		color: #9fd8ff;
	}
	.choice .c-tag.warn {
		color: #ff9a85;
	}
	.choice.pressure {
		border-style: dashed;
	}
	/* What the choice changed. */
	.deltas {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 0;
		padding: 12px 16px 4px;
		list-style: none;
	}
	.deltas li {
		padding: 4px 10px;
		border-radius: 99px;
		font-size: 13px;
		font-weight: 700;
		animation: chip-in 0.35s both;
	}
	.deltas li:nth-child(2) {
		animation-delay: 0.06s;
	}
	.deltas li:nth-child(3) {
		animation-delay: 0.12s;
	}
	.deltas li:nth-child(n + 4) {
		animation-delay: 0.18s;
	}
	.deltas .good {
		background: #e3f4e9;
		color: #1f6b43;
	}
	.deltas .bad {
		background: #fbe6e1;
		color: #9a3420;
	}
	@keyframes chip-in {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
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
	/* ── Pictures (art.js) ── */
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
	.banner {
		margin: 0 0 10px;
		border-radius: 18px;
		overflow: hidden;
		box-shadow: 0 22px 44px -24px rgba(8, 4, 36, 0.95);
	}
	.banner img {
		display: block;
		width: 100%;
		height: auto;
		aspect-ratio: 16 / 9;
		object-fit: cover;
	}
	.banner.tall img {
		aspect-ratio: 21 / 9;
	}
	@media (max-width: 40rem) {
		.banner.tall img {
			aspect-ratio: 3 / 2;
		}
	}
	.earned {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
		margin: -40px 0 4px;
		position: relative;
	}
	.earned img {
		width: 64px;
		height: 64px;
		filter: drop-shadow(0 6px 10px rgba(0, 0, 0, 0.5));
	}
	.face {
		flex: none;
		width: 56px;
		height: 56px;
		border-radius: 14px;
		object-fit: cover;
		object-position: top;
		box-shadow: 0 4px 10px -4px rgba(10, 6, 40, 0.6);
	}

	/* A season: its scene behind the trail and the ledger. */
	.season-hero {
		position: relative;
		overflow: hidden;
		border-radius: 20px;
		box-shadow: 0 24px 48px -26px rgba(8, 4, 36, 0.95);
	}
	.season-hero .bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.season-hero::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgba(16, 9, 44, 0.78) 0%, rgba(16, 9, 44, 0.25) 45%, rgba(16, 9, 44, 0.82) 100%);
	}
	.season-in {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		gap: 10px;
		padding: 16px;
	}
	.season-top {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.season-top h1 {
		margin: 2px 0 4px;
		font-family: var(--font-display);
		font-size: 28px;
		line-height: 1.1;
		color: #ffffff;
		text-shadow: 0 2px 10px rgba(0, 0, 0, 0.6);
	}
	.season-top .eyebrow {
		color: #ffe2b8;
	}
	.season-top .lede {
		font-size: 14.5px;
	}
	.you {
		flex: none;
		width: 56px;
		height: 56px;
		border-radius: 50%;
		object-fit: cover;
		object-position: top;
		border: 2.5px solid #ffe39a;
		box-shadow: 0 0 0 4px rgba(242, 182, 50, 0.25);
	}
	.month {
		margin: -2px 4px 0;
		font-size: 13.5px;
		color: var(--on-field-2);
	}
	.month strong {
		color: var(--on-field);
	}
	.surface-body .tree-band {
		padding: 10px 8px 4px;
		background: radial-gradient(ellipse at 50% 100%, #3b2a86 0%, #1d1446 75%) !important;
		border-radius: 0;
	}

	/* A force: its scene, its weather. */
	.scene {
		position: relative;
		overflow: hidden;
		min-height: 220px;
		border-radius: 20px;
		box-shadow: 0 24px 48px -26px rgba(8, 4, 36, 0.95);
		color: #ffffff;
	}
	.scene > img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.scene::after {
		content: '';
		position: absolute;
		inset: 0;
		background: linear-gradient(180deg, rgba(10, 6, 30, 0.05) 30%, rgba(10, 6, 30, 0.85) 100%);
	}
	.scene.dim > img {
		filter: saturate(0.55) brightness(0.8);
	}
	.scene-words {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 4px;
		min-height: 220px;
		padding: 16px 18px;
	}
	.scene-words h2 {
		margin: 0;
		max-width: 80%;
		font-family: var(--font-display);
		font-size: clamp(24px, 4vw, 34px);
		line-height: 1.1;
		text-shadow: 0 2px 12px rgba(0, 0, 0, 0.7);
	}
	.kind-tag {
		align-self: flex-start;
		padding: 3px 10px;
		border-radius: 999px;
		background: rgba(20, 12, 50, 0.7);
		font-size: 12.5px;
		font-weight: 800;
		letter-spacing: 0.04em;
		color: #ffe2b8;
	}
	.k-evil .kind-tag {
		color: #ffb3a3;
	}
	.k-good .kind-tag {
		color: #b8f0c8;
	}
	.them-chip {
		position: absolute;
		right: 16px;
		bottom: 16px;
		width: 56px;
		height: 70px;
		border-radius: 12px;
		object-fit: cover;
		object-position: top;
		border: 2px solid rgba(255, 255, 255, 0.85);
	}

	/* The table: who sits across from you. */
	.surface-body .table-top {
		position: relative;
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: end;
		gap: 12px;
		padding: 16px;
		overflow: hidden;
		background: #1d1446 !important;
		color: #ffffff;
	}
	.table-bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		filter: blur(2px) brightness(0.45) saturate(0.8);
		transform: scale(1.05);
	}
	.seat {
		position: relative;
		margin: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
	}
	.seat figcaption {
		font-size: 12.5px;
		font-weight: 800;
		color: #ffe2b8;
	}
	.them {
		width: 108px;
		height: 135px;
		border-radius: 14px;
		object-fit: cover;
		object-position: top;
		border: 2px solid rgba(255, 255, 255, 0.85);
		box-shadow: 0 12px 24px -10px rgba(0, 0, 0, 0.8);
	}
	.mine .them {
		width: 84px;
		height: 84px;
		border-radius: 50%;
		border-color: #ffe39a;
	}
	.says {
		position: relative;
		align-self: center;
		margin: 0;
		padding: 10px 14px;
		border-radius: 14px 14px 14px 4px;
		background: rgba(255, 255, 255, 0.94);
		font-size: 14.5px;
		font-weight: 700;
		line-height: 1.4;
		color: var(--ink);
	}
	.chip.reveal {
		animation: reveal 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both;
	}
	@keyframes reveal {
		from {
			opacity: 0;
			transform: scale(0.6);
		}
	}

	/* What happened: the grade, and the lesson to keep. */
	.stamp {
		align-self: flex-start;
		margin: 12px 16px 0;
		padding: 6px 14px;
		border: 2.5px solid currentColor;
		border-radius: 10px;
		font-family: var(--font-display);
		font-size: 18px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		transform: rotate(-3deg);
		animation: stamp 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) both;
	}
	/* After the choice: the same scene, shorter, with the grade pressed onto it. */
	.scene.after {
		margin: 0;
		min-height: 150px;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.stamp.on-scene {
		position: relative;
		z-index: 2;
		align-self: center;
		margin: 0;
		padding: 8px 20px;
		font-size: 26px;
		background: rgba(255, 250, 238, 0.92);
		border-width: 3.5px;
		box-shadow: 0 10px 24px -8px rgba(0, 0, 0, 0.6);
	}
	.s-neutralized {
		color: #2e7a4f;
	}
	.s-weathered {
		color: #a9650f;
	}
	.s-hit {
		color: var(--tone-alert);
	}
	@keyframes stamp {
		from {
			opacity: 0;
			transform: rotate(-3deg) scale(1.6);
		}
	}
	.keep {
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 14px 16px;
		border-radius: 16px;
		background: linear-gradient(135deg, #4a1838, #2a1450);
		border: 1px solid rgba(255, 255, 255, 0.14);
		color: #ffffff;
	}
	.keep span {
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--pop);
	}
	.keep p {
		margin: 0;
		font-family: var(--font-display);
		font-size: 17px;
		line-height: 1.4;
	}

	/* Sphere levels: badges and the next scene. */
	.ladder img {
		width: 52px;
		height: 52px;
		filter: grayscale(1) opacity(0.45);
	}
	.ladder span.on img {
		filter: none;
	}
	.ladder span.next img {
		filter: grayscale(0.3) opacity(0.85);
	}
	.next-scene {
		position: relative;
		margin: 4px 16px 10px;
		border-radius: 14px;
		overflow: hidden;
	}
	.next-scene img {
		display: block;
		width: 100%;
		height: 120px;
		object-fit: cover;
		filter: saturate(0.7) brightness(0.75);
	}
	.next-scene figcaption {
		position: absolute;
		left: 12px;
		bottom: 8px;
		font-size: 14px;
		font-weight: 800;
		color: #ffffff;
		text-shadow: 0 1px 6px rgba(0, 0, 0, 0.8);
	}
	@media (prefers-reduced-motion: reduce) {
		.chip.reveal,
		.stamp,
		.deltas li {
			animation: none;
		}
	}
</style>
