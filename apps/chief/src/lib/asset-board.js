/**
 * The Asset board: the Asset home list (UX levels) and the helpers
 * behind open tasks, recent changes, and Value / Owed / Equity.
 */

import { ranked } from './stages.js';
import {
	ASSET_STAGES,
	activeAssets,
	assetEquity,
	assetOf,
	bookEquity,
	categoryName,
	currentBook,
	equityLine,
	events,
	eventLine,
	isHeld,
	isMoneyUnit,
	nodeHref,
	nodeName,
	ownerLine,
	ownersOf,
	stageOf
} from './assets.js';
import { isMoneyCategory } from './money.js';
import { stateOf } from './tasks.js';
import { assetView, countedShare } from './reach.js';

/** @typedef {'changes'|'tasks'|'stage'|'assets'} FocusKey */

/** @type {{ key: FocusKey, label: string, empty: string }[]} */
export const FOCUS_VIEWS = [
	{
		key: 'changes',
		label: 'Recent changes',
		empty: 'No recent changes on these assets yet. A new valuation, loan, owner or finished task will show up here.'
	},
	{
		key: 'tasks',
		label: 'Open tasks for your assets',
		empty: 'No open tasks are tied to these assets yet. Add a task from an asset page. You can set effort and impact on the task so this list can rank it.'
	},
	{
		key: 'stage',
		label: 'By stage',
		empty: 'No assets in this sphere yet. Add one, or move one into Now, Soon, Later or Done from its page.'
	},
	{
		key: 'assets',
		label: 'The assets',
		empty: 'No assets in this stage and sphere yet. Add one, or pick another stage.'
	}
];

/**
 * Assets in a stage, still held unless the stage is Done.
 * @param {import('./assets.js').Book} [book]
 * @param {string} [stage]
 */
export function assetsInStage(book, stage = 'now') {
	const wanted = stage || 'now';
	return Object.entries(book?.assets ?? {})
		.filter(([, a]) => stageOf(a) === wanted && (wanted === 'done' || isHeld(a)))
		.map(([id]) => id);
}

/**
 * @param {string[]} ids
 * @param {import('./assets.js').Book} book
 * @param {string} sphere
 * @param {import('./focus.js').Overlap[]} overlaps
 * @param {typeof import('./focus.js').focusView} focusView
 */
export function focusAssetIds(ids, book, sphere, overlaps, focusView) {
	const rows = ids
		.map((id) => ({ id, spheres: assetView(id, book) }))
		.filter((r) => assetOf(r.id, book));
	return focusView(rows, (r) => r.spheres, sphere, overlaps).map((r) => r.item.id);
}

/**
 * Value, owed and equity for a set of assets (decision 39).
 * @param {string[]} ids
 * @param {Date} [now]
 * @param {import('./assets.js').Book} [book]
 */
export const boardEquity = (ids, now = new Date(), book = currentBook()) => bookEquity(now, book, ids);

/**
 * Value, owed and equity for a set of assets as a sphere counts them
 * (step 5): each asset once, by the share the sphere's organizations own
 * of it (all of it under All spheres). Money only; tokens are counted
 * apart (tokenTotals).
 * @param {string[]} ids
 * @param {string} focus
 * @param {Date} [now]
 * @param {import('./assets.js').Book} [book]
 */
export function sphereEquity(ids, focus, now = new Date(), book = currentBook()) {
	let total = 0;
	let valued = 0;
	let unvalued = 0;
	let owed = 0;
	for (const id of new Set(ids)) {
		const a = assetOf(id, book);
		if (!a || !isMoneyUnit(a)) continue;
		const s = countedShare(id, focus, book);
		const fig = assetEquity(id, now, book);
		if (fig.value === null) unvalued += 1;
		else {
			total += fig.value * s;
			valued += 1;
		}
		owed += fig.owed * s;
	}
	const r = (/** @type {number} */ n) => Math.round(n * 100) / 100;
	return { value: { total: r(total), valued, unvalued }, owed: r(owed), equity: r(total - owed), unvalued };
}

/**
 * Token (and any other non-money) totals for a set of assets, by unit,
 * counted by the sphere's share like sphereEquity: "1 token" for one
 * sixth of six.
 * @param {string[]} ids
 * @param {string} focus
 * @param {import('./assets.js').Book} [book]
 * @returns {{ unit: string, total: number }[]}
 */
export function tokenTotals(ids, focus, book = currentBook()) {
	/** @type {Map<string, number>} */
	const by = new Map();
	for (const id of new Set(ids)) {
		const a = assetOf(id, book);
		if (!a || isMoneyUnit(a) || typeof a.value !== 'number') continue;
		const unit = String(a.unit);
		by.set(unit, (by.get(unit) ?? 0) + a.value * countedShare(id, focus, book));
	}
	return [...by].map(([unit, total]) => ({ unit, total: Math.round(total * 100) / 100 }));
}

/**
 * Tasks tied to one of the given assets: a direct asset link, or the
 * same endeavor the asset lists (decision 40).
 * @param {string[]} assetIds
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {import('./assets.js').Book} book
 */
export function tasksForAssets(assetIds, tasks, book) {
	const set = new Set(assetIds);
	/** @type {Set<string>} */
	const endeavors = new Set();
	for (const id of assetIds) {
		const a = assetOf(id, book);
		for (const e of a?.endeavors ?? []) if (e) endeavors.add(e);
	}
	return Object.entries(tasks)
		.filter(([, t]) => {
			if (t.asset && set.has(t.asset)) return true;
			return Boolean(t.endeavor && endeavors.has(t.endeavor));
		})
		.map(([id, t]) => ({ id, ...t }));
}

/**
 * Recent status events for the assets in focus.
 * @param {string[]} assetIds
 * @param {Date} [now]
 * @param {import('./assets.js').Book} [book]
 */
export function changingEvents(assetIds, now = new Date(), book = currentBook()) {
	const set = new Set(assetIds);
	return events(null, now, book).filter((e) => set.has(e.asset));
}

/**
 * Recent changes: status events plus completed work tied to the assets,
 * as one list, newest first.
 * @param {string[]} assetIds
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {Date} [now]
 * @param {import('./assets.js').Book} [book]
 * @returns {{ kind: 'event'|'task', id: string, href: string, line: string, when: string, age: number }[]}
 */
export function recentChanges(assetIds, tasks, now = new Date(), book = currentBook()) {
	/** @type {{ kind: 'event'|'task', id: string, href: string, line: string, when: string, age: number }[]} */
	const rows = [];
	for (const ev of changingEvents(assetIds, now, book)) {
		rows.push({
			kind: 'event',
			id: `${ev.asset}:${ev.type}:${ev.detail}:${ev.when}`,
			href: `/records/assets/${ev.asset}`,
			line: ev.line || eventLine(ev, book),
			when: ev.when,
			age: ev.date instanceof Date ? Math.max(0, Math.round((now.getTime() - ev.date.getTime()) / 86400000)) : 0
		});
	}
	for (const t of tasksForAssets(assetIds, tasks, book).filter((x) => stateOf(x) === 'done')) {
		rows.push({
			kind: 'task',
			id: t.id,
			href: `/work/tasks/${t.id}`,
			line: `${t.name} completed`,
			when: t.when || '',
			age: 0
		});
	}
	return rows.sort((a, b) => a.age - b.age || a.line.localeCompare(b.line));
}

/**
 * A short effort/impact hint for an open asset task. Empty when neither is set.
 * @param {{ effort?: string, impact?: string }} t
 */
export function workHint(t) {
	/** @type {string[]} */
	const bits = [];
	if (t.effort) bits.push(`Effort ${t.effort}`);
	if (t.impact) bits.push(`Impact ${t.impact}`);
	return bits.join(' · ');
}

/**
 * Completed work and activity that moved the assets.
 * @param {string[]} assetIds
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {Date} [now]
 * @param {import('./assets.js').Book} [book]
 */
export function movedItems(assetIds, tasks, now = new Date(), book = currentBook()) {
	const done = tasksForAssets(assetIds, tasks, book).filter((t) => stateOf(t) === 'done');
	const ev = changingEvents(assetIds, now, book);
	return { tasks: done, events: ev };
}

const IMPACT_RANK = { high: 0, medium: 1, low: 2 };

/**
 * Open tasks tied to the assets, ranked by impact, then equity, then due.
 * @param {string[]} assetIds
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {import('./assets.js').Book} book
 * @param {Date} [now]
 */
export function workOn(assetIds, tasks, book, now = new Date()) {
	const open = tasksForAssets(assetIds, tasks, book).filter((t) => stateOf(t) !== 'done');
	return open.sort((a, b) => {
		const ia = IMPACT_RANK[/** @type {'low'|'medium'|'high'} */ (a.impact)] ?? 3;
		const ib = IMPACT_RANK[/** @type {'low'|'medium'|'high'} */ (b.impact)] ?? 3;
		if (ia !== ib) return ia - ib;
		const ea = equityOfTask(a, book, now);
		const eb = equityOfTask(b, book, now);
		if (ea !== eb) return eb - ea;
		return String(a.due ?? '').localeCompare(String(b.due ?? ''));
	});
}

/**
 * @param {import('./tasks.js').Task & { id: string }} t
 * @param {import('./assets.js').Book} book
 * @param {Date} now
 */
function equityOfTask(t, book, now) {
	if (t.asset) {
		const fig = assetEquity(t.asset, now, book);
		return fig.equity ?? fig.value ?? 0;
	}
	return 0;
}

/**
 * Now / Soon / Later (and Done, as a record) with their linked tasks.
 * @param {import('./assets.js').Book} book
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {(ids: string[], stage: string) => string[]} pickIds
 */
export function priorityGroups(book, tasks, pickIds) {
	return ASSET_STAGES.map((s) => {
		const ids = pickIds(
			Object.keys(book.assets).filter((id) => stageOf(book.assets[id]) === s.key),
			s.key
		);
		return {
			stage: s.key,
			label: s.label,
			ids,
			tasks: tasksForAssets(ids, tasks, book).filter((t) =>
				s.key === 'done' ? stateOf(t) === 'done' : stateOf(t) !== 'done'
			)
		};
	});
}

/**
 * Open asset tasks split into low-effort (quick wins) and high-impact
 * (big wins). A task can appear in both. Unrated tasks have no effort
 * or impact yet (decision 40).
 * @param {string[]} assetIds
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {import('./assets.js').Book} book
 * @param {Date} [now]
 */
export function winGroups(assetIds, tasks, book, now = new Date()) {
	const open = workOn(assetIds, tasks, book, now);
	return {
		quick: open.filter((t) => t.effort === 'low'),
		big: open.filter((t) => t.impact === 'high'),
		unrated: open.filter((t) => !t.effort && !t.impact)
	};
}

/**
 * Assets grouped by category, with a Value / Owed / Equity line and an
 * ownership line for planning (decision 39).
 * @param {string[]} ids
 * @param {import('./assets.js').Book} book
 * @param {Date} [now]
 */
export function assetsByCategory(ids, book, now = new Date()) {
	/** @type {Map<string, string[]>} */
	const groups = new Map();
	for (const id of ids) {
		const a = assetOf(id, book);
		if (!a) continue;
		const cat = a.category || 'other';
		if (!groups.has(cat)) groups.set(cat, []);
		groups.get(cat)?.push(id);
	}
	const cats = book.categories ?? [];
	const order = new Map(cats.map((c, i) => [c.id, i]));
	return [...groups.entries()]
		.sort((a, b) => (order.get(a[0]) ?? 99) - (order.get(b[0]) ?? 99) || a[0].localeCompare(b[0]))
		.map(([category, inIt]) => ({
			category,
			name: isMoneyCategory(category) ? 'Money' : categoryName(category, book),
			ids: inIt,
			/** @param {string} id */
			line: (id) => {
				const fig = assetEquity(id, now, book);
				const own = ownerLine(id, book);
				return [equityLine(fig, undefined, isMoneyCategory(category) ? 'money' : 'asset'), own].filter(Boolean).join(' · ');
			}
		}));
}


/**
 * The organization that holds an asset, for a quiet chip on the row.
 * Empty when the asset has not been placed yet.
 * @param {string} assetId
 * @param {import('./assets.js').Book} [book]
 * @returns {{ id: string, name: string, href: string }|null}
 */
export function holderOf(assetId, book = currentBook()) {
	const direct = ownersOf({ cls: 'asset', id: assetId }, book);
	const org =
		direct.find((l) => l.role === 'Owner' && l.owner.cls === 'organization') ||
		direct.find((l) => l.owner.cls === 'organization');
	if (!org) return null;
	return { id: org.owner.id, name: nodeName(org.owner, book), href: nodeHref(org.owner) };
}

/**
 * What the Asset home shows for one sphere and stage: a name list,
 * plus open tasks and recent changes only when they have something to
 * show. Now is the default stage. Open tasks and recent changes cover
 * the held assets in the sphere, not only the stage being viewed, so
 * follow-up stays visible.
 *
 * @param {import('./assets.js').Book} book
 * @param {Record<string, import('./tasks.js').Task>} tasks
 * @param {{
 *   sphere?: string,
 *   overlaps?: import('./focus.js').Overlap[],
 *   stage?: string,
 *   now?: Date,
 *   focusView: typeof import('./focus.js').focusView
 * }} opts
 */
export function assetHomeList(book, tasks, opts) {
	const sphere = opts.sphere ?? 'all';
	const overlaps = opts.overlaps ?? [];
	const stage = opts.stage || 'now';
	const now = opts.now ?? new Date();
	const allIds = Object.keys(book.assets ?? {});
	const inSphere = focusAssetIds(allIds, book, sphere, overlaps, opts.focusView);
	// 'ranked' (the Asset home since 4 Dec 2026): one list, Now → Soon →
	// Later, Done kept apart in `done`. Any other stage lists just that one.
	const order = ranked(inSphere, (id) => stageOf(assetOf(id, book)));
	const listed =
		stage === 'ranked' ? order.open : inSphere.filter((id) => stageOf(assetOf(id, book)) === stage);
	const heldInSphere = inSphere.filter((id) => isHeld(assetOf(id, book)));
	/** @type {Record<string, number>} */
	const stageCounts = {};
	for (const s of ASSET_STAGES) {
		stageCounts[s.key] = inSphere.filter((id) => stageOf(assetOf(id, book)) === s.key).length;
	}
	return {
		listed,
		done: order.done,
		inSphere,
		todo: workOn(heldInSphere, tasks, book, now),
		recent: recentChanges(heldInSphere, tasks, now, book),
		stageCounts,
		emptySphere: inSphere.length === 0,
		hidden: allIds.length - inSphere.length
	};
}

export { ASSET_STAGES };

/**
 * Categories that hold at least one asset still held, with how many, in
 * the book's order (the Asset home's Categories list, plan 7a).
 * @param {import('./assets.js').Book} book
 * @returns {{ id: string, name: string, count: number }[]}
 */
export function categoryUse(book) {
	/** @type {Record<string, number>} */
	const n = {};
	for (const a of Object.values(book.assets ?? {})) {
		if (a.letGo) continue;
		const c = a.category || 'other';
		n[c] = (n[c] ?? 0) + 1;
	}
	const order = (book.categories ?? []).map((c) => c.id);
	return Object.keys(n)
		.sort((a, b) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999))
		.map((id) => ({ id, name: categoryName(id, book), count: n[id] }));
}
