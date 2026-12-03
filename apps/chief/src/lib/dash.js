import {
	activeAssets,
	assetValue,
	cashFor,
	cashTotals,
	chiefWorth,
	needingAttention,
	owedTotal,
	runwayFor,
	trackedWorth,
	upcomingPayment
} from './assets.js';
import { assetsInStage, focusAssetIds, sphereEquity, tokenTotals } from './asset-board.js';
import { focusTotals, focusView, weightOf } from './focus.js';
import { stateOf, taskRows, viewTaskSpheres, waitingTasks } from './tasks.js';
import { assetView, countedShare, orgView } from './reach.js';

/**
 * The Dash: the home screen's second panel (decision 22).
 *
 * Every number is read from the same rules the Records and Work screens
 * use, over the signed-in account's own records — or the sample's when
 * nobody is signed in — so the Dash can never say something the screen
 * behind it does not. Under a sphere focus the tasks, the runway rows and
 * the asset total are seen through it; net worth stays the Chief's whole
 * figure, because a net worth for "part of a life" is not a number.
 *
 * Pure: it takes everything it reads, so it can be tested.
 *
 * @param {{
 *   book: import('./assets.js').Book,
 *   tasks: Record<string, import('./tasks.js').Task>,
 *   endeavors: Record<string, import('./tasks.js').Endeavor>,
 *   jots: Record<string, import('./rows.js').Jot>,
 *   focus: string,
 *   overlaps: import('./focus.js').Overlap[],
 *   now?: Date
 * }} ctx
 */
export function dashboard({ book, tasks, endeavors, jots, focus, overlaps, now = new Date() }) {
	const worth = chiefWorth(now, book);
	const tracked = trackedWorth(now, book);
	const assets = assetValue(book);
	const month = cashTotals(cashFor('month', now, book));

	// Tasks, through the focus (as the Work queue sees them).
	const rows = taskRows(tasks);
	const seen = focusView(rows, (t) => viewTaskSpheres(t, endeavors, book), focus, overlaps).map((r) => r.item);
	const open = seen.filter((t) => stateOf(t) !== 'done');
	const high = (/** @type {{ tags: string[] }} */ t) => Number(t.tags.includes('High priority'));
	const now_ = open.filter((t) => stateOf(t) === 'now').sort((a, b) => high(b) - high(a));
	const soon = open.filter((t) => stateOf(t) === 'soon');
	const waiting = waitingTasks(seen);

	// Runway, one row per organization that has liquid money or spending,
	// shortest first; under a focus only the organizations it reaches.
	const runways = Object.keys(book.orgs)
		.filter((org) => focus === 'all' || weightOf(orgView(org, book), focus, overlaps) > 0)
		.map((org) => runwayFor(org, now, book))
		.filter((r) => r.liquid > 0 || r.monthly > 0 || r.unvalued > 0)
		.sort((a, b) => (a.months ?? Infinity) - (b.months ?? Infinity));

	const inFocus =
		focus === 'all'
			? null
			: focusTotals(
					activeAssets(book),
					(a) => assetView(a.id, book),
					(a) => a.counted.total * countedShare(a.id, focus, book),
					focus,
					overlaps
				);

	const toSphere = Object.entries(jots).filter(([, j]) => j.stage === 'thrown');
	const toTask = Object.entries(jots).filter(([, j]) => j.stage === 'sphered');

	// Value, Owed and Equity for Now assets in the current sphere — the
	// same figures the Asset tab shows, so the Dash and that page agree.
	// Inside a sphere each counts by its share (step 5); tokens apart.
	const nowIds = focusAssetIds(assetsInStage(book, 'now'), book, focus, overlaps, focusView);
	const fig = sphereEquity(nowIds, focus, now, book);
	const tokens = tokenTotals(nowIds, focus, book);

	return {
		worth,
		tracked,
		chiefName: book.orgs[book.chief]?.name ?? 'You',
		needsValue: assets.unvalued,
		attention: needingAttention(book).length,
		month,
		owed: owedTotal(now, book),
		due: upcomingPayment(now, book),
		figures: { value: fig.value.total, owed: fig.owed, equity: fig.equity, unvalued: fig.unvalued, tokens },
		runways,
		inFocus,
		tasks: { now: now_, soon, waiting, open: open.length, hidden: rows.filter((t) => stateOf(t) !== 'done').length - open.length },
		jots: { toSphere, toTask }
	};
}

/**
 * "4.2 months", "No spending recorded", or "Nothing liquid".
 * @param {{ months: number|null, liquid: number, monthly: number }} r
 */
export function runwayText(r) {
	if (r.months !== null) return `${r.months >= 100 ? '100+' : r.months.toFixed(1)} months`;
	if (r.liquid > 0) return 'No spending recorded';
	return 'Nothing liquid';
}
