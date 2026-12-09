/**
 * The Act gate. A boycott can be joined only when EVERY condition is met.
 *
 * There is no override argument, no flag, and no demo toggle: the only
 * input is the list of conditions, each evaluated from data. The mockup's
 * per-campaign `open` flag is deliberately never read.
 */

/**
 * @typedef {object} GateCondition
 * @property {string} id
 * @property {string} label
 * @property {boolean} met     Must be strictly true — truthy is not enough.
 * @property {string} [missing] What is still needed, in plain words.
 */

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
 * The mockup's two bars: evidence (checked sources) and people (joined).
 * @param {{ evidence: number, evidenceBar: number, joined: number, joinBar: number }} cp
 * @param {boolean} [youJoined]
 * @returns {GateCondition[]}
 */
export function campaignConditions(cp, youJoined = false) {
	const people = cp.joined + (youJoined ? 1 : 0);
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
 * Whether a campaign's gate is cleared. Your own join can never be what
 * opens a gate: the people bar is evaluated without it.
 * @param {{ evidence: number, evidenceBar: number, joined: number, joinBar: number }} cp
 */
export function campaignGate(cp) {
	return evaluateGate(campaignConditions(cp, false));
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
 * no-op; leaving is always allowed.
 * @param {Record<string, boolean>} joined
 * @param {number} index
 * @param {{ evidence: number, evidenceBar: number, joined: number, joinBar: number }[]} campaigns
 * @returns {Record<string, boolean>}
 */
export function toggleJoin(joined, index, campaigns) {
	const cp = campaigns[index];
	const key = String(index);
	const next = { ...joined };
	if (next[key]) {
		delete next[key];
		return next;
	}
	if (!cp || !campaignGate(cp).open) return joined;
	next[key] = true;
	return next;
}
