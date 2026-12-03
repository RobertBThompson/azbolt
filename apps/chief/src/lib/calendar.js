/**
 * The Work calendar, built from the account's own records: tasks,
 * milestones, tied money payments and income, liability schedules that
 * are not already a cash payment, and money accounts due for a balance
 * review. Everyday untied cash is left out (decision 32). Schedules
 * follow decision 15: a due day the month does not have falls on its
 * last day.
 */
import { assetOf, assetSpheres, dueDates, dueIn, isHeld, money, orgSpheres } from './assets.js';
import { assetView, orgView } from './reach.js';
import { viewTaskSpheres } from './tasks.js';
import { accountIn, accountOut, cadenceDays, isMoneyCategory, isPaymentTied, moneyFreshness, paymentKindLabel, paymentKindOf } from './money.js';

/** @param {Date} d */
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * @typedef {{
 *   id: string, date: Date, title: string, meta: string,
 *   href: string, kind: 'task'|'milestone'|'payment'|'income'|'liability'|'balance'|'rescore',
 *   org?: string|null, spheres: string[]
 * }} CalItem
 */

const KINDS = {
	task: 'Task',
	milestone: 'Milestone',
	payment: 'Payment',
	income: 'Coming in',
	liability: 'Loan payment',
	balance: 'Update balance',
	rescore: 'Re-score'
};

/** @param {string} kind */
export function kindLabel(kind) {
	return KINDS[/** @type {keyof typeof KINDS} */ (kind)] ?? kind;
}

/**
 * The first instant of the week that contains `day`, Sunday first.
 * @param {Date} day
 */
export function startOfWeek(day) {
	const d = startOfDay(day);
	d.setDate(d.getDate() - d.getDay());
	return d;
}

/**
 * The first day of the month that contains `day`.
 * @param {Date} day
 */
export function startOfMonth(day) {
	const d = startOfDay(day);
	d.setDate(1);
	return d;
}

/**
 * The last day of the month that contains `day`.
 * @param {Date} day
 */
export function endOfMonth(day) {
	return new Date(day.getFullYear(), day.getMonth() + 1, 0);
}

/**
 * The visible range for a Day, Week or Month view.
 * @param {'day'|'week'|'month'} view
 * @param {Date} cursor
 * @returns {{ from: Date, to: Date }}
 */
export function viewRange(view, cursor) {
	const day = startOfDay(cursor);
	if (view === 'week') {
		const from = startOfWeek(day);
		const to = new Date(from);
		to.setDate(to.getDate() + 6);
		return { from, to };
	}
	if (view === 'month') {
		return { from: startOfMonth(day), to: endOfMonth(day) };
	}
	return { from: day, to: day };
}

/**
 * A task's calendar day, when one can be read from a stored due date
 * or from the "When" wording.
 * @param {{ due?: Date|string|null, when?: string|null }} task
 * @param {Date} [now]
 * @returns {Date|null}
 */
export function parseTaskDate(task, now = new Date()) {
	if (task?.due) {
		const due = task.due instanceof Date ? task.due : parseLooseDate(String(task.due), now);
		if (due) return startOfDay(due);
	}
	return parseLooseDate(String(task?.when ?? ''), now);
}

/**
 * @param {string} text
 * @param {Date} now
 * @returns {Date|null}
 */
export function parseLooseDate(text, now = new Date()) {
	const raw = text.trim();
	if (!raw || /^no date/i.test(raw)) return null;
	const head = raw.split('·')[0].trim();
	const lower = head.toLowerCase();
	const today = startOfDay(now);
	if (lower === 'today') return today;
	if (lower === 'tomorrow') return new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
	if (lower === 'yesterday') return new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
	const due = head.match(/^due\s+(.+)/i);
	const candidate = due ? due[1].trim() : head;
	const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(candidate);
	if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
	const ms = Date.parse(candidate);
	if (!Number.isNaN(ms)) {
		const d = new Date(ms);
		return new Date(d.getFullYear(), d.getMonth(), d.getDate());
	}
	return null;
}

/**
 * Landing days for a repeating payment in [from, to], decision 15.
 * @param {{ day?: number, frequency?: string, every?: number, from?: Date|string|null }} r
 * @param {Date} from
 * @param {Date} to
 * @returns {Date[]}
 */
export function scheduleDates(r, from, to) {
	const lo = startOfDay(from);
	const hi = startOfDay(to);
	const day = Number(r.day) || (r.from instanceof Date ? r.from.getDate() : 1);
	if (r.frequency === 'Once') {
		const start = r.from instanceof Date ? startOfDay(r.from) : parseLooseDate(String(r.from ?? ''), lo);
		return start && start >= lo && start <= hi ? [start] : [];
	}
	const step =
		typeof r.every === 'number' && r.every > 0
			? r.every
			: r.frequency === 'Quarterly'
				? 3
				: r.frequency === 'Yearly'
					? 12
					: 1;
	const origin = r.from instanceof Date ? startOfDay(r.from) : lo;
	const behind = (lo.getFullYear() - origin.getFullYear()) * 12 + (lo.getMonth() - origin.getMonth());
	let k = Math.max(0, Math.floor(behind / step) - 1);
	/** @type {Date[]} */
	const out = [];
	for (let i = 0; i < 240; i++, k++) {
		const d = dueIn(origin.getFullYear(), origin.getMonth() + k * step, day);
		if (d < origin) continue;
		if (d > hi) break;
		if (d >= lo) out.push(d);
	}
	return out;
}

/**
 * When a money account should next have its balance reviewed, or null
 * when there is no cadence. Already due (or never valued) is today.
 * @param {{ value?: number|null, valuedDaysAgo?: number|null, reviewCadence?: string|null }} asset
 * @param {Date} [now]
 * @returns {Date|null}
 */
export function nextBalanceDue(asset, now = new Date()) {
	const limit = cadenceDays(asset?.reviewCadence);
	if (limit == null) return null;
	const today = startOfDay(now);
	if (typeof asset?.value !== 'number' || !Number.isFinite(asset.value)) return today;
	const days = typeof asset.valuedDaysAgo === 'number' ? Math.max(0, asset.valuedDaysAgo) : 0;
	const left = limit - days;
	if (left <= 0) return today;
	return new Date(today.getFullYear(), today.getMonth(), today.getDate() + left);
}

/**
 * Calendar items in [from, to] from the book and the work records.
 * @param {{
 *   book?: any, work?: { tasks?: Record<string, any>, endeavors?: Record<string, any>, milestones?: Record<string, any> },
 *   from: Date, to: Date, now?: Date
 * }} opts
 * @returns {CalItem[]}
 */
export function calendarItems({ book, work, from, to, now = new Date() }) {
	const b = book ?? { orgs: {}, assets: {}, recurring: [], liabilities: {}, orgShares: [] };
	/** @type {CalItem[]} */
	const items = [];
	const lo = startOfDay(from);
	const hi = startOfDay(to);

	/** @param {string|null|undefined} org */
	const orgName = (org) => (org && b.orgs?.[org]?.name) || '';
	/** @param {string|null|undefined} org */
	// What a sphere reaches (step 5) needs a whole book; a bare one reads
	// each organization's own spheres.
	const whole = Boolean(/** @type {any} */ (b).assetLinks && /** @type {any} */ (b).orgLinks);
	/** @param {string|null|undefined} org */
	const spheresOfOrg = (org) => (!org ? [] : whole ? orgView(org, /** @type {any} */ (b)) : orgSpheres(org, b));

	const tasks = work?.tasks ?? {};
	for (const [id, t] of Object.entries(tasks)) {
		if (!t || t.state === 'done') continue;
		const date = parseTaskDate(t, now);
		if (!date || date < lo || date > hi) continue;
		items.push({
			id: `task:${id}`,
			date,
			title: t.name,
			meta: [t.when, t.who, orgName(t.org)].filter(Boolean).join(' · '),
			href: `/work/tasks/${id}`,
			kind: 'task',
			org: t.org ?? null,
			spheres: whole ? viewTaskSpheres(t, work?.endeavors ?? {}, /** @type {any} */ (b)) : spheresOfOrg(t.org)
		});
	}

	const endeavors = work?.endeavors ?? {};
	for (const [id, m] of Object.entries(work?.milestones ?? {})) {
		if (!m || m.done) continue;
		const date = parseTaskDate({ due: m.due, when: m.due }, now);
		if (!date || date < lo || date > hi) continue;
		const e = endeavors[m.endeavor];
		items.push({
			id: `milestone:${id}`,
			date,
			title: m.title,
			meta: [e?.name, orgName(e?.org)].filter(Boolean).join(' · '),
			href: m.endeavor ? `/work/endeavors/${m.endeavor}` : '/work/endeavors',
			kind: 'milestone',
			org: e?.org ?? null,
			spheres: spheresOfOrg(e?.org)
		});
	}

	const covered = new Set();
	for (const r of b.recurring ?? []) {
		if (!isPaymentTied(r)) continue;
		const dates = scheduleDates(r, lo, hi);
		if (!dates.length) continue;
		const kind = paymentKindOf(r) === 'income' ? 'income' : 'payment';
		const accountId = kind === 'income' ? accountIn(r) : accountOut(r);
		const account = accountId ? assetOf(accountId, b)?.name : '';
		if (r.liability) covered.add(r.liability);
		for (const date of dates) {
			items.push({
				id: `cash:${r.id ?? r.label}:${isoDay(date)}`,
				date,
				title: `${r.label} · ${money(r.amount)}`,
				meta: [r.frequency ?? 'Monthly', paymentKindLabel(paymentKindOf(r)), account, orgName(r.org)]
					.filter(Boolean)
					.join(' · '),
				href: accountId ? `/records/money/accounts/${accountId}` : '/records/money/payments',
				kind,
				org: r.org ?? null,
				spheres: spheresOfOrg(r.org)
			});
		}
	}

	for (const r of b.oneOff ?? []) {
		if (!isPaymentTied(r)) continue;
		const date = r.date instanceof Date ? startOfDay(r.date) : parseLooseDate(String(r.date ?? r.on ?? r.when ?? ''), now);
		if (!date || date < lo || date > hi) continue;
		const kind = paymentKindOf(r) === 'income' ? 'income' : 'payment';
		const accountId = kind === 'income' ? accountIn(r) : accountOut(r);
		const account = accountId ? assetOf(accountId, b)?.name : '';
		if (r.liability) covered.add(r.liability);
		items.push({
			id: `cash:${r.id ?? r.label}:${isoDay(date)}`,
			date,
			title: `${r.label} · ${money(r.amount)}`,
			meta: [paymentKindLabel(paymentKindOf(r)), account, orgName(r.org)].filter(Boolean).join(' · '),
			href: accountId ? `/records/money/accounts/${accountId}` : '/records/money/payments',
			kind,
			org: r.org ?? null,
			spheres: spheresOfOrg(r.org)
		});
	}

	for (const [id, l] of Object.entries(b.liabilities ?? {})) {
		if (covered.has(id)) continue;
		for (const date of dueDates(l, lo, hi, now)) {
			items.push({
				id: `liability:${id}:${isoDay(date)}`,
				date,
				title: `${l.name} · ${money(l.payment)}`,
				meta: [l.frequency, orgName(l.borrower)].filter(Boolean).join(' · '),
				href: `/records/money/liabilities/${id}`,
				kind: 'liability',
				org: l.borrower ?? null,
				spheres: spheresOfOrg(l.borrower)
			});
		}
	}

	for (const [id, a] of Object.entries(b.assets ?? {})) {
		if (!a || !isHeld(a) || !isMoneyCategory(a.category)) continue;
		const date = nextBalanceDue(a, now);
		if (!date || date < lo || date > hi) continue;
		const fresh = moneyFreshness(a);
		items.push({
			id: `balance:${id}`,
			date,
			title: `Update ${a.name}`,
			meta: fresh.line,
			href: `/records/money/accounts/${id}`,
			kind: 'balance',
			org: null,
			spheres: whole ? assetView(id, /** @type {any} */ (b)) : assetSpheres(id, b)
		});
	}

	// A token (or other non-money) asset with a re-score reminder (wave 16).
	for (const [id, a] of Object.entries(b.assets ?? {})) {
		if (!a || !isHeld(a) || isMoneyCategory(a.category) || !a.unit || a.unit === 'usd' || !a.reviewCadence) continue;
		const date = nextBalanceDue(a, now);
		if (!date || date < lo || date > hi) continue;
		const days = typeof a.valuedDaysAgo === 'number' ? a.valuedDaysAgo : null;
		items.push({
			id: `rescore:${id}`,
			date,
			title: `Re-score ${a.name}`,
			meta: days === null ? 'Not scored yet' : days === 0 ? 'Scored today' : days === 1 ? 'Scored 1 day ago' : `Scored ${days} days ago`,
			href: `/records/assets/${id}/valuation`,
			kind: 'rescore',
			org: null,
			spheres: whole ? assetView(id, /** @type {any} */ (b)) : assetSpheres(id, b)
		});
	}

	return items.sort((x, y) => x.date.getTime() - y.date.getTime() || x.title.localeCompare(y.title));
}

/**
 * Group items by YYYY-MM-DD.
 * @param {CalItem[]} items
 * @returns {{ key: string, date: Date, items: CalItem[] }[]}
 */
export function groupByDay(items) {
	/** @type {Map<string, { key: string, date: Date, items: CalItem[] }>} */
	const map = new Map();
	for (const item of items) {
		const key = isoDay(item.date);
		const g = map.get(key) ?? { key, date: startOfDay(item.date), items: [] };
		g.items.push(item);
		map.set(key, g);
	}
	return [...map.values()].sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** @param {Date} d */
export function isoDay(d) {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

/**
 * Days of the month grid, including leading/trailing days of the week.
 * @param {Date} cursor
 * @returns {{ date: Date, inMonth: boolean }[]}
 */
export function monthGrid(cursor) {
	const start = startOfWeek(startOfMonth(cursor));
	const last = endOfMonth(cursor);
	const end = startOfWeek(last);
	end.setDate(end.getDate() + 6);
	/** @type {{ date: Date, inMonth: boolean }[]} */
	const days = [];
	for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
		const date = startOfDay(d);
		days.push({ date, inMonth: date.getMonth() === cursor.getMonth() });
	}
	return days;
}

