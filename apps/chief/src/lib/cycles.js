/**
 * Circular organization ownership (A holds B, B holds A, or a longer
 * loop). Only open Owner links count, including a link whose end date is
 * still to come. An organization holding itself is the shortest loop.
 *
 * The PocketBase hook in chief_shares_lib.js runs the same check; keep
 * the two in step.
 */


/**
 * A link still holds when it has no end date, or one still to come.
 * From its end date on it holds nothing (decision 31).
 * @param {string|Date|null|undefined} ended
 * @param {Date} [now]
 */
export function dayOpen(ended, now = new Date()) {
	if (ended == null || ended === '') return true;
	/** @type {Date|null} */
	let end = null;
	if (ended instanceof Date && !Number.isNaN(ended.getTime())) {
		end = new Date(ended.getFullYear(), ended.getMonth(), ended.getDate());
	} else {
		const s = String(ended).slice(0, 10);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return true;
		const [y, m, d] = s.split('-').map(Number);
		end = new Date(y, m - 1, d);
	}
	const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	return end.getTime() > t.getTime();
}

/**
 * Open links of one kind between organizations, as edges. Ownership
 * (Owner) and control (Control) are separate chains (wave 13): each is
 * checked for loops on its own.
 * @param {{ orgShares?: { role?: string, owner?: string, owned?: string, ended?: string|Date|null, rowId?: string|null, id?: string }[] }} book
 * @param {'Owner'|'Control'} [role]
 * @returns {{ id?: string, from: string, to: string }[]}
 */
export function openOwnerOrgEdges(book, role = 'Owner') {
	return (book?.orgShares ?? [])
		.filter((l) => l.role === role && l.owner && l.owned && dayOpen(l.ended))
		.map((l) => ({ id: l.rowId ?? l.id, from: String(l.owner), to: String(l.owned) }));
}

/**
 * If adding Owner from `from` to `to` would close a loop, the path that
 * names it (starting and ending at `from`). Null when the link is fine.
 * `excludeId` is the link being edited, so it does not count against itself.
 *
 * @param {string} from
 * @param {string} to
 * @param {{ id?: string, from: string, to: string }[]} edges
 * @param {string} [excludeId]
 * @returns {string[]|null}
 */
export function ownershipLoop(from, to, edges, excludeId) {
	if (!from || !to) return null;
	if (from === to) return [from];
	/** @type {Record<string, string[]>} */
	const adj = {};
	for (const e of edges) {
		if (excludeId && e.id && e.id === excludeId) continue;
		if (!e.from || !e.to || e.from === e.to) continue;
		(adj[e.from] ??= []).push(e.to);
	}
	// Can `to` already reach `from`? Then from → to closes the loop.
	/** @type {Record<string, string>} */
	const prev = {};
	const seen = new Set([to]);
	const q = [to];
	while (q.length) {
		const cur = q.shift();
		if (!cur) break;
		if (cur === from) {
			/** @type {string[]} */
			const tail = [];
			let step = from;
			while (step !== to) {
				tail.push(step);
				step = prev[step];
			}
			tail.push(to);
			tail.reverse();
			return [from, ...tail];
		}
		for (const n of adj[cur] ?? []) {
			if (seen.has(n)) continue;
			seen.add(n);
			prev[n] = cur;
			q.push(n);
		}
	}
	return null;
}

/**
 * A sentence that names the organizations in the loop.
 * @param {string[]} path
 * @param {Record<string, string>} [names]
 * @param {string} [role] Owner or Control
 */
export function loopMessage(path, names = {}, role = 'Owner') {
	/** @param {string} id */
	const label = (id) => names[id] || id;
	const of = role === 'Control' ? ' of control' : '';
	if (!path.length) return `This would close a loop${of}.`;
	if (path.length === 1) return `An organization cannot ${role === 'Control' ? 'control' : 'own'} itself (${label(path[0])}).`;
	return `This would close a loop${of}: ${path.map(label).join(' → ')}.`;
}

/**
 * Convenience for the forms: the message if this Owner link is not allowed,
 * or '' if it is.
 * @param {string} from
 * @param {string} to
 * @param {{ orgShares?: any[], orgs?: Record<string, { name?: string }> }} book
 * @param {string} [excludeId]
 * @param {'Owner'|'Control'} [role]
 */
export function orgLoopMessage(from, to, book, excludeId, role = 'Owner') {
	const path = ownershipLoop(from, to, openOwnerOrgEdges(book, role), excludeId);
	if (!path) return '';
	/** @type {Record<string, string>} */
	const names = {};
	for (const [id, o] of Object.entries(book.orgs ?? {})) {
		if (o?.name) names[id] = o.name;
	}
	return loopMessage(path, names, role);
}
