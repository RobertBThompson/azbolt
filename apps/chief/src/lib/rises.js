/**
 * Rises and credit (stakes and sight, step 5).
 *
 * A task can say what it adds to the asset it works on: +1 token to
 * Household Goodwill, or +$100 to anything not counted. When the task is
 * done the rise waits for the Chief's OK, "because a chore can be marked
 * done without being done", unless the asset is set to rise when done.
 * Once added, the new value is the asset's, so it goes to the asset's
 * owners by their shares, and the value is logged with the task and who
 * did it.
 *
 * The rise is worked out when it is added, from the asset's value then,
 * so two chores done before either is confirmed both count.
 *
 * An asset with no value yet cannot rise by dollars: "$100 more than
 * unknown" is still unknown. Its rise waits until it has a value. A
 * counted asset can always rise: its count is known.
 */
import { countLine, isRated, rateLine, worthOf } from './counts.js';

/**
 * @typedef {{ asset: string, gain: number, gainCount?: number }} RiseTask
 * @typedef {{ value: number|null, countUnit?: string, rate?: number|null,
 *             count?: number|null, riseWhenDone?: boolean }} RiseAsset
 * @typedef {{ amount: number, added: number, count: number|null, unit: string }} Rise
 *   the asset's new value, what the task added, and the new count if it
 *   is counted
 */

/**
 * Whether a task says it adds anything to its asset.
 * @param {RiseTask} t
 * @param {RiseAsset|null|undefined} a
 */
export function adds(t, a) {
	if (!t.asset || !a) return false;
	return isRated(a) ? (t.gainCount ?? 0) > 0 : t.gain > 0;
}

/**
 * What the task adds, as people read it: "+1 token ($100)", "+$250".
 * @param {RiseTask} t
 * @param {RiseAsset} a
 */
export function addsLine(t, a) {
	if (isRated(a)) {
		const n = t.gainCount ?? 0;
		return `+${countLine(n, a.countUnit ?? '')} (${dollars(worthOf(n, a.rate ?? 0))})`;
	}
	return `+${dollars(t.gain)}`;
}

/**
 * The rise the task would make now, or why it cannot yet.
 * @param {RiseTask} t
 * @param {RiseAsset} a
 * @returns {Rise | { problem: string }}
 */
export function riseOf(t, a) {
	if (isRated(a)) {
		const rate = a.rate ?? 0;
		const was = a.count ?? 0;
		const count = was + (t.gainCount ?? 0);
		const before = a.value ?? worthOf(was, rate);
		const amount = worthOf(count, rate);
		return { amount, added: amount - before, count, unit: a.countUnit ?? '' };
	}
	if (a.value === null)
		return { problem: 'It has no value yet. Give it one, and then the rise can be added to it.' };
	return { amount: a.value + t.gain, added: t.gain, count: null, unit: '' };
}

/**
 * Where a rise stands the moment its task is marked done: added at once
 * when the asset rises when done and the rise can be worked out, waiting
 * for the OK otherwise, and nothing when the task adds nothing.
 * @param {RiseTask} t
 * @param {RiseAsset|null|undefined} a
 * @returns {''|'Waiting'|'Added'}
 */
export function onDone(t, a) {
	if (!a || !adds(t, a)) return '';
	return a.riseWhenDone && !('problem' in riseOf(t, a)) ? 'Added' : 'Waiting';
}

/**
 * What a rise says on the task once it is done.
 * @param {string} rise
 * @param {string} assetName
 */
export function riseState(rise, assetName) {
	if (rise === 'Waiting') return `Waiting for your OK on ${assetName}`;
	if (rise === 'Added') return `Added to ${assetName}`;
	if (rise === 'Declined') return `Not added to ${assetName}`;
	return '';
}

/** A rate line for the task's form. @param {RiseAsset} a */
export const rateFor = (a) => (isRated(a) ? rateLine(a.rate ?? 0, a.countUnit ?? '') : '');

/** @param {number} cents */
function dollars(cents) {
	const whole = Math.round(cents) % 100 === 0;
	return `$${(cents / 100).toLocaleString('en-US', {
		minimumFractionDigits: whole ? 0 : 2,
		maximumFractionDigits: 2
	})}`;
}
