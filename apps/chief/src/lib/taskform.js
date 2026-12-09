/**
 * The edit form on a task's page: which fields have been changed, and how
 * a change that arrives from elsewhere is folded in without losing them.
 *
 * The page used to copy the stored task over every field whenever the task
 * changed. Saving one field (or marking the task done, or an Effect save)
 * changed the task, so everything else typed but not yet saved was wiped.
 * The form now remembers the stored values it last showed (the base). A
 * field that differs from its base is an unsaved edit and is kept; every
 * other field follows the stored task.
 */

/**
 * @typedef {{
 *   name: string, due: string, effort: string, impact: string,
 *   asset: string, repeat: string, miss: string
 * }} TaskForm
 */

/** @type {(keyof TaskForm)[]} */
export const FORM_KEYS = ['name', 'due', 'effort', 'impact', 'asset', 'repeat', 'miss'];

/**
 * A stored due date as the YYYY-MM-DD a date input holds.
 * @param {Date|string|null|undefined} d
 */
export function dueISO(d) {
	if (!d) return '';
	if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
	if (d instanceof Date && !Number.isNaN(d.getTime()))
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
	return '';
}

/**
 * The form a stored task fills in.
 * @param {{ name?: string, due?: Date|string|null, effort?: string, impact?: string, asset?: string|null, repeat?: string, miss?: number|null }} task
 * @returns {TaskForm}
 */
export function formOf(task) {
	return {
		name: task.name ?? '',
		due: dueISO(task.due),
		effort: task.effort || '',
		impact: task.impact || '',
		asset: task.asset || '',
		repeat: task.repeat || '',
		miss: task.miss ? String(Math.abs(task.miss)) : ''
	};
}

/**
 * The fields that differ from what the stored task showed. With no base
 * yet (the form has not been filled once) nothing is dirty.
 * @param {TaskForm} form
 * @param {TaskForm|null} base
 * @returns {(keyof TaskForm)[]}
 */
export function dirtyKeys(form, base) {
	if (!base) return [];
	return FORM_KEYS.filter((k) => form[k] !== base[k]);
}

/**
 * The task changed (a save, a move, a refresh). Fields the person has
 * edited keep their edit; the rest take the new stored value.
 * @param {TaskForm} form what is on screen now
 * @param {TaskForm|null} base what the stored task showed last time
 * @param {TaskForm} next what the stored task shows now
 * @returns {TaskForm}
 */
export function reconcile(form, base, next) {
	if (!base) return { ...next };
	const out = { ...next };
	for (const k of FORM_KEYS) if (form[k] !== base[k]) out[k] = form[k];
	return out;
}

/**
 * The task to save: the stored one with only the edited fields changed.
 * Null when there is nothing to save or an edit is not valid yet (an empty
 * name, a miss that is not a number).
 * @template {Record<string, any>} T
 * @param {T} task the stored task
 * @param {TaskForm} form
 * @param {(keyof TaskForm)[]} dirty
 * @param {number|null} missNum the miss as a number, NaN when it is not one
 * @returns {T|null}
 */
export function taskPatch(task, form, dirty, missNum) {
	if (!dirty.length) return null;
	const has = (/** @type {keyof TaskForm} */ k) => dirty.includes(k);
	/** @type {Record<string, any>} */
	const next = { ...task };
	if (has('name')) {
		const name = form.name.trim();
		if (!name) return null;
		next.name = name;
	}
	if (has('due')) {
		next.due = form.due
			? new Date(Number(form.due.slice(0, 4)), Number(form.due.slice(5, 7)) - 1, Number(form.due.slice(8, 10)))
			: null;
		next.when = form.due ? 'Due ' + form.due : 'No date yet';
	}
	if (has('effort')) next.effort = form.effort;
	if (has('impact')) next.impact = form.impact;
	if (has('asset')) next.asset = form.asset || null;
	if (has('repeat') || has('miss')) {
		if (Number.isNaN(missNum)) return null;
		next.repeat = form.repeat;
		next.repeatSpawned = form.repeat === task.repeat ? task.repeatSpawned : false;
		next.miss = form.repeat && missNum ? -Math.abs(missNum) : null;
	}
	return /** @type {T} */ (next);
}
