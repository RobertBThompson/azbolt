/**
 * Home's own choices, kept outside the page so they survive the redraw
 * that follows every save (the layout redraws when records reload), and
 * moving to another screen and back (spec §02: preserve section and
 * drafts).
 *
 * Home is JOT, NOW and DASH, JOT first (Robert, 8 Dec 2026). `view` is
 * the one showing on a phone. `right` is the one beside JOT on a middle
 * width (NOW or DASH); on a wide screen all three show. `draft` is Throw
 * it's unsent text, also kept on the device per account so a restart does
 * not lose it. `composer` is the Throw it sheet any screen opens (the
 * round button, Ctrl+Shift+J). `jotShown` is true while Home's JOT is on
 * screen, where Throw it is already open and the round button is not
 * needed.
 */

/** @type {{ view: 'jot'|'now'|'dash', right: 'now'|'dash', draft: string, draftFor: string|null, composer: boolean, jotShown: boolean }} */
export const homeUi = $state({
	view: 'jot',
	right: 'now',
	draft: '',
	draftFor: null,
	composer: false,
	jotShown: false
});

/** @param {string} account */
const draftKey = (account) => `chief.throw.draft.v1:${account || 'sample'}`;

/** A draft left this long is thrown for you, once (spec §04). */
export const DRAFT_STALE_MS = 72 * 3600 * 1000;

/**
 * The draft for this account, read from the device once. A draft left
 * untouched for 72 hours is not put back in the box: it is returned
 * instead, for Throw it to throw into Update it, and cleared, so it moves
 * exactly once.
 * @param {string} account
 * @param {number} [now]
 * @returns {{ text: string, at: number }|null} a draft to move to Update it
 */
export function loadDraft(account, now = Date.now()) {
	if (homeUi.draftFor === account) return null;
	homeUi.draftFor = account;
	try {
		const text = localStorage.getItem(draftKey(account)) ?? '';
		const at = Number(localStorage.getItem(`${draftKey(account)}:at`) ?? 0);
		if (account && text.trim() && at && now - at > DRAFT_STALE_MS) {
			homeUi.draft = '';
			localStorage.removeItem(draftKey(account));
			localStorage.removeItem(`${draftKey(account)}:at`);
			return { text, at };
		}
		homeUi.draft = text;
	} catch {
		homeUi.draft = '';
	}
	return null;
}

let timer = /** @type {ReturnType<typeof setTimeout>|null} */ (null);
/** Keeps the draft on the device a moment after typing stops. @param {string} text */
export function keepDraft(text) {
	homeUi.draft = text;
	if (timer) clearTimeout(timer);
	timer = setTimeout(() => {
		const key = draftKey(homeUi.draftFor ?? '');
		try {
			if (text.trim()) {
				localStorage.setItem(key, text);
				localStorage.setItem(`${key}:at`, String(Date.now()));
			} else {
				localStorage.removeItem(key);
				localStorage.removeItem(`${key}:at`);
			}
		} catch {
			// fine
		}
	}, 300);
}
