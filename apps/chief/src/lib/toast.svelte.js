/**
 * One quiet line at the foot of the screen, one at a time (Homepage spec
 * §04, §3.4): "Captured." after a throw, or what just changed with an
 * Undo for five seconds. A new message replaces the old one rather than
 * stacking. It lives in the layout, so it survives moving between
 * screens within those seconds.
 *
 * Undo is a second, opposite change made at once, never a delayed write:
 * the first change has already been made by the time this shows.
 */

/** @type {{ text: string, undo: (() => Promise<unknown>|unknown)|null, id: number }} */
export const toast = $state({ text: '', undo: null, id: 0 });

let timer = /** @type {ReturnType<typeof setTimeout>|null} */ (null);

/**
 * @param {string} text
 * @param {{ undo?: () => Promise<unknown>|unknown, ms?: number }} [opt]
 */
export function say(text, opt = {}) {
	if (timer) clearTimeout(timer);
	toast.text = text;
	toast.undo = opt.undo ?? null;
	toast.id += 1;
	const mine = toast.id;
	timer = setTimeout(() => {
		if (toast.id === mine) dismiss();
	}, opt.ms ?? (opt.undo ? 5000 : 2500));
}

export function dismiss() {
	toast.text = '';
	toast.undo = null;
}

/** Runs the offered undo once, then clears the line. */
export async function undoNow() {
	const fn = toast.undo;
	dismiss();
	if (fn) await fn();
}
