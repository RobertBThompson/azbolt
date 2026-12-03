/**
 * Screens that are design prototypes with made-up content: voice capture,
 * the old placement review chain, Opportunities, the Documents check and
 * the mock Search. Someone signed in to their own records never sees
 * them; they get a plain "not built yet" instead (the root layout), and
 * the links to them are hidden. The sample (nobody signed in) still shows
 * them, marked as placeholders.
 */
export const PROTOTYPE_ROUTES = [
	'/jot/listening',
	'/jot/split',
	'/jot/review',
	'/jot/adjust',
	'/jot/approved',
	'/jot/unplaced',
	'/jot/clarify',
	'/jot/fix',
	'/opportunities',
	'/documents',
	'/search',
	'/work/calendar/open'
];

/**
 * Prototype screens under a record: an asset's Movement and its Evidence
 * record. They are made-up details, so a real asset never shows them.
 */
const PROTOTYPE_PATTERNS = [/^\/records\/assets\/[^/]+\/movement(\/|$)/, /^\/records\/assets\/[^/]+\/proof\/record(\/|$)/];

/**
 * True for a prototype screen or anything under one (/opportunities/x).
 * @param {string} path
 */
export function isPrototypeRoute(path) {
	const p = String(path || '').replace(/\/+$/, '') || '/';
	return PROTOTYPE_ROUTES.some((r) => p === r || p.startsWith(`${r}/`)) || PROTOTYPE_PATTERNS.some((re) => re.test(p));
}
