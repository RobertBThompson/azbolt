/**
 * Kingdom Trail — the rules, with no screen in them, so they can be tested
 * on their own. A run is plain data (saved on this device); nothing here
 * reads or writes your real records. Only "Make it real", done by you on
 * the game screen, carries anything into Chief, and then only as a plan.
 *
 * Robert's rules, and where each lives:
 *   1. Organizations becoming and overcoming → `orgs[].last` and stalled
 *      checks in settle(); a stalled organization pulls you down.
 *   2. Good organizations need not fall → `counts.lifted` and allies; no
 *      choice gains by another's loss.
 *   3. Negotiation by persuasion → good-organization scenarios; pressure is
 *      offered, its cost shown, and it always costs trust or standing.
 *   4. Natural and harmful forces, neutralized by strength to rise above →
 *      riseOf(): reserve + coverage + proof + allies + standing.
 *   5. Money and assets are both mediums → most scenarios have both answers.
 *   6. Real life → real amounts, no fantasy.
 *   7. Make it real → planFrom() turns a played scenario into a plan.
 *
 * One turn is a season (three months); a run is 20 seasons (five years).
 */
import { SCENARIOS, scenarioById } from './scenarios.js';
import { gameMarker } from './proven.js';
import { CAMPAIGNS, CAMPAIGN_RESERVE } from './campaigns.js';

export const GAME_NAME = 'Kingdom Trail';
export const SEASONS = 20;

const usd = (/** @type {number} */ n) => `$${Math.round(n).toLocaleString('en-US')}`;

/* ── Chance, kept in the run so every run can be replayed ────────────── */

/** mulberry32: one step. @param {number} a @returns {[number, number]} [value 0–1, next state] */
function step(a) {
	a = (a + 0x6d2b79f5) | 0;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return [((t ^ (t >>> 14)) >>> 0) / 4294967296, a];
}
/** A random number 0–1 from the run, advancing it. @param {Run} run */
export function rand(run) {
	const [v, next] = step(run.rng);
	run.rng = next;
	return v;
}

/* ── Starts (Donald's presets; game examples, not anyone's business) ── */

/**
 * @typedef {{ id: string, name: string, kind: string, worth: number, start: number, org: string, leased?: boolean }} Asset
 * @typedef {{ id: string, name: string, balance: number, payment: number, lease?: boolean }} Debt
 * @typedef {{ id: string, name: string, role: string, manager: boolean, last: number, parent?: string }} Org
 * @typedef {{ season: number, id: string, title: string, choice: string, path: string, grade: string, notes: string[], lesson: string, plan?: string }} Entry
 * @typedef {{
 *   v: 1, start: string, difficulty: 'calm'|'real'|'hard', seed: number, rng: number,
 *   season: number, pace: 'conserve'|'steady'|'push', pushStreak: number, movesLeft: number,
 *   cash: number, inMonthly: number, outMonthly: number, sources: number,
 *   assets: Asset[], debts: Debt[], orgs: Org[],
 *   proof: number, coverage: number, reputation: number, allies: number,
 *   trust: Record<string, number>, counts: { formed: number, aligned: number, overcome: number, kept: number, lifted: number },
 *   slow: { pct: number, seasons: number }[], queue: { id: string, at: number }[], flags: Record<string, boolean>,
 *   seen: Record<string, number>, journal: Entry[], event: string|null, goal: string, purpose: string,
 *   table?: import('./negotiation.js').Table|null,
 *   proven?: string[], level?: number, campaign?: string,
 *   startNet: number, ended: boolean
 * }} Run
 */

export const STARTS = [
	{
		id: 'paycheck',
		name: 'A paycheck and a skill',
		meta: '$3,000, a trade skill, a work truck with a loan',
		goal: 'Form a second organization and get a first revenue asset.',
		build: () => ({
			cash: 3000,
			inMonthly: 3800,
			outMonthly: 2990,
			assets: [
				{ id: 'skill', name: 'Trade skill', kind: 'skill', worth: 0, start: 0, org: 'me' },
				{ id: 'truck', name: 'Work truck', kind: 'vehicle', worth: 14000, start: 14000, org: 'me' }
			],
			debts: [{ id: 'truck-loan', name: 'Truck loan', balance: 9000, payment: 310 }],
			orgs: [{ id: 'me', name: 'Me', role: 'Me', manager: false, last: 0 }],
			coverage: 10
		})
	},
	{
		id: 'side',
		name: 'A side business',
		meta: '$1,500, some equipment, a small customer list',
		goal: 'The side business covers its own costs and grows three seasons running.',
		build: () => ({
			cash: 1500,
			inMonthly: 3800,
			outMonthly: 3500,
			assets: [
				{ id: 'equip', name: 'Equipment', kind: 'equipment', worth: 4000, start: 4000, org: 'side' },
				{ id: 'list', name: 'Customer list', kind: 'goodwill', worth: 1000, start: 1000, org: 'side' }
			],
			debts: [],
			orgs: [
				{ id: 'me', name: 'Me', role: 'Me', manager: false, last: 0 },
				{ id: 'side', name: 'Side business', role: 'Operating', manager: false, last: 0 }
			],
			coverage: 5
		})
	},
	{
		id: 'land',
		name: 'Land, little cash',
		meta: '$800 and a $60,000 parcel, owned with family',
		goal: 'Make the land produce (lease, build or partner) without losing it.',
		build: () => ({
			cash: 800,
			inMonthly: 2900,
			outMonthly: 2800,
			assets: [{ id: 'land', name: 'Parcel of land', kind: 'land', worth: 60000, start: 60000, org: 'family' }],
			debts: [],
			orgs: [
				{ id: 'me', name: 'Me', role: 'Me', manager: false, last: 0 },
				{ id: 'family', name: 'Family organization', role: 'Family', manager: false, last: 0 }
			],
			coverage: 5
		})
	},
	{
		id: 'shop',
		name: 'A small shop with debt',
		meta: '$6,000, equipment and stock, a loan and a lease',
		goal: 'Three months of runway and one named Manager besides you.',
		build: () => ({
			cash: 6000,
			inMonthly: 11000,
			outMonthly: 8150,
			assets: [
				{ id: 'equip', name: 'Shop equipment', kind: 'equipment', worth: 25000, start: 25000, org: 'llc' },
				{ id: 'stock', name: 'Inventory', kind: 'inventory', worth: 8000, start: 8000, org: 'llc' }
			],
			debts: [
				{ id: 'equip-loan', name: 'Equipment loan', balance: 20000, payment: 450 },
				{ id: 'lease', name: 'Shop lease', balance: 0, payment: 1800, lease: true }
			],
			orgs: [
				{ id: 'me', name: 'Me', role: 'Me', manager: false, last: 0 },
				{ id: 'llc', name: 'The shop (LLC)', role: 'Operating', manager: false, last: 0 }
			],
			coverage: 10
		})
	}
];

export const DIFFICULTY = {
	calm: { label: 'Calm', meta: 'Forces strike less, and softer', loss: 0.6, force: 0.45 },
	real: { label: 'Real', meta: 'Typical odds', loss: 1, force: 0.6 },
	hard: { label: 'Hard', meta: 'More often, and harder', loss: 1.3, force: 0.75 }
};

/**
 * A new run.
 * @param {string} startId @param {'calm'|'real'|'hard'} difficulty @param {number} seed @param {string} [purpose]
 * @param {{ cash: number, inMonthly: number, outMonthly: number, assets: Asset[], debts: Debt[], orgs: Org[], coverage: number }|null} [mirror]
 * @returns {Run}
 */
export function newRun(startId, difficulty = 'real', seed = Date.now(), purpose = '', mirror = null) {
	// The mirror start is a copy of your own records (mirror.js), passed in.
	const start = mirror
		? { id: 'mirror', goal: 'Play forward from where you are.', build: () => mirror }
		: (STARTS.find((s) => s.id === startId) ?? STARTS[0]);
	const b = start.build();
	/** @type {Run} */
	const run = {
		v: 1,
		start: start.id,
		difficulty,
		seed,
		rng: seed | 0,
		season: 1,
		pace: 'steady',
		pushStreak: 0,
		movesLeft: 2,
		cash: b.cash,
		inMonthly: b.inMonthly,
		outMonthly: b.outMonthly,
		sources: 1,
		assets: b.assets,
		debts: b.debts,
		orgs: b.orgs,
		proof: 10,
		coverage: b.coverage,
		reputation: 2,
		allies: 0,
		trust: {},
		counts: { formed: 0, aligned: 0, overcome: 0, kept: 0, lifted: 0 },
		slow: [],
		queue: [],
		flags: {},
		seen: {},
		journal: [],
		event: null,
		goal: start.goal,
		purpose: purpose.trim(),
		proven: [],
		startNet: 0,
		ended: false
	};
	run.startNet = ledger(run).net;
	return run;
}

/**
 * A new campaign run: a fixed story (campaigns.js), turn by turn.
 * @param {string} id @param {'calm'|'real'|'hard'} difficulty @param {number} seed @param {string} [purpose]
 * @returns {Run}
 */
export function newCampaign(id, difficulty = 'real', seed = Date.now(), purpose = '') {
	const c = CAMPAIGNS[id] ?? CAMPAIGNS.dependable;
	const run = newRun('mirror', difficulty, seed, purpose, c.build());
	run.start = c.id;
	run.campaign = c.id;
	run.goal = c.goal;
	return run;
}

/** The campaign's turns, or null on the trail. @param {Run} run */
export const turnsOf = (run) => (run.campaign ? (CAMPAIGNS[run.campaign]?.turns ?? null) : null);
/** How many turns the run has. @param {Run} run */
export const lengthOf = (run) => turnsOf(run)?.length ?? SEASONS;
/** One turn's name: "Week 2", or "Year 1, season 3" on the trail. @param {Run} run @param {number} [n] */
export function turnLabel(run, n = run.season) {
	const t = turnsOf(run);
	if (t) return t[Math.max(0, Math.min(t.length, n) - 1)]?.label ?? '';
	return `Year ${Math.ceil(n / 4)}, season ${((n - 1) % 4) + 1}`;
}
/** Months a turn closes on the books. @param {Run} run */
const monthsOf = (run) => turnsOf(run)?.[run.season - 1]?.months ?? 3;

/**
 * How a campaign stands on Seattle's measures. Each needs a minimum;
 * cash alone cannot make up for a broken commitment. A modest dependable
 * service and a larger cooperative partnership both succeed.
 * @param {Run} run
 */
export function campaignResult(run) {
	const l = ledger(run);
	const pressured = run.journal.some((e) => e.path === 'pressure');
	const dims = [
		{ key: 'reliable', label: 'Reliable service', done: !pressured && run.counts.kept >= 3, need: 'Keep three promises or more, and use no pressure' },
		{ key: 'reserve', label: 'A reserve kept', done: l.cash >= CAMPAIGN_RESERVE, need: `Keep at least ${usd(CAMPAIGN_RESERVE)} in hand` },
		{ key: 'growth', label: 'The organization grew', done: run.sources >= 2 || l.inMonthly >= 1200, need: 'A second source of revenue, or $1,200 a month coming in' },
		{ key: 'trust', label: 'Commitments honored', done: Object.values(run.trust).every((t) => t >= 0) && run.reputation >= 2, need: 'No relationship or standing left worse than you found it' }
	];
	const met = dims.every((d) => d.done);
	const outcome = !met ? 'not-yet' : run.flags.partnered ? 'cooperative' : 'dependable';
	return { dims, met, outcome };
}

/* ── Reading the run ─────────────────────────────────────────────────── */

const payments = (/** @type {Run} */ run) => run.debts.reduce((n, d) => n + d.payment, 0);
/** Cash In this month after any slowdowns. @param {Run} run */
export const cashIn = (run) => Math.round(run.inMonthly * (1 - Math.min(0.6, run.slow.reduce((n, s) => n + s.pct, 0) / 100)));

/** The ledger: Cash, Runway, Worth, Owed, Net worth. @param {Run} run */
export function ledger(run) {
	const worth = run.assets.reduce((n, a) => n + a.worth, 0);
	const owed = run.debts.reduce((n, d) => n + d.balance, 0);
	const monthlyOut = run.outMonthly + payments(run);
	return {
		cash: run.cash,
		runway: monthlyOut > 0 ? Math.max(0, run.cash / monthlyOut) : 99,
		worth,
		owed,
		net: run.cash + worth - owed,
		inMonthly: cashIn(run),
		outMonthly: monthlyOut
	};
}

/** Strength a lesson proven in your own records adds, in every run. */
export const PROVEN_BONUS = 10;

/** Whether a scenario's lesson is proven in your real records. @param {Run} run @param {string|null|undefined} id */
export const isProven = (run, id) => Boolean(id && run.proven?.includes(id));

/**
 * Strength to rise above a force (Donald): reserve, coverage, proof,
 * allies and standing, each capped so no one part carries it alone. Plus
 * a fixed amount when you have already done this scenario's plan for real
 * (proven.js): the two-way bridge between the game and your records.
 * @param {Run} run @param {string|null} [id] the scenario faced
 */
export function riseOf(run, id = null) {
	const parts = {
		reserve: Math.min(30, Math.round(ledger(run).runway * 5)),
		coverage: Math.min(25, run.coverage),
		proof: Math.round(Math.min(100, run.proof) / 4),
		allies: Math.min(15, run.allies * 5),
		standing: Math.max(0, Math.min(10, run.reputation)),
		proven: isProven(run, id) ? PROVEN_BONUS : 0
	};
	return { ...parts, total: parts.reserve + parts.coverage + parts.proof + parts.allies + parts.standing + parts.proven };
}

/**
 * Neutralized, weathered, or hit (with recovery to follow).
 * @param {Run} run @param {number} severity @param {string|null} [id] the scenario faced
 */
export function gradeOf(run, severity, id = null) {
	if (!severity) return { grade: 'none', need: 0, have: riseOf(run, id).total };
	const need = severity * 20;
	const have = riseOf(run, id).total;
	return { grade: have >= need ? 'neutralized' : have >= need - 20 ? 'weathered' : 'hit', need, have };
}

/** Organizations other than you. @param {Run} run */
const ownOrgs = (run) => run.orgs.filter((o) => o.id !== 'me');
/** Stalled: an organization that neither became nor overcame for two seasons. @param {Run} run */
export const stalledOrgs = (run) => (run.campaign ? [] : ownOrgs(run).filter((o) => run.season - o.last >= 3));

/**
 * Robert's order for establishing a sphere: organizations formed, then
 * aligned; assets formed, then aligned. Each with what it still needs.
 * @param {Run} run
 */
export function stagesOf(run) {
	const orgs = ownOrgs(run);
	const valued = run.assets.filter((a) => a.worth > 0);
	const l = ledger(run);
	const st = [
		{
			key: 'orgs-formed',
			label: 'Organizations formed',
			done: orgs.length >= 2,
			need: orgs.length >= 2 ? '' : `Two organizations besides you (${orgs.length} so far)`
		},
		{
			key: 'orgs-aligned',
			label: 'Organizations aligned',
			done: orgs.length >= 2 && orgs.every((o) => o.manager) && stalledOrgs(run).length === 0,
			need: 'Each has a Manager named, and none has stalled'
		},
		{
			key: 'assets-formed',
			label: 'Assets formed',
			done: run.sources >= 2 && valued.some((a) => a.org !== 'me'),
			need: 'Two sources of revenue, and a productive asset held by an organization'
		},
		{
			key: 'assets-aligned',
			label: 'Assets aligned',
			done: valued.length > 0 && valued.every((a) => a.org !== 'me') && run.proof >= 70 && run.coverage >= 15,
			need: 'Every asset held by an organization, proof 70+, coverage in place'
		}
	];
	const established = st.every((s) => s.done) && l.runway >= 3 && run.counts.lifted >= 1;
	return { stages: st, established };
}

/* ── Sphere levels (Donald): gates, never net worth alone ────────────── */

export const LEVELS = [
	{ name: 'Homestead', words: 'Solvent, with a reserve, and everything held by an organization.' },
	{ name: 'Trade', words: 'Organizations with roles, a productive asset, and someone besides you to manage.' },
	{ name: 'Enterprise', words: 'Several organizations, several sources, and a deal where both sides won.' },
	{ name: 'Domain', words: 'An organization that owns an organization, proof behind it all, and a hard force come through.' },
	{ name: 'Kingdom', words: 'Aligned and becoming, with allies risen beside you and a successor named.' }
];

/**
 * The five Sphere levels and their gates. A level is reached when its own
 * gates hold and the one below has been reached; once reached it stays
 * (a hard season does not take it back). Net worth is one gate among many.
 * @param {Run} run
 */
export function levelsOf(run) {
	const orgs = ownOrgs(run);
	const l = ledger(run);
	const valued = run.assets.filter((a) => a.worth > 0);
	const productive = valued.some((a) => a.org !== 'me' && ['equipment', 'vehicle', 'land', 'inventory', 'contract'].includes(a.kind));
	// Donald's "five times the start", capped so a large start is not hopeless.
	const target = run.startNet > 0 ? Math.min(run.startNet * 5, run.startNet + 100000) : run.startNet + 100000;
	const holders = orgs.filter((o) => run.assets.some((a) => a.org === o.id && a.worth > 0));
	const stalled = stalledOrgs(run);
	/** @type {[string, unknown][][]} */
	const gates = [
		[
			['Cash at or above zero', l.cash >= 0],
			['Three months of runway', l.runway >= 3],
			['Every asset held by an organization', valued.length > 0 && valued.every((a) => a.org !== 'me')]
		],
		[
			['Two organizations besides you, each with a role', orgs.length >= 2],
			['A productive asset held by an organization', productive],
			['A Manager named besides you', orgs.some((o) => o.manager)]
		],
		[
			['Three organizations, none stalled', orgs.length >= 3 && !stalled.length],
			['Two or more sources of revenue', run.sources >= 2],
			['A win-win agreement at a negotiation table', run.flags.winwin],
			[`Net worth of ${usd(target)} or more`, l.net >= target]
		],
		[
			['An organization owned by your holding organization', orgs.some((o) => o.parent)],
			['Proof of 80% or more', run.proof >= 80],
			['Came through a severity-4 force still standing', run.flags.survived4],
			['A Manager besides you wherever assets are held', holders.length > 0 && holders.every((o) => o.manager)]
		],
		[
			['All four stages of your Sphere done', stagesOf(run).stages.every((x) => x.done)],
			['Every organization became something in the last year', orgs.length > 0 && orgs.every((o) => run.season - o.last < 4)],
			['Three allies who rose alongside you', run.counts.lifted >= 3 && run.allies >= 3],
			['Beneficiaries and a successor named', run.flags.succession]
		]
	];
	const levels = LEVELS.map((lv, i) => {
		const g = gates[i].map(([label, done]) => ({ label, done: Boolean(done) }));
		return { n: i + 1, name: lv.name, words: lv.words, gates: g, done: g.every((x) => x.done) };
	});
	let reached = Math.max(0, Math.min(5, run.level ?? 0));
	while (reached < levels.length && levels[reached].done) reached += 1;
	return { levels, reached, next: levels[reached] ?? null };
}

/* ── Moves (up to two a season; three at Push, one at Conserve) ──────── */

export const PACES = {
	conserve: { label: 'Conserve', meta: 'One move; costs down 8%', moves: 1 },
	steady: { label: 'Steady', meta: 'Two moves', moves: 2 },
	push: { label: 'Push', meta: 'Three moves; wears you down if kept up', moves: 3 }
};

const ROLE_FOR = /** @type {Record<string, string>} */ ({ vehicle: 'Operating', equipment: 'Operating', inventory: 'Operating', goodwill: 'Operating', land: 'Holding', contract: 'Operating' });

/**
 * The moves on offer this season, each with why it is or is not open.
 * @param {Run} run
 */
export function movesFor(run) {
	const orgs = ownOrgs(run);
	const loose = run.assets.find((a) => a.org === 'me' && a.worth > 0);
	const unmanaged = orgs.find((o) => !o.manager);
	const idle = run.assets.find((a) => (a.kind === 'equipment' || a.kind === 'land') && !a.leased);
	const biggest = [...run.debts].filter((d) => d.balance > 0).sort((a, b) => b.balance - a.balance)[0];
	const holding = orgs.find((o) => o.role === 'Holding');
	const nestable = holding ? orgs.find((o) => o !== holding && !o.parent) : null;
	// A three-month campaign has no use for a holding structure or a will.
	const skip = run.campaign ? ['nest', 'succession'] : [];
	return /** @type {{ id: string, label: string, meta: string, open: boolean }[]} */ ([
		{ id: 'form', label: 'Form an organization', meta: orgs.length >= 4 ? 'Four is plenty to align for now' : 'A filing fee of $400. Choose its role next.', open: run.cash >= 400 && orgs.length < 4 },
		{ id: 'align', label: 'Put an asset under an organization', meta: loose ? `${loose.name} is held by you personally` : 'Every asset already sits with an organization', open: Boolean(loose && orgs.length) },
		{ id: 'manager', label: 'Name a Manager', meta: unmanaged ? `${unmanaged.name} has no Manager besides you` : 'Every organization has one', open: Boolean(unmanaged) },
		{ id: 'document', label: 'File proof', meta: 'Photographs, receipts and serials as claims. Proof +15', open: run.proof < 100 },
		{ id: 'insure', label: 'Review insurance', meta: 'Coverage +6, about $40 more a month', open: run.coverage < 25 },
		{ id: 'customer', label: 'Win a customer', meta: 'Cash In rises a little', open: true },
		{ id: 'source', label: 'Open a revenue source', meta: run.sources >= 4 ? 'Four sources is plenty to tend' : '$2,000 to start; another line of income', open: run.cash >= 2000 && run.sources < 4 },
		{ id: 'lease', label: 'Lease out an idle asset', meta: idle ? `${idle.name}: you stay Owner, it earns` : 'Nothing idle to lease', open: Boolean(idle) },
		{ id: 'paydown', label: 'Pay down debt', meta: biggest ? `$1,000 off ${biggest.name}` : 'Nothing owed', open: Boolean(biggest && run.cash >= 1000) },
		{ id: 'help', label: 'Help a good organization rise', meta: '$500, given where it counts', open: run.cash >= 500 },
		{
			id: 'nest',
			label: 'Put an organization under your holding organization',
			meta: !holding ? 'Form a Holding organization first' : nestable ? `${nestable.name} would be owned by ${holding.name}` : 'Each one already sits under it',
			open: Boolean(holding && nestable)
		},
		{
			id: 'succession',
			label: 'Name beneficiaries and a successor',
			meta: run.flags.succession ? 'Named. Review it when your family changes' : 'About $600 for the documents. Who carries it on, and who it serves',
			open: !run.flags.succession && run.cash >= 600
		},
		{ id: 'bridge', label: 'Ask your lender for a bridge loan', meta: run.cash < 0 ? '$5,000 now, about $250 a month after' : 'Only when cash runs short', open: run.cash < 0 && !run.debts.some((d) => d.id.startsWith('bridge')) }
	]).filter((m) => !skip.includes(m.id));
}

/**
 * Makes a move. `role` is for forming an organization.
 * @param {Run} run @param {string} id @param {{ role?: string, name?: string }} [opt]
 * @returns {string} what happened, in plain words
 */
export function move(run, id, opt = {}) {
	if (run.movesLeft <= 0) return 'No moves left this season.';
	const m = movesFor(run).find((x) => x.id === id);
	if (!m?.open) return 'That move is not open now.';
	const touch = (/** @type {string} */ orgId) => {
		const o = run.orgs.find((x) => x.id === orgId);
		if (o) o.last = run.season;
	};
	let said = '';
	switch (id) {
		case 'form': {
			const role = opt.role || 'Operating';
			const oid = `org-${run.season}-${run.orgs.length}`;
			run.orgs.push({ id: oid, name: opt.name?.trim() || `${role} organization`, role, manager: false, last: run.season });
			run.cash -= 400;
			run.counts.formed += 1;
			said = `Formed ${opt.name?.trim() || `an ${role.toLowerCase()} organization`}.`;
			break;
		}
		case 'align': {
			const a = /** @type {Asset} */ (run.assets.find((x) => x.org === 'me' && x.worth > 0));
			const want = ROLE_FOR[a.kind] ?? 'Holding';
			const org = ownOrgs(run).find((o) => o.role === want) ?? ownOrgs(run)[0];
			a.org = org.id;
			run.counts.aligned += 1;
			touch(org.id);
			said = `${a.name} now sits with ${org.name}.`;
			break;
		}
		case 'manager': {
			const o = /** @type {Org} */ (ownOrgs(run).find((x) => !x.manager));
			o.manager = true;
			run.counts.aligned += 1;
			touch(o.id);
			said = `A Manager is named for ${o.name}. You stay Owner.`;
			break;
		}
		case 'document':
			run.proof = Math.min(100, run.proof + 15);
			said = `Proof is at ${run.proof}%.`;
			break;
		case 'insure':
			run.coverage = Math.min(25, run.coverage + 6);
			run.outMonthly += 40;
			said = 'Coverage reviewed and extended.';
			break;
		case 'customer': {
			const add = 150 + Math.round(rand(run) * 250);
			run.inMonthly += add;
			ownOrgs(run).filter((o) => o.role === 'Operating' || o.role === 'Joint').forEach((o) => touch(o.id));
			said = `A new customer: about $${add.toLocaleString('en-US')} a month.`;
			break;
		}
		case 'source':
			run.cash -= 2000;
			run.sources += 1;
			run.inMonthly += Math.round(run.inMonthly * 0.08);
			run.counts.formed += 1;
			ownOrgs(run).forEach((o) => touch(o.id));
			said = 'A new revenue source opened. It starts small and grows.';
			break;
		case 'lease': {
			const a = /** @type {Asset} */ (run.assets.find((x) => (x.kind === 'equipment' || x.kind === 'land') && !x.leased));
			a.leased = true;
			const add = Math.round(a.worth * 0.01);
			run.inMonthly += add;
			run.sources += 1;
			touch(a.org);
			said = `${a.name} leased out: about $${add.toLocaleString('en-US')} a month, and you stay Owner.`;
			break;
		}
		case 'paydown': {
			const d = /** @type {Debt} */ ([...run.debts].filter((x) => x.balance > 0).sort((a, b) => b.balance - a.balance)[0]);
			const amt = Math.min(1000, d.balance);
			d.balance -= amt;
			run.cash -= amt;
			said = `$${amt.toLocaleString('en-US')} paid off ${d.name}.`;
			break;
		}
		case 'bridge':
			run.cash += 5000;
			run.debts.push({ id: `bridge-${run.season}`, name: 'Bridge loan', balance: 5000, payment: 250 });
			said = 'A bridge loan of $5,000 from your lender. Talking before it got worse kept the terms fair.';
			break;
		case 'nest': {
			const orgs = ownOrgs(run);
			const holding = /** @type {Org} */ (orgs.find((o) => o.role === 'Holding'));
			const o = /** @type {Org} */ (orgs.find((x) => x !== holding && !x.parent));
			o.parent = holding.id;
			run.counts.aligned += 1;
			touch(holding.id);
			touch(o.id);
			said = `${o.name} is now owned by ${holding.name}. You own the holding organization.`;
			break;
		}
		case 'succession':
			run.cash -= 600;
			run.flags.succession = true;
			run.counts.kept += 1;
			said = 'Beneficiaries and a successor are named. What you build can outlast you.';
			break;
		case 'help':
			run.cash -= 500;
			run.reputation += 1;
			run.allies += 1;
			run.counts.lifted += 1;
			said = 'A good organization rose with your help. It does not cost yours.';
			break;
	}
	run.movesLeft -= 1;
	return said;
}

/** Sets the pace for the season (before any move). @param {Run} run @param {'conserve'|'steady'|'push'} pace */
export function setPace(run, pace) {
	const used = PACES[run.pace].moves - run.movesLeft;
	run.pace = pace;
	run.movesLeft = Math.max(0, PACES[pace].moves - used);
}

/* ── The season's event ──────────────────────────────────────────────── */

/** @param {Run} run @param {import('./scenarios.js').Scenario} s */
function eligible(run, s) {
	const n = s.needs ?? {};
	if (n.followup || n.campaign) return false;
	if (run.seen[s.id] !== undefined && run.season - run.seen[s.id] < 6) return false;
	const l = ledger(run);
	if (n.assetKind && !run.assets.some((a) => a.kind === n.assetKind && a.worth > 0)) return false;
	if (n.lease && !run.debts.some((d) => d.lease)) return false;
	if (n.owedOver && l.owed < n.owedOver) return false;
	if (n.afterSeason && run.season <= n.afterSeason) return false;
	if (n.runwayUnder && l.runway >= n.runwayUnder) return false;
	if (n.reputation && run.reputation < n.reputation) return false;
	if (n.stalled && stalledOrgs(run).length === 0) return false;
	if (n.pushStreak && run.pushStreak < n.pushStreak) return false;
	if (n.beforeSeason && run.season >= n.beforeSeason) return false;
	if (n.inOver && run.inMonthly < n.inOver) return false;
	return true;
}

/**
 * Draws this season's scenario: one that is due first, else one that fits
 * the run. Forces come more often at harder settings; good organizations
 * more as your standing rises. Chance decides what arrives, never how a
 * negotiation ends.
 * @param {Run} run
 * @returns {import('./scenarios.js').Scenario|null}
 */
export function draw(run) {
	// A campaign's story is set: each turn has its scenario.
	const turns = turnsOf(run);
	if (turns) {
		const t = turns[run.season - 1];
		const s = t ? scenarioById(t.event) : null;
		run.event = s && run.seen[s.id] !== run.season ? s.id : null;
		return run.event ? s : null;
	}
	const due = run.queue.find((q) => q.at <= run.season);
	if (due) {
		run.queue = run.queue.filter((q) => q !== due);
		run.event = due.id;
		return scenarioById(due.id);
	}
	const pool = SCENARIOS.filter((s) => eligible(run, s));
	if (!pool.length) return (run.event = null);
	const forceOdds = DIFFICULTY[run.difficulty].force;
	const forces = pool.filter((s) => s.kind === 'natural' || s.kind === 'evil');
	const others = pool.filter((s) => s.kind === 'good' || s.kind === 'inside');
	const goodLean = Math.min(0.25, run.reputation * 0.02);
	const fromForces = forces.length && (!others.length || rand(run) < forceOdds - goodLean);
	const list = fromForces ? forces : others.length ? others : forces;
	const pick = list[Math.floor(rand(run) * list.length)];
	run.event = pick.id;
	return pick;
}

/** @param {Run} run @param {import('./scenarios.js').Scenario} s @param {Record<string, any>} cond */
function holds(run, s, cond) {
	const l = ledger(run);
	if (cond.proof !== undefined && run.proof < cond.proof) return false;
	if (cond.coverage !== undefined && run.coverage < cond.coverage) return false;
	if (cond.runway !== undefined && l.runway < cond.runway) return false;
	if (cond.trust !== undefined && (run.trust[s.counterpart ?? ''] ?? 0) < cond.trust) return false;
	if (cond.manager && !ownOrgs(run).some((o) => o.manager) && !run.flags.outsideManager) return false;
	if (cond.flag && !run.flags[cond.flag]) return false;
	return true;
}

/**
 * Plays a choice: applies its effects (losses scaled by how well you rose
 * above the force and by difficulty), writes the Journal, and returns the
 * entry.
 * @param {Run} run @param {number} index
 * @returns {Entry|null}
 */
export function choose(run, index) {
	const s = run.event ? scenarioById(run.event) : null;
	const c = s?.choices[index];
	if (!s || !c) return null;
	// Some choices open the negotiation table instead (negotiation.js).
	if (c.negotiate && s.table) {
		// Proven in your own records: you come to the table better prepared.
		const proven = isProven(run, s.id);
		run.table = { revealed: [], prep: proven ? 3 : 2, rounds: 0, theirAdj: 0, yourAdj: 0, listened: false, said: proven ? ['You have done this for real before: one more move to prepare.'] : [] };
		return null;
	}
	const g = gradeOf(run, s.severity, s.id);
	const fx = c.if ? (holds(run, s, c.if) ? c.then : c.else) : c.effects;
	const notes = applyEffects(run, s, fx ?? {}, { grade: g.grade, path: c.path ?? '', strong: c.path === 'strong' });
	return finish(run, s, c.label, c.path ?? '', g.grade, notes);
}

/**
 * Applies a set of effects (scenarios.js) to the run. Losses to a force
 * shrink when you rose above it and grow when it hit. Returns the notes.
 * @param {Run} run @param {import('./scenarios.js').Scenario} s @param {Record<string, any>} e
 * @param {{ grade: string, path: string, strong?: boolean }} how
 * @returns {string[]}
 */
export function applyEffects(run, s, e, how) {
	const notes = [];
	const scale = s.severity
		? DIFFICULTY[run.difficulty].loss * (how.grade === 'neutralized' ? 0.5 : how.grade === 'hit' ? 1.25 : 1)
		: 1;
	if (e.cash) run.cash += Math.round(e.cash < 0 ? e.cash * scale : e.cash);
	const rel = (/** @type {number} */ v, /** @type {number} */ base) => (Math.abs(v) < 1 ? Math.round(base * v) : v);
	if (e.inMonthly) run.inMonthly = Math.max(0, run.inMonthly + rel(e.inMonthly, run.inMonthly));
	if (e.outMonthly) run.outMonthly = Math.max(0, run.outMonthly + rel(e.outMonthly, run.outMonthly));
	if (e.worthPct) {
		const kind = s.needs?.assetKind;
		const a = run.assets.find((x) => (!kind || x.kind === kind) && x.worth > 0);
		if (a) a.worth = Math.max(0, Math.round(a.worth * (1 + e.worthPct / 100)));
	}
	if (e.proof) run.proof = Math.max(0, Math.min(100, run.proof + e.proof));
	if (e.coverage) run.coverage = Math.max(0, Math.min(25, run.coverage + e.coverage));
	if (e.reputation) run.reputation += e.reputation;
	if (e.allies) run.allies = Math.max(0, run.allies + e.allies);
	if (e.trust && s.counterpart) run.trust[s.counterpart] = Math.max(-3, Math.min(3, (run.trust[s.counterpart] ?? 0) + e.trust));
	if (e.sources) run.sources += e.sources;
	if (e.owed) run.debts.push({ id: `debt-${run.season}-${run.debts.length}`, ...e.owed });
	if (e.slow) run.slow.push({ pct: e.slow.pct, seasons: e.slow.seasons });
	if (e.queue) run.queue.push({ id: e.queue.id, at: run.season + e.queue.in });
	if (e.flag) run.flags[e.flag] = true;
	if (e.org) {
		run.orgs.push({ id: `org-${run.season}-${run.orgs.length}`, name: e.org.name, role: e.org.role, manager: Boolean(how.strong), last: run.season });
	}
	if (e.asset) {
		// An asset arrives (a gift, use rights). Under an organization with the
		// role asked for, formed if you have none; otherwise held by you.
		let holder = 'me';
		if (e.asset.org) {
			let o = ownOrgs(run).find((x) => x.role === e.asset.org);
			if (!o) {
				o = { id: `org-${run.season}-${run.orgs.length}`, name: `${e.asset.org} organization`, role: e.asset.org, manager: false, last: run.season };
				run.orgs.push(o);
				run.counts.formed += 1;
			}
			o.last = run.season;
			holder = o.id;
		}
		const worth = Math.max(0, Math.round(e.asset.worth ?? 0));
		run.assets.push({ id: `asset-${run.season}-${run.assets.length}`, name: e.asset.name, kind: e.asset.kind, worth, start: worth, org: holder });
	}
	if (e.sellAsset) {
		const i = run.assets.findIndex((a) => a.kind === e.sellAsset && a.worth > 0);
		if (i >= 0) run.assets.splice(i, 1);
	}
	const stalled = stalledOrgs(run)[0];
	// A Manager named: on the stalled organization if there is one, else the
	// first of yours without one.
	const managed = e.manager ? (stalled ?? ownOrgs(run).find((o) => !o.manager)) : null;
	if (managed) managed.manager = true;
	if ((e.unstall || e.manager) && stalled) stalled.last = run.season;
	if (e.mergeStalled && stalled) {
		const into = ownOrgs(run).find((o) => o !== stalled) ?? run.orgs[0];
		run.assets.filter((a) => a.org === stalled.id).forEach((a) => (a.org = into.id));
		run.orgs = run.orgs.filter((o) => o !== stalled);
	}
	if (e.closeStalled && stalled) {
		run.assets.filter((a) => a.org === stalled.id).forEach((a) => (a.org = 'me'));
		run.orgs = run.orgs.filter((o) => o !== stalled);
	}
	if (e.becoming) ownOrgs(run).forEach((o) => (o.last = run.season));
	for (const [k, v] of Object.entries(e.counts ?? {})) run.counts[/** @type {keyof Run['counts']} */ (k)] += v;
	// Rising above a force is overcoming, unless you got there by pressure.
	if (s.severity && how.path !== 'pressure' && how.grade !== 'hit' && !(e.counts?.overcome)) {
		run.counts.overcome += 1;
		ownOrgs(run).forEach((o) => (o.last = run.season));
	}
	if (how.path === 'pressure') notes.push('Pressure costs trust and standing. People remember.');
	if (e.note) notes.unshift(e.note);
	return notes;
}

/**
 * Closes the season's event and writes it in the Journal.
 * @param {Run} run @param {import('./scenarios.js').Scenario} s @param {string} label
 * @param {string} path @param {string} grade @param {string[]} notes
 * @returns {Entry}
 */
export function finish(run, s, label, path, grade, notes) {
	run.seen[s.id] = run.season;
	// Level 4 asks that you have come through a severity-4 force standing.
	if (s.severity >= 4 && grade !== 'hit' && path !== 'pressure') run.flags.survived4 = true;
	run.event = null;
	run.table = null;
	/** @type {Entry} */
	const entry = { season: run.season, id: s.id, title: s.title, choice: label, path, grade, notes, lesson: s.lesson };
	run.journal.push(entry);
	return entry;
}

/* ── Settling the season ─────────────────────────────────────────────── */

/**
 * Closes the season's books: three months of cash in and out, loan
 * principal down, values drift, stalled organizations noted. Then the
 * next season opens.
 * @param {Run} run
 * @returns {string[]} what happened, in plain words
 */
export function settle(run) {
	const said = [];
	const conserve = run.pace === 'conserve' ? 0.92 : 1;
	const inM = cashIn(run);
	const outM = Math.round(run.outMonthly * conserve) + payments(run);
	const months = monthsOf(run);
	run.cash += Math.round((inM - outM) * months);
	const span = months === 3 ? 'Three months' : months === 1 ? 'The month' : months === 0.5 ? 'Two weeks' : months === 0.25 ? 'The week' : `${months} months`;
	said.push(`${span}: ${usd(inM * months)} in, ${usd(outM * months)} out.`);
	for (const d of run.debts) {
		if (d.lease || d.balance <= 0) continue;
		d.balance = Math.max(0, Math.round(d.balance - d.payment * months * 0.8));
		if (d.balance === 0) {
			run.counts.kept += 1;
			said.push(`${d.name} is paid off.`);
		}
	}
	run.debts = run.debts.filter((d) => d.lease || d.balance > 0);
	for (const a of run.assets) {
		if (!a.worth) continue;
		const drift = a.kind === 'land' ? 0.01 : a.kind === 'vehicle' || a.kind === 'equipment' ? -0.02 - rand(run) * 0.02 : (rand(run) - 0.5) * 0.04;
		a.worth = Math.max(0, Math.round(a.worth * (1 + (drift * months) / 3)));
	}
	run.slow = run.slow.map((s) => ({ ...s, seasons: s.seasons - 1 })).filter((s) => s.seasons > 0);
	run.pushStreak = run.pace === 'push' ? run.pushStreak + 1 : 0;
	if (run.cash < 0) said.push('Hard winter: cash is below zero. Talk to lenders, lease or sell an asset, or cut to Conserve.');
	if (!run.campaign) for (const o of stalledOrgs(run)) said.push(`${o.name} has stalled: no becoming or overcoming for two seasons.`);
	// A new Sphere level, once its gates hold (the trail only).
	if (!run.campaign) {
		const { reached } = levelsOf(run);
		for (let n = (run.level ?? 0) + 1; n <= reached; n++) said.push(`Level ${n} reached: ${LEVELS[n - 1].name}. ${LEVELS[n - 1].words}`);
		run.level = Math.max(run.level ?? 0, reached);
	}
	run.season += 1;
	if (run.season > lengthOf(run)) run.ended = true;
	run.movesLeft = PACES[run.pace].moves;
	return said;
}

/* ── Make it real ────────────────────────────────────────────────────── */

/**
 * A played scenario as a plan for your real records: a title, a purpose,
 * and paragraphs (what happened, the lesson, then one per task). Amounts
 * stay marked as game examples to verify. Each near-term goal can then be
 * pushed to an endeavor; when they are all done, the lesson is Proven.
 * @param {Entry} entry
 */
export function planFrom(entry) {
	const s = scenarioById(entry.id);
	const tasks = s?.real.tasks ?? [];
	return {
		title: s?.real.plan ?? entry.title,
		purpose: `${entry.lesson} From ${GAME_NAME}: ${entry.title}, where you chose “${entry.choice}”.`,
		paragraphs: [
			// The marker lets the plan find its way back to the game (proven.js).
			{ section: 'summary', text: `${s?.setup ?? ''} You chose: ${entry.choice}. ${entry.notes.join(' ')} (Game amounts are examples: verify before acting.)`, from: gameMarker(entry.id) },
			...tasks.map((t) => ({ section: 'goals', text: t }))
		]
	};
}
