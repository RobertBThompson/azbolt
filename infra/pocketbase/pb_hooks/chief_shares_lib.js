/**
 * The 100% check and the circular organization-ownership check behind
 * chief_shares.pb.js (decisions 25, 31 and 35). Not a hook file itself
 * (no .pb.js), so PocketBase only runs it when a handler loads it.
 *
 * The app's forms run the same loop check in cycles.js; keep the two
 * in step.
 */

/** Today at midnight UTC, as PocketBase stores a day. */
function today() {
	const d = new Date();
	const pad = (n) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} 00:00:00.000Z`;
}

/** A stored day still to come, or none: the link still holds. */
function holds(ended, now) {
	return !ended || String(ended).slice(0, 10) > now.slice(0, 10);
}

/**
 * @param {any} e the request event
 * @param {string} id
 */
function orgName(e, id) {
	try {
		const rec = e.app.findRecordById('organizations', id);
		const name = rec ? rec.getString('name') : '';
		return name || id;
	} catch (err) {
		return id;
	}
}

/**
 * A sentence that names the organizations in the loop.
 * Same wording as cycles.js loopMessage.
 * @param {string[]} path
 * @param {Record<string, string>} names
 */
function loopMessage(path, names, role) {
	const label = (id) => (names && names[id]) || id;
	const of = role === 'Control' ? ' of control' : '';
	if (!path.length) return `This would close a loop${of}.`;
	if (path.length === 1) return `An organization cannot ${role === 'Control' ? 'control' : 'own'} itself (${label(path[0])}).`;
	return `This would close a loop${of}: ${path.map(label).join(' → ')}.`;
}

/**
 * If adding Owner from `from` to `to` would close a loop, the path that
 * names it (starting and ending at `from`). Null when the link is fine.
 * Same walk as cycles.js ownershipLoop.
 * @param {string} from
 * @param {string} to
 * @param {{ id?: string, from: string, to: string }[]} edges
 * @param {string} [excludeId]
 * @returns {string[]|null}
 */
function ownershipLoop(from, to, edges, excludeId) {
	if (!from || !to) return null;
	if (from === to) return [from];
	const adj = {};
	for (const e of edges) {
		if (excludeId && e.id && e.id === excludeId) continue;
		if (!e.from || !e.to || e.from === e.to) continue;
		if (!adj[e.from]) adj[e.from] = [];
		adj[e.from].push(e.to);
	}
	const prev = {};
	const seen = {};
	seen[to] = true;
	const q = [to];
	while (q.length) {
		const cur = q.shift();
		if (cur === from) {
			const tail = [];
			let step = from;
			while (step !== to) {
				tail.push(step);
				step = prev[step];
				if (!step) break;
			}
			tail.push(to);
			tail.reverse();
			return [from].concat(tail);
		}
		const nexts = adj[cur] || [];
		for (let i = 0; i < nexts.length; i++) {
			const n = nexts[i];
			if (seen[n]) continue;
			seen[n] = true;
			prev[n] = cur;
			q.push(n);
		}
	}
	return null;
}

/**
 * An organization cannot hold itself (any role). Ownership and control are
 * separate chains (wave 13): an open Owner link cannot close a loop of
 * Owner links, and an open Control link cannot close a loop of Control
 * links, counting links whose end date is still to come.
 * @param {any} e
 * @param {boolean} update
 */
function checkOrgCycle(e, update) {
	const r = e.record;
	const from = r.getString('from_org');
	const to = r.getString('to_org');
	if (!from || !to) return;
	if (from === to) {
		const msg = loopMessage([from], { [from]: orgName(e, from) });
		throw new BadRequestError(msg, { to_org: new ValidationError('chief_org_cycle', msg) });
	}
	const now = today();
	// Manager is the old name for Control (wave 14). Guarantor and Member
	// links cannot close a loop.
	const raw = r.getString('role');
	const role = raw === 'Manager' ? 'Control' : raw;
	if ((role !== 'Owner' && role !== 'Control') || !holds(r.getString('ended'), now)) return;
	const owner = r.getString('owner');
	if (!owner) return;
	const others = e.app.findRecordsByFilter(
		'org_links',
		`owner = {:owner} && ` + (role === 'Control' ? `(role = 'Control' || role = 'Manager')` : `role = 'Owner'`) + ` && (ended = '' || ended > {:now})` + (update ? ' && id != {:id}' : ''),
		'',
		0,
		0,
		{ owner: owner, now: now.slice(0, 10) + ' 23:59:59.999Z', id: r.id }
	);
	const edges = [];
	for (const o of others) {
		edges.push({
			id: o.id,
			from: o.getString('from_org'),
			to: o.getString('to_org')
		});
	}
	const path = ownershipLoop(from, to, edges, update ? r.id : '');
	if (!path) return;
	const names = {};
	for (let i = 0; i < path.length; i++) {
		const id = path[i];
		if (!names[id]) names[id] = orgName(e, id);
	}
	const msg = loopMessage(path, names, role);
	throw new BadRequestError(msg, { to_org: new ValidationError('chief_org_cycle', msg) });
}

/**
 * How many units a held organization or asset is divided into.
 * @param {any} e
 * @param {string} collection organizations or assets
 * @param {string} id
 */
function totalOf(e, collection, id) {
	try {
		const rec = e.app.findRecordById(collection, id);
		const n = rec ? rec.getInt('stake_units') : 0;
		return n > 0 ? n : 10000;
	} catch (err) {
		return 10000;
	}
}

/**
 * @param {any} e the request event
 * @param {string} collection asset_links or org_links
 * @param {string} field the owned end: to_asset or to_org
 * @param {boolean} update
 */
function check(e, collection, field, update) {
	if (collection === 'org_links') checkOrgCycle(e, update);
	const r = e.record;
	const now = today();
	if (r.getString('role') !== 'Owner' || !holds(r.getString('ended'), now)) return;
	const target = r.getString(field);
	// Units are counted out of what the held side is divided into
	// (stake_units, wave 13), or 10,000 when that is not set.
	const TOTAL = totalOf(e, collection === 'org_links' ? 'organizations' : 'assets', target);
	const others = e.app.findRecordsByFilter(
		collection,
		`${field} = {:target} && role = 'Owner' && (ended = '' || ended > {:now})` + (update ? ' && id != {:id}' : ''),
		'',
		0,
		0,
		{ target: target, now: now.slice(0, 10) + ' 23:59:59.999Z', id: r.id }
	);
	let held = 0;
	for (const o of others) held += o.getInt('units');
	const units = r.getInt('units');
	if (held + units > TOTAL) {
		const left = Math.max(0, TOTAL - held);
		const what = collection === 'org_links' ? 'organization' : 'asset';
		const who = update ? 'The other owners' : 'The owners';
		const msg =
			TOTAL === 10000
				? `${who} of this ${what} already hold ${held / 100}%; at most ${left / 100}% is left.`
				: `${who} of this ${what} already hold ${held} of ${TOTAL}; at most ${left} is left.`;
		throw new BadRequestError(msg, { units: new ValidationError('chief_units_total', msg) });
	}
}

module.exports = { check };
