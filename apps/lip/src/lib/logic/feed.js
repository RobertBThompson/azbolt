/** Home feed and Explore filtering, as the mockup does it. */

/**
 * @template {{ type: string, evidence: number, pressure: unknown }} E
 * @param {E[]} entities
 * @param {string} filter  'all' | 'trending' | 'Company' | 'pressure'
 * @param {number} [limit]
 * @returns {E[]}
 */
export function homeFeed(entities, filter, limit = 4) {
	let list = entities.slice();
	if (filter === 'Company') list = list.filter((e) => e.type === 'Company');
	if (filter === 'trending') list = list.sort((a, b) => b.evidence - a.evidence);
	if (filter === 'pressure') list = list.filter((e) => e.pressure);
	return list.slice(0, limit);
}

/**
 * @template {{ type: string, name: string, sub: string }} E
 * @param {E[]} entities
 * @param {string} type  'all' or an entity type
 * @param {string} search raw input; trimmed and lower-cased here
 * @returns {E[]}
 */
export function exploreList(entities, type, search) {
	const s = search.trim().toLowerCase();
	return entities.filter((e) => {
		if (type !== 'all' && e.type !== type) return false;
		if (s && (e.name + ' ' + e.sub).toLowerCase().indexOf(s) < 0) return false;
		return true;
	});
}
