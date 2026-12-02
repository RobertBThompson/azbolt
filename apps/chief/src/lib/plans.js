/**
 * Business plans (Robert, "UX Levels", 2 Dec 2026).
 *
 * "Business Plans are my mind mapping out the sphere and its future." A
 * plan belongs to a sphere, and is for a household, a career, a calling
 * or a hobby as much as a business. It grows by level:
 *
 * 1. No plan is needed. A sphere is enough.
 * 2. "A business plan in two points": a title, and a short purpose or a
 *    couple of notes. That is the whole of it at this level.
 * 3. The usual sections, written out: still writing, in the plan.
 * 4. "When I look at a paragraph in the business plan, at some point I
 *    will want to push that to an endeavor or create an asset which will
 *    begin to get acted upon." What is pushed goes to an organization in
 *    the sphere, never to the sphere itself, and points back at the plan.
 *
 * SWOT, 2 / 5 / 10 year growth, financing and projections stay hidden
 * until the Chief builds that far out; they are not here yet.
 */

/**
 * @typedef {{
 *   id: string, sphere: string, title: string, purpose: string,
 *   summary: string, does: string, runs: string, ownership: string,
 *   operations: string, goals: string, created: string
 * }} Plan
 * @typedef {'summary'|'does'|'runs'|'ownership'|'operations'|'goals'} SectionKey
 */

/**
 * The usual sections, in the order a plan is read, each with the
 * question it answers, so an empty one says what to write.
 * @type {{ key: SectionKey, heading: string, asks: string }[]}
 */
export const PLAN_SECTIONS = [
	{ key: 'summary', heading: 'Summary', asks: 'The plan in a few lines: where this is going.' },
	{
		key: 'does',
		heading: 'What it does',
		asks: 'What it makes, serves or looks after, and for whom.'
	},
	{ key: 'runs', heading: 'Who runs it', asks: 'Who leads it, who helps, and who decides.' },
	{ key: 'ownership', heading: 'Ownership', asks: 'Who owns it, and in what shares.' },
	{ key: 'operations', heading: 'Operations', asks: 'How the work gets done, week to week.' },
	{ key: 'goals', heading: 'Near-term goals', asks: 'What should be true this year.' }
];

/**
 * The paragraphs of a section: split at blank lines, so each can be
 * pushed on its own. A single line break stays inside its paragraph.
 * @param {string} text
 */
export const paragraphs = (text) =>
	text
		.split(/\n\s*\n/)
		.map((p) => p.trim())
		.filter(Boolean);

/**
 * A name for what a paragraph is pushed to: its first sentence, cut at a
 * word to fit, without a closing full stop.
 * @param {string} paragraph
 * @param {number} [max]
 */
export function nameFrom(paragraph, max = 80) {
	const flat = paragraph.replace(/\s+/g, ' ').trim();
	const first = (flat.match(/^.+?[.!?](?=\s|$)/)?.[0] ?? flat).replace(/[.!?]+$/, '');
	if (first.length <= max) return first;
	const cut = first.slice(0, max - 1);
	return `${cut.slice(0, cut.lastIndexOf(' ') > 20 ? cut.lastIndexOf(' ') : cut.length)}…`;
}

/**
 * The sections with something written in them, in reading order.
 * @param {Plan} plan
 */
export const written = (plan) => PLAN_SECTIONS.filter((s) => plan[s.key].trim() !== '');

/**
 * How far a plan has grown: 2 in two points, 3 with sections written.
 * Level 4 is what it has pushed, which the plan does not hold.
 * @param {Plan} plan
 */
export const planLevel = (plan) => (written(plan).length ? 3 : 2);

/**
 * The line under a plan's name: its purpose, or how far it is written.
 * @param {Plan} plan
 */
export function planLine(plan) {
	const n = written(plan).length;
	const parts = [plan.purpose.replace(/\s+/g, ' ').trim()];
	if (n) parts.push(`${n} of ${PLAN_SECTIONS.length} sections written`);
	return parts.filter(Boolean).join(' · ') || 'In two points: a purpose still to write';
}
