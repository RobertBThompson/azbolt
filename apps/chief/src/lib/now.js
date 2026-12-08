/**
 * NOW: live work (Robert, 8 Dec 2026).
 *
 * NOW is not a list of records. It is what is being worked on: every
 * task at Now, gathered under the subject it is about — the asset it works
 * on, the person it is with, or the organization it is for. A subject
 * with no Now work has no place here ("assets and task and organization
 * tied together is a great indicator of priority"), so a hundred idle
 * organizations never crowd it.
 *
 * Each subject says what is going on and what can be done: its Now tasks
 * (with whatever else each is tied to), who or what it belongs to, and
 * the Chief's own actions (done, + task, call). Subjects whose work ties
 * an asset, a person and an organization together come first, then the
 * ones due soonest, then the busiest.
 *
 * FRONT is the Chief's own five: subjects pinned to the top. A pinned
 * subject stays in FRONT even with no Now work, so it is never forgotten.
 * Pins are kept as marks (now-marks.svelte.js); the records are not
 * touched by them.
 *
 * Under a sphere focus, work in spheres with no overlap steps out of the
 * way (focus.js). Pure: everything it reads is passed in.
 */
import { categoryName } from './assets.js';
import { holderOf } from './asset-board.js';
import { stateOf, viewTaskSpheres, waitingLine } from './tasks.js';
import { weightOf } from './focus.js';

/** How many subjects FRONT holds. Fixed (spec §3.3). */
export const FRONT_MAX = 5;

/** @typedef {'person'|'org'|'asset'|'self'} Kind */

/** A subject's key in marks and on screen. @param {string} kind @param {string} id */
export const keyOf = (kind, id) => `${kind}:${id}`;

/**
 * @typedef {{ tone: 'alert'|'warm'|'cool', text: string }} Badge
 * @typedef {{
 *   id: string, name: string, due: Date|null, badge: Badge|null,
 *   with: string[], tied: boolean, waiting: string
 * }} Work
 *   One Now task as it shows under its subject. `with` names what else it
 *   is tied to. `tied` says it joins two or more subjects.
 * @typedef {{
 *   key: string, kind: Kind, id: string, name: string, href: string,
 *   line: string, phone: string, email: string, tasks: Work[],
 *   score: number, weight: number, pinned: number
 * }} Subject
 */

const DAY = 86_400_000;
/** @param {unknown} v */
const asDate = (v) => {
	if (!v) return null;
	const d = v instanceof Date ? v : new Date(String(v));
	return Number.isNaN(d.getTime()) ? null : d;
};
/** Midnight of a day, local. @param {Date} d */
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/**
 * One badge at most, in the spec's order: overdue or due soon, then a
 * long time in Now (age only after seven days, and never when there is a
 * due date). Colour is never the only signal: the words say it.
 * @param {Date|null} due @param {number|null} since @param {Date} now
 * @returns {Badge|null}
 */
export function badgeFor(due, since, now) {
	if (due) {
		const days = Math.round((dayStart(due).getTime() - dayStart(now).getTime()) / DAY);
		if (days < 0) return { tone: 'alert', text: days === -1 ? 'Overdue since yesterday' : `Overdue ${-days} days` };
		if (days === 0) return { tone: 'warm', text: 'Due today' };
		if (days === 1) return { tone: 'warm', text: 'Due tomorrow' };
		return null;
	}
	if (typeof since === 'number' && since >= 7) {
		const weeks = Math.floor(since / 7);
		return { tone: 'cool', text: since >= 14 ? `${weeks} weeks in Now` : '1 week in Now' };
	}
	return null;
}

/**
 * Live work, gathered under its subjects.
 * @param {{
 *   tasks: Record<string, import('./tasks.js').Task>,
 *   endeavors: Record<string, import('./tasks.js').Endeavor>,
 *   people: Record<string, { name: string, phone?: string, email?: string, role?: string, relationship?: string }>,
 *   book: import('./assets.js').Book,
 *   marks?: Record<string, Mark>,
 *   focus?: string,
 *   overlaps?: import('./focus.js').Overlap[],
 *   now?: Date
 * }} ctx
 */
export function nowWork({ tasks, endeavors, people, book, marks = {}, focus = 'all', overlaps = [], now = new Date() }) {
	const orgs = /** @type {Record<string, any>} */ (book?.orgs ?? {});
	const assets = /** @type {Record<string, any>} */ (book?.assets ?? {});
	const chief = book?.chief ?? '';
	const own = (/** @type {string|null|undefined} */ o) => !o || o === chief || orgs[o]?.isMe || orgs[o]?.isChief;
	/** The person an organization stands for, if it is a Person Org. @param {string|null|undefined} o */
	const personOf = (o) => (o && orgs[o]?.person && people?.[orgs[o].person] ? orgs[o].person : null);

	/** @type {Map<string, Subject>} */
	const subjects = new Map();
	/** @param {Kind} kind @param {string} id @returns {Subject|null} */
	const subject = (kind, id) => {
		const key = keyOf(kind, id);
		const had = subjects.get(key);
		if (had) return had;
		/** @type {Subject|null} */
		let s = null;
		const base = { key, kind, id, phone: '', email: '', tasks: [], score: 0, weight: 0, pinned: marks[key]?.front ?? 0 };
		if (kind === 'asset' && assets[id]) {
			const a = assets[id];
			const holder = holderOf(id, book)?.name ?? '';
			s = { ...base, name: a.name || 'Asset', href: `/records/assets/${id}`, line: [holder, categoryName(a.category, book)].filter(Boolean).join(' · ') };
		} else if (kind === 'person' && people?.[id]) {
			const p = people[id];
			s = {
				...base,
				name: p.name || 'Someone',
				href: `/people/${id}`,
				line: p.relationship || p.role || '',
				phone: p.phone ?? '',
				email: p.email ?? ''
			};
		} else if (kind === 'org' && orgs[id]) {
			const o = orgs[id];
			s = { ...base, name: o.name || 'Organization', href: `/organizations/${id}`, line: o.blurb || (o.outside ? 'Outside organization' : 'Organization') };
		} else if (kind === 'self') {
			s = { ...base, name: 'Your own', href: '/work', line: 'Tasks for you, tied to nothing else' };
		}
		if (s) subjects.set(key, s);
		return s;
	};

	let order = 0;
	/** @type {Map<string, number>} */
	const seq = new Map();
	for (const [id, t] of Object.entries(tasks ?? {})) {
		if (stateOf(t) !== 'now') continue;
		const weight = weightOf(viewTaskSpheres(t, endeavors ?? {}, book), focus, overlaps);
		if (weight <= 0) continue;
		const asset = t.asset && assets[t.asset] ? t.asset : null;
		const person = (t.person && people?.[t.person] ? t.person : null) ?? personOf(t.org) ?? personOf(t.doneBy);
		const org = [t.org, t.doneBy].find((o) => o && orgs[o] && !own(o) && !orgs[o].person) ?? null;
		const primary = asset ? subject('asset', asset) : person ? subject('person', person) : org ? subject('org', org) : subject('self', 'me');
		if (!primary) continue;
		const names = [
			asset ? assets[asset].name : null,
			person ? people[person].name : null,
			org ? orgs[org].name : null
		].filter((n) => n && n !== primary.name);
		const due = asDate(t.due);
		const badge = badgeFor(due, null, now);
		const tied = [asset, person, org].filter(Boolean).length >= 2;
		primary.tasks.push({ id, name: t.name || 'Task', due, badge, with: /** @type {string[]} */ (names), tied, waiting: waitingLine(t) });
		primary.weight = Math.max(primary.weight, weight);
		primary.score += 1 + (tied ? 3 : 0) + (badge?.tone === 'alert' ? 6 : badge?.tone === 'warm' ? 4 : 0);
		seq.set(id, order++);
	}

	// A pinned subject stays in FRONT with or without Now work.
	for (const [key, m] of Object.entries(marks ?? {})) {
		if (!(m?.front > 0) || subjects.has(key)) continue;
		const [kind, id] = key.split(':');
		if (kind === 'person' || kind === 'org' || kind === 'asset') {
			const s = subject(/** @type {Kind} */ (kind), id);
			if (s) s.weight = 1;
		}
	}

	const rank = (/** @type {Work} */ w) => (w.badge?.tone === 'alert' ? 0 : w.badge?.tone === 'warm' ? 1 : w.tied ? 2 : 3);
	for (const s of subjects.values()) s.tasks.sort((a, b) => rank(a) - rank(b) || (seq.get(a.id) ?? 0) - (seq.get(b.id) ?? 0));

	const all = [...subjects.values()];
	const front = all
		.filter((s) => s.pinned > 0 && s.kind !== 'self')
		.sort((a, b) => a.pinned - b.pinned)
		.slice(0, FRONT_MAX);
	const inFront = new Set(front.map((s) => s.key));
	const rest = all
		.filter((s) => !inFront.has(s.key) && s.tasks.length)
		.sort((a, b) => b.weight - a.weight || b.score - a.score || a.name.localeCompare(b.name));
	return {
		front,
		rest,
		/** Now tasks in the focus. */
		tasks: all.reduce((n, s) => n + s.tasks.length, 0),
		/** Subjects with work, FRONT's included. */
		subjects: all.filter((s) => s.tasks.length).length
	};
}

/**
 * @typedef {{ front: number, reason: string, rank: number|null }} Mark
 *   `front` is the pin's place, 1 to 5 (0: not pinned).
 */

/**
 * Pinning to FRONT. With room, the record takes the next place. Full,
 * it needs one to replace (`replace`, a key in FRONT); without one, the
 * answer is `full` and nothing changes, so cancel leaves FRONT as it was.
 * Only pins on records still in NOW count (`live`), so a pin left on a
 * record moved out of Now elsewhere never holds a place.
 * @param {Record<string, Mark>} marks
 * @param {string} key
 * @param {Set<string>} live the keys of records in NOW
 * @param {string} [replace]
 * @returns {{ full: true } | { full: false, changes: Record<string, Partial<Mark>> }}
 */
export function pinChanges(marks, key, live, replace) {
	const pins = Object.entries(marks ?? {})
		.filter(([k, m]) => m.front > 0 && k !== key && live.has(k))
		.sort((a, b) => a[1].front - b[1].front);
	if (pins.length < FRONT_MAX) {
		const next = pins.length ? Math.max(...pins.map(([, m]) => m.front)) + 1 : 1;
		return { full: false, changes: { [key]: { front: next } } };
	}
	const out = pins.find(([k]) => k === replace);
	if (!out) return { full: true };
	return { full: false, changes: { [key]: { front: out[1].front }, [out[0]]: { front: 0 } } };
}

/**
 * Moving a pin one place earlier or later in FRONT: the two swap places.
 * @param {Record<string, Mark>} marks @param {string} key @param {-1|1} dir
 * @param {Set<string>} live the keys of records in NOW
 * @returns {Record<string, Partial<Mark>>|null}
 */
export function frontMove(marks, key, dir, live) {
	const pins = Object.entries(marks ?? {})
		.filter(([k, m]) => m.front > 0 && live.has(k))
		.sort((a, b) => a[1].front - b[1].front);
	const at = pins.findIndex(([k]) => k === key);
	const other = pins[at + dir];
	if (at < 0 || !other) return null;
	return { [key]: { front: other[1].front }, [other[0]]: { front: pins[at][1].front } };
}

/**
 * Pins left on records that are no longer in NOW (moved out of Now on
 * another screen): unpinning them keeps FRONT honest.
 * @param {Record<string, Mark>} marks @param {Set<string>} live
 * @returns {Record<string, Partial<Mark>>}
 */
export function stalePins(marks, live) {
	return Object.fromEntries(
		Object.entries(marks ?? {})
			.filter(([k, m]) => m.front > 0 && !live.has(k))
			.map(([k]) => [k, { front: 0 }])
	);
}
