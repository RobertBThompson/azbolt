/**
 * Kingdom Trail — the negotiation table (Donald's design, Robert's rule 3:
 * by persuasion and influence, not bullying).
 *
 * The other side has a position (what they say), interests (why, hidden
 * until you ask or listen), and a walk-away: the least they will take. So
 * do you. You prepare, then offer a package across several issues.
 *
 *   They accept when what the package is worth to them, plus credibility
 *   (evidence shown) and relationship (trust), reaches their walk-away.
 *   Relevance is serving their real interests: two or more served adds one.
 *   A broken relationship (trust −2 or lower) sinks any pitch: the product,
 *   not the sum, of credibility, relevance and relationship.
 *
 * Chance never decides how a negotiation ends: the same offer to the same
 * side always gets the same answer. Pressure is offered, and it always
 * costs trust and standing.
 */
import { applyEffects, finish } from './engine.js';
import { scenarioById } from './scenarios.js';

/** Their possible reasons, in plain words. */
export const INTERESTS = /** @type {Record<string, string>} */ ({
	cash: 'Cash now',
	certainty: 'Certainty',
	volume: 'Steady volume',
	time: 'Time and use',
	risk: 'Less risk',
	recognition: 'Their name on the work',
	relationship: 'A good long-term tenant or customer',
	costs: 'Covering their own rising costs'
});

/**
 * Where a table stands. `prep` is how many preparation moves are left.
 * @typedef {{ revealed: string[], prep: number, rounds: number, theirAdj: number, yourAdj: number, listened: boolean, said: string[] }} Table
 */

/** @param {import('./engine.js').Run} run */
const here = (run) => {
	const s = run.event ? scenarioById(run.event) : null;
	return s?.table && run.table ? { s, t: s.table, tb: run.table } : null;
};

/** The preparation moves open now. @param {import('./engine.js').Run} run */
export function prepMoves(run) {
	const h = here(run);
	if (!h) return [];
	const hidden = h.t.interests.filter((i) => !h.tb.revealed.includes(i));
	return [
		{ id: 'ask', label: 'Ask why', meta: 'Learn one of their reasons', open: h.tb.prep > 0 && hidden.length > 0 },
		{ id: 'listen', label: 'Listen and restate', meta: 'Learn a reason, and build trust', open: h.tb.prep > 0 && hidden.length > 0 && !h.tb.listened },
		{ id: 'quote', label: 'Get a second quote', meta: 'A real alternative: they know you could go elsewhere', open: h.tb.prep > 0 && Boolean(h.t.quote) },
		{ id: 'evidence', label: 'Show evidence', meta: run.proof >= 50 ? 'Your proof makes your case credible' : 'Needs proof of 50% or more', open: h.tb.prep > 0 && run.proof >= 50 }
	];
}

/**
 * One preparation move.
 * @param {import('./engine.js').Run} run @param {string} id
 * @returns {string}
 */
export function prepare(run, id) {
	const h = here(run);
	if (!h || !prepMoves(run).find((m) => m.id === id)?.open) return '';
	const { s, t, tb } = h;
	tb.prep -= 1;
	let said = '';
	const next = t.interests.find((i) => !tb.revealed.includes(i));
	if ((id === 'ask' || id === 'listen') && next) {
		tb.revealed.push(next);
		said = `What matters to them: ${INTERESTS[next] ?? next}.`;
		if (id === 'listen') {
			tb.listened = true;
			if (s.counterpart) run.trust[s.counterpart] = Math.min(3, (run.trust[s.counterpart] ?? 0) + 1);
			said += ' They noticed you listened.';
		}
	} else if (id === 'quote') {
		tb.theirAdj -= 1;
		tb.yourAdj += 1;
		said = 'You have a written alternative. You can ask for more, and they know it.';
	} else if (id === 'evidence') {
		tb.theirAdj -= 1;
		said = 'Your records back what you say. Your offer carries more weight.';
	}
	tb.said.push(said);
	return said;
}

/**
 * What an offer is worth to each side, and whether they would take it.
 * `picks` is one option index per issue.
 * @param {import('./engine.js').Run} run @param {number[]} picks
 */
export function weigh(run, picks) {
	const h = here(run);
	if (!h) return null;
	const { s, t, tb } = h;
	const chosen = t.issues.map((iss, i) => iss.options[picks[i] ?? 0]);
	const you = chosen.reduce((n, o) => n + o.you, 0);
	const base = chosen.reduce((n, o) => n + o.them, 0);
	const served = new Set(chosen.map((o) => o.serves).filter((x) => x && t.interests.includes(String(x)))).size;
	const trust = run.trust[s.counterpart ?? ''] ?? 0;
	const relevance = served >= 2 ? 1 : 0;
	const relationship = trust >= 1 ? 1 : 0;
	const them = base + relevance + relationship;
	const theirWalk = t.theirWalk + tb.theirAdj;
	const yourWalk = t.yourWalk + tb.yourAdj;
	const broken = trust <= -2;
	const accept = !broken && them >= theirWalk;
	return { you, them, served, trust, theirWalk, yourWalk, accept, broken, chosen };
}

/**
 * Makes the offer. If they decline, says why in general terms and the
 * table stays open (three rounds, then it ends with no deal). If they
 * accept, the deal's effects apply and the Journal records the outcome:
 * win-win, a fair split, or a deal below your own walk-away.
 * `press` pushes it through by pressure: they agree once, at a cost.
 * @param {import('./engine.js').Run} run @param {number[]} picks @param {{ press?: boolean }} [opt]
 * @returns {{ declined: true, why: string } | { entry: import('./engine.js').Entry, outcome: string } | null}
 */
export function offer(run, picks, opt = {}) {
	const h = here(run);
	const w = weigh(run, picks);
	if (!h || !w) return null;
	const { s, t, tb } = h;
	if (!w.accept && !opt.press) {
		tb.rounds += 1;
		if (tb.rounds >= 3) return walkAway(run, 'Three offers did not meet what they need. You both walked away; no deal is a fine deal.');
		const why = w.broken
			? 'They do not trust you enough to deal right now.'
			: tb.revealed.length
				? `It does not meet what they need yet. Think about: ${tb.revealed.map((i) => INTERESTS[i]).join(', ')}.`
				: 'It does not meet what they need. You do not yet know why they want what they want: ask.';
		tb.said.push(`Offer declined. ${why}`);
		return { declined: true, why };
	}
	/** @type {Record<string, any>} */
	const fx = {};
	const merge = (/** @type {Record<string, any>} */ e) => {
		for (const [k, v] of Object.entries(e ?? {})) {
			if (k === 'counts') fx.counts = { ...(fx.counts ?? {}), ...Object.fromEntries(Object.entries(v).map(([a, b]) => [a, (fx.counts?.[a] ?? 0) + b])) };
			else if (typeof v === 'number' && typeof fx[k] === 'number') fx[k] += v;
			else fx[k] = v;
		}
	};
	w.chosen.forEach((o) => merge(o.fx ?? {}));
	merge(t.close ?? {});
	let outcome;
	/** @type {string[]} */
	const notes = [];
	if (opt.press) {
		outcome = 'pressure';
		merge({ trust: -2, reputation: -1 });
		notes.push('They agreed under pressure. They will remember, and leave when they can.');
	} else if (w.you < w.yourWalk) {
		outcome = 'gave';
		merge({ counts: { kept: 1 } });
		notes.push(`Agreed, but below what you needed: you could have asked for more. ${tb.revealed.length < t.interests.length ? 'Asking what they cared about would have shown where.' : ''}`.trim());
	} else if (w.served >= 2 && w.them >= w.theirWalk) {
		outcome = 'winwin';
		merge({ trust: 1, allies: 1, counts: { kept: 1, lifted: 1 } });
		notes.push('Win-win: both sides came out above their walk-away. They rise with you and become an ally.');
	} else {
		outcome = 'fair';
		merge({ counts: { kept: 1 } });
		notes.push('A fair split: both sides above their walk-away.');
	}
	notes.unshift(`Agreed: ${w.chosen.map((o) => o.label).join('; ')}.`);
	const applied = applyEffects(run, s, fx, { grade: 'none', path: opt.press ? 'pressure' : 'strong', strong: !opt.press });
	if (outcome === 'winwin') run.flags.winwin = true; // level 3 asks for one
	const entry = finish(run, s, `Negotiated: ${w.chosen.map((o) => o.label).join('; ')}`, opt.press ? 'pressure' : 'negotiated', 'none', [...notes, ...applied.filter((n) => !notes.includes(n))]);
	return { entry, outcome };
}

/**
 * Leaves the table with no deal. No penalty: your alternative was better.
 * @param {import('./engine.js').Run} run @param {string} [why]
 */
export function walkAway(run, why = 'You walked away. Your alternative was better; no deal is a fine deal.') {
	const h = here(run);
	if (!h) return null;
	const entry = finish(run, h.s, 'Walked away from the table', 'walked', 'none', [why]);
	return { entry, outcome: 'walk' };
}
