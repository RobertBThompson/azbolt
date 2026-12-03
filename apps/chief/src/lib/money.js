/**
 * Money is a fixed asset category (decision 32): bank accounts, savings,
 * brokerage cash and crypto wallets. The category cannot be deleted or
 * renamed. A money asset's value is its latest balance, entered as a
 * dated valuation — not a running total of everyday transactions.
 *
 * Chief is the budget side (decision 33). Every payment answers three
 * questions: which money account it is paid from (or lands in), what
 * kind it is (loan, bill, insurance, upkeep, or income), and what it is
 * for. Untied cash entries are older data and are left alone.
 */

/** The one system category. Older "Cash account" and "Savings account"
 * slugs are the same category, kept so existing rows still show here. */
export const MONEY_CATEGORY = 'money';

export const MONEY_ALIASES = ['money', 'cash-account', 'savings-account'];

/** @param {string|null|undefined} category */
export function isMoneyCategory(category) {
	return MONEY_ALIASES.includes(String(category ?? ''));
}

/**
 * @param {{ category?: string }|null|undefined} asset
 */
export function isMoneyAsset(asset) {
	return Boolean(asset && isMoneyCategory(asset.category));
}

/** @type {{ value: string, label: string }[]} */
export const MONEY_KINDS = [
	{ value: 'bank', label: 'Bank' },
	{ value: 'savings', label: 'Savings' },
	{ value: 'brokerage', label: 'Brokerage' },
	{ value: 'crypto_wallet', label: 'Crypto wallet' },
	{ value: 'cash', label: 'Cash' }
];

/** @type {Record<string, string>} */
export const MONEY_KIND_LABEL = Object.fromEntries(MONEY_KINDS.map((k) => [k.value, k.label]));

/** @type {{ value: string, label: string, days: number }[]} */
export const REVIEW_CADENCES = [
	{ value: 'daily', label: 'Daily', days: 1 },
	{ value: 'weekly', label: 'Weekly', days: 7 },
	{ value: 'monthly', label: 'Monthly', days: 30 }
];

/** @param {string|null|undefined} cadence @returns {number|null} */
export function cadenceDays(cadence) {
	const hit = REVIEW_CADENCES.find((c) => c.value === cadence);
	return hit ? hit.days : null;
}

/**
 * How stale a money account's balance is, given the Chief's review
 * cadence. No cadence means the age is shown, but it is never "due".
 *
 * @param {{ value?: number|null, valuedDaysAgo?: number|null, reviewCadence?: string|null }} asset
 * @returns {{ days: number|null, due: boolean, line: string }}
 */
export function moneyFreshness(asset) {
	if (typeof asset?.value !== 'number' || !Number.isFinite(asset.value)) {
		return { days: null, due: true, line: 'Needs a balance' };
	}
	const days = typeof asset.valuedDaysAgo === 'number' ? Math.max(0, asset.valuedDaysAgo) : 0;
	const limit = cadenceDays(asset.reviewCadence);
	const due = limit !== null && days >= limit;
	const age = days === 0 ? 'updated today' : days === 1 ? '1 day old' : `${days} days old`;
	if (due) return { days, due: true, line: `Due for update · balance is ${age}` };
	return { days, due: false, line: days === 0 ? 'Balance updated today' : `Balance is ${age}` };
}

/** @typedef {'loan'|'bill'|'insurance'|'upkeep'|'income'} PaymentKind */

/** @type {{ value: PaymentKind, label: string, dir: 'in'|'out' }[]} */
export const PAYMENT_KINDS = [
	{ value: 'loan', label: 'Loan payment', dir: 'out' },
	{ value: 'bill', label: 'Bill', dir: 'out' },
	{ value: 'insurance', label: 'Insurance', dir: 'out' },
	{ value: 'upkeep', label: 'Upkeep', dir: 'out' },
	{ value: 'income', label: 'Coming in', dir: 'in' }
];

/** @type {Record<string, string>} */
export const PAYMENT_KIND_LABEL = Object.fromEntries(PAYMENT_KINDS.map((k) => [k.value, k.label]));

/** @param {string|null|undefined} kind */
export function paymentKindLabel(kind) {
	return PAYMENT_KIND_LABEL[String(kind ?? '')] ?? '';
}

/** @param {string|null|undefined} kind */
export function isIncomeKind(kind) {
	return kind === 'income';
}

/**
 * The kind stored on a payment, or inferred from older rows that predate
 * payment_kind: incoming cash is income; a liability tie is a loan
 * payment; anything else with a tie is left untyped.
 *
 * @param {any} p
 * @returns {string}
 */
export function paymentKindOf(p) {
	const stored = String(p?.paymentKind || p?.payment_kind || '');
	if (stored) return stored;
	if (p?.inward || ['Cash In', 'Cash Receivable', 'Cash Projected'].includes(String(p?.type ?? ''))) {
		return 'income';
	}
	if (p?.liability) return 'loan';
	return '';
}

/**
 * A budget item is complete enough to show: income needs the account it
 * lands in; a loan payment needs the liability; a bill needs a payee or
 * the owning org; insurance and upkeep need the asset they are for.
 * Older rows without a kind still count if they name an asset or a
 * liability (decision 32).
 *
 * @param {any} p
 */
export function isPaymentTied(p) {
	const kind = paymentKindOf(p);
	if (kind === 'income') return Boolean(accountIn(p));
	if (kind === 'loan') return Boolean(p?.liability);
	if (kind === 'bill') return Boolean(p?.payeeOrg || p?.payee_org || p?.org);
	if (kind === 'insurance' || kind === 'upkeep') return Boolean(p?.asset);
	return Boolean(p?.asset || p?.liability);
}

/** @param {any} p */
export function accountOut(p) {
	return p?.fromAccount || p?.from_account || '';
}

/** @param {any} p */
export function accountIn(p) {
	return p?.toAccount || p?.to_account || (paymentKindOf(p) === 'income' ? accountOut(p) : '') || '';
}

/**
 * The monthly figure of a repeating amount (decision 15). A one-off is
 * not a monthly cost, so it is 0 here.
 *
 * @param {number} amount
 * @param {string|null|undefined} frequency
 * @param {number|null|undefined} [every] months between landings
 */
export function monthlyAmount(amount, frequency, every) {
	if (!Number.isFinite(amount) || amount === 0) return 0;
	if (frequency === 'Once') return 0;
	const months =
		typeof every === 'number' && every > 0
			? every
			: frequency === 'Quarterly'
				? 3
				: frequency === 'Yearly'
					? 12
					: 1;
	return amount / months;
}

/**
 * Kind label, or an empty string when none is set.
 * @param {string|null|undefined} kind
 */
export function kindLabel(kind) {
	return MONEY_KIND_LABEL[String(kind ?? '')] ?? '';
}

/**
 * @typedef {{
 *   out: { loan: number, bill: number, insurance: number, upkeep: number, other: number, total: number },
 *   incoming: number,
 *   net: number
 * }} AccountFlow
 *   `net` is incoming minus outgoing: positive means the account is
 *   ahead, on paper, each month.
 */

const EMPTY_FLOW = () => ({
	out: { loan: 0, bill: 0, insurance: 0, upkeep: 0, other: 0, total: 0 },
	incoming: 0,
	net: 0
});

/**
 * Monthly budget flow for one money account, from the book's recurring
 * (and repeating) payments. One-offs do not count. Liability schedules
 * that already have a cash payment are not added again.
 *
 * @param {string} accountId
 * @param {{ recurring?: any[], oneOff?: any[] }} [book]
 * @returns {AccountFlow}
 */
export function accountFlow(accountId, book = { recurring: [], oneOff: [] }) {
	const flow = EMPTY_FLOW();
	if (!accountId) return flow;
	for (const r of book.recurring ?? []) {
		const monthly = monthlyAmount(r.amount, r.frequency ?? 'Monthly', r.every);
		if (!monthly) continue;
		if (!isPaymentTied(r)) continue;
		const kind = paymentKindOf(r);
		if (kind === 'income' && accountIn(r) === accountId) {
			flow.incoming += monthly;
			continue;
		}
		if (kind !== 'income' && accountOut(r) === accountId) {
			addOut(flow, kind, monthly);
		}
	}
	flow.out.total = flow.out.loan + flow.out.bill + flow.out.insurance + flow.out.upkeep + flow.out.other;
	flow.net = flow.incoming - flow.out.total;
	return flow;
}

/** @param {AccountFlow} flow @param {string} kind @param {number} n */
function addOut(flow, kind, n) {
	if (kind === 'loan') flow.out.loan += n;
	else if (kind === 'bill') flow.out.bill += n;
	else if (kind === 'insurance') flow.out.insurance += n;
	else if (kind === 'upkeep') flow.out.upkeep += n;
	else flow.out.other += n;
}

/**
 * Projected monthly net outflow by organization: tied payments out,
 * minus income in, plus liability schedules not already represented as
 * a cash payment (decision 33). A negative value means income exceeds
 * those payments for that organization.
 *
 * @param {{ recurring?: any[], liabilities?: Record<string, { borrower: string, payment: number, frequency: string }> }} book
 * @returns {Map<string, number>}
 */
export function tiedNetByOrg(book) {
	/** @type {Map<string, number>} */
	const map = new Map();
	/** @param {string} org @param {number} n */
	const add = (org, n) => {
		if (!org || !n) return;
		map.set(org, (map.get(org) ?? 0) + n);
	};
	const covered = new Set();
	for (const r of book.recurring ?? []) {
		if (!isPaymentTied(r)) continue;
		const monthly = monthlyAmount(r.amount, r.frequency ?? 'Monthly', r.every);
		if (paymentKindOf(r) === 'income') {
			add(r.org, -monthly);
			continue;
		}
		if (r.liability) covered.add(r.liability);
		add(r.org, monthly);
	}
	for (const [id, l] of Object.entries(book.liabilities ?? {})) {
		if (covered.has(id)) continue;
		add(l.borrower, monthlyAmount(l.payment, l.frequency));
	}
	return map;
}
