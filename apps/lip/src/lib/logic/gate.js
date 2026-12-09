/**
 * The Act gate. A boycott can be JOINED only when EVERY condition is met.
 *
 * There is no override argument, no flag, and no demo toggle: the only
 * input is the list of conditions, each evaluated from data. The mockup's
 * per-campaign `open` flag is deliberately never read.
 *
 * Pledge vs join (Robert, 2026-12-09): a PLEDGE is available before the
 * gate opens. It is non-binding and is not joining, but it counts toward
 * the people bar, so pledges can help the gate open. Joining stays closed
 * until both bars are met, and a pledge never turns into a join by itself.
 */

/**
 * @typedef {object} GateCondition
 * @property {string} id
 * @property {string} label
 * @property {boolean} met     Must be strictly true — truthy is not enough.
 * @property {string} [missing] What is still needed, in plain words.
 */

/** @typedef {{ evidence: number, evidenceBar: number, joined: number, joinBar: number }} CampaignBars */

/**
 * @param {GateCondition[]} conditions
 * @returns {{ open: boolean, unmet: GateCondition[] }}
 */
export function evaluateGate(conditions) {
	const unmet = conditions.filter((c) => c.met !== true);
	// An empty condition list is a closed gate, never a vacuous "all met".
	return { open: conditions.length > 0 && unmet.length === 0, unmet };
}

/**
 * How many of "you" are on the people bar. A pledge and a join by the same
 * person count once, never twice.
 * @param {boolean} youPledged
 * @param {boolean} youJoined
 */
export function yourPeople(youPledged, youJoined) {
	return youPledged === true || youJoined === true ? 1 : 0;
}

/**
 * The mockup's two bars: evidence (checked sources) and people
 * (everyone counted, including pledges).
 * @param {CampaignBars} cp
 * @param {boolean} [youPledged]
 * @param {boolean} [youJoined]
 * @returns {GateCondition[]}
 */
export function campaignConditions(cp, youPledged = false, youJoined = false) {
	const people = cp.joined + yourPeople(youPledged, youJoined);
	const evShort = Math.max(0, cp.evidenceBar - cp.evidence);
	const pplShort = Math.max(0, cp.joinBar - people);
	return [
		{
			id: 'evidence',
			label: 'Evidence bar',
			met: cp.evidence >= cp.evidenceBar,
			missing: evShort + ' checked evidence source' + (evShort === 1 ? '' : 's')
		},
		{
			id: 'people',
			label: 'People bar',
			met: people >= cp.joinBar,
			missing: pplShort + ' more people'
		}
	];
}

/**
 * Whether a campaign's gate is cleared.
 *
 * Your pledge counts toward the people bar. Your join does not: joining is
 * only possible once the gate is open, so it can never be what opens it,
 * and leaving a boycott can never close it again.
 * @param {CampaignBars} cp
 * @param {boolean} [youPledged]
 */
export function campaignGate(cp, youPledged = false) {
	return evaluateGate(campaignConditions(cp, youPledged, false));
}

/**
 * The four trigger conditions from the Path Forward (Phase 4 Boycott
 * Detail): Severity, Verified Instances, Attribution Confidence,
 * Cooling-off. Thresholds are a Phase 3 methodology decision, so they are
 * passed in rather than invented here.
 * @param {{ severity: number, verifiedInstances: number, attributionConfidence: number, coolingOffEndsAt: number }} b
 * @param {{ severity: number, verifiedInstances: number, attributionConfidence: number }} t
 * @param {number} now  ms timestamp
 * @returns {GateCondition[]}
 */
export function triggerConditions(b, t, now) {
	return [
		{ id: 'severity', label: 'Severity', met: b.severity >= t.severity },
		{ id: 'instances', label: 'Verified instances', met: b.verifiedInstances >= t.verifiedInstances },
		{ id: 'attribution', label: 'Attribution confidence', met: b.attributionConfidence >= t.attributionConfidence },
		{ id: 'cooling', label: 'Cooling-off', met: now >= b.coolingOffEndsAt }
	];
}

/**
 * Toggle your participation. Joining a campaign whose gate is closed is a
 * no-op (the gate includes your pledge). Leaving is always allowed.
 * @param {Record<string, boolean>} joined
 * @param {number} index
 * @param {CampaignBars[]} campaigns
 * @param {Record<string, boolean>} [pledged]
 * @returns {Record<string, boolean>}
 */
export function toggleJoin(joined, index, campaigns, pledged = {}) {
	const cp = campaigns[index];
	const key = String(index);
	const next = { ...joined };
	if (next[key]) {
		delete next[key];
		return next;
	}
	if (!cp || !campaignGate(cp, pledged[key] === true).open) return joined;
	next[key] = true;
	return next;
}

/**
 * Toggle your pledge. Pledging is allowed while the gate is closed — that
 * is its purpose — and never joins. Withdrawing a pledge is refused if it
 * would close a gate you have already joined through, so a join can never
 * be left standing on a closed gate.
 * @param {Record<string, boolean>} pledged
 * @param {number} index
 * @param {CampaignBars[]} campaigns
 * @param {Record<string, boolean>} [joined]
 * @returns {Record<string, boolean>}
 */
export function togglePledge(pledged, index, campaigns, joined = {}) {
	const cp = campaigns[index];
	const key = String(index);
	if (!cp) return pledged;
	const next = { ...pledged };
	if (next[key]) {
		if (joined[key] === true && !campaignGate(cp, false).open) return pledged;
		delete next[key];
		return next;
	}
	next[key] = true;
	return next;
}

/**
 * Re-validate stored participation on load. Drops joins whose gate is
 * closed even counting your pledge, and drops pledges that are unknown
 * campaigns. A stored pledge never creates a join.
 * @param {Record<string, unknown>} pledged
 * @param {Record<string, unknown>} joined
 * @param {CampaignBars[]} campaigns
 */
export function revalidateAct(pledged, joined, campaigns) {
	/** @type {Record<string, boolean>} */
	const p = {};
	/** @type {Record<string, boolean>} */
	const j = {};
	for (const k of Object.keys(pledged ?? {})) {
		const i = Number(k);
		if (pledged[k] === true && Number.isInteger(i) && campaigns[i]) p[k] = true;
	}
	for (const k of Object.keys(joined ?? {})) {
		const i = Number(k);
		const cp = Number.isInteger(i) ? campaigns[i] : undefined;
		if (joined[k] === true && cp && campaignGate(cp, p[k] === true).open) j[k] = true;
	}
	return { pledged: p, joined: j };
}
