/**
 * Rises, as the screens carry them out (stakes and sight, step 5). The
 * working out is in rises.js; this reads the open book and work, and
 * writes.
 *
 * - Marking a task done adds its rise at once when its asset rises when
 *   done, or leaves it waiting for the Chief's OK.
 * - "Add it" on the asset adds a waiting rise; "Not this time" declines
 *   it. The task stays done either way.
 * - Reopening a task clears a rise still waiting or declined. A rise
 *   already added stays on the asset's history: it is deleted there, as
 *   any other value is, if it should not have counted.
 *
 * The work is credited to whoever did it: the task's doer, or you.
 */
import { ASSETS } from './assets.js';
import { reopenBook } from './book.svelte.js';
import { addRise, updateTask } from './pb.js';
import { onDone, riseOf } from './rises.js';
import { today } from './today.js';
import { work } from './work.svelte.js';

/** @typedef {import('./work.js').Task} Task */

/** Who did it: the task's doer, or your own organization. @param {Task} t */
export const doerIdOf = (t) => t.doneBy || work.orgs.find((o) => o.self)?.id || '';

/** @param {Task} t */
async function add(t) {
	const a = ASSETS[t.asset];
	if (!a) throw new Error('The asset it works on is not on file.');
	const rise = riseOf(t, a);
	if ('problem' in rise) throw new Error(rise.problem);
	await addRise(t, t.asset, rise, doerIdOf(t), today());
	await reopenBook();
}

/**
 * Just marked done: add the rise now, or leave it waiting.
 * @param {Task} t  the task as saved, done
 */
export async function settleRise(t) {
	if (t.rise === 'Added') return;
	const next = onDone(t, ASSETS[t.asset]);
	if (next === 'Added') await add(t);
	else if (next !== (t.rise || '')) await updateTask(t.id, { rise: next });
}

/** "Add it". @param {Task} t */
export const confirmRise = (t) => add(t);

/** "Not this time". @param {Task} t */
export const declineRise = (t) => updateTask(t.id, { rise: 'Declined' });

/**
 * The fields that go with reopening a done task: a rise still waiting
 * or declined is cleared; one added stays.
 * @param {Task} t
 * @returns {Partial<Task>}
 */
export const reopenFields = (t) =>
	t.rise === 'Waiting' || t.rise === 'Declined' ? { rise: '' } : {};
