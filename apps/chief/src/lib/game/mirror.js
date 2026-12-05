/**
 * Kingdom Trail — the mirror start: play forward from where you are.
 *
 * Reads your own records once, read-only, and copies them into a new run:
 * money as cash, your assets (value, category, the organization that
 * holds each), your organizations (not outside ones or people's), and
 * what you owe. Nothing is written back; the run is a separate sandbox,
 * and only Make it real crosses over, by your own act.
 *
 * Monthly cash in and out are typed in on the start screen, prefilled
 * from this month's recorded cash when there is any.
 */
import { activeAssets, cashFor, cashTotals, currentBook, liabilities } from '../assets.js';
import { holderOf } from '../asset-board.js';
import { isMoneyCategory } from '../money.js';

/** Chief's categories as the game's asset kinds. @param {string} category */
export function kindOf(category) {
	const c = String(category ?? '');
	if (c === 'vehicle') return 'vehicle';
	if (c === 'equipment') return 'equipment';
	if (c === 'real-estate') return 'land';
	if (c === 'product' || c === 'inventory') return 'inventory';
	if (c === 'contract' || c === 'mou') return 'contract';
	if (c === 'company-goodwill') return 'goodwill';
	if (c === 'skills') return 'skill';
	return 'other';
}

const perMonth = (/** @type {string} */ f) => (f === 'Quarterly' ? 3 : f === 'Yearly' || f === 'Annually' ? 12 : 1);

/**
 * What a mirror start would hold, from the book you are signed in to.
 * @param {import('../assets.js').Book} [book]
 */
export function mirrorFrom(book = currentBook()) {
	const orgsAll = /** @type {Record<string, any>} */ (book.orgs ?? {});
	// Your own organizations: not people's (Person Orgs) and not outside ones.
	const own = Object.entries(orgsAll).filter(([, o]) => !o?.person && !o?.outside);
	const ids = new Set(own.map(([id]) => id));
	const rows = activeAssets(book);
	let cash = 0;
	/** @type {import('./engine.js').Asset[]} */
	const assets = [];
	for (const a of rows) {
		const v = Number(a.value ?? 0) || 0;
		if (isMoneyCategory(a.category)) {
			cash += v;
			continue;
		}
		if (a.covered) continue; // a part counted inside its whole
		const holder = holderOf(a.id, book);
		assets.push({
			id: `m-${a.id}`,
			name: a.name,
			kind: kindOf(a.category),
			worth: Math.round(v),
			start: Math.round(v),
			org: holder && ids.has(holder.id) ? `m-${holder.id}` : 'me'
		});
	}
	assets.sort((x, y) => y.worth - x.worth);
	const debts = liabilities(new Date(), book)
		.filter((l) => l.balance > 0)
		.map((l) => ({
			id: `m-${l.id}`,
			name: /** @type {any} */ (l).name || 'A loan',
			balance: Math.round(l.balance),
			payment: Math.round(l.payment / perMonth(l.frequency))
		}));
	const month = cashTotals(cashFor('month', new Date(), book));
	return {
		cash: Math.round(cash),
		inMonthly: Math.round(month.in),
		outMonthly: Math.round(month.out),
		assets: assets.slice(0, 16),
		debts,
		orgs: [
			{ id: 'me', name: 'Me', role: 'Me', manager: false, last: 0 },
			...own.slice(0, 8).map(([id, o]) => ({
				id: `m-${id}`,
				name: String(o?.name ?? 'Organization'),
				role: o?.isChief ? 'Holding' : 'Operating',
				manager: false,
				last: 0
			}))
		],
		coverage: 5,
		counts: { assets: rows.length, orgs: own.length }
	};
}
