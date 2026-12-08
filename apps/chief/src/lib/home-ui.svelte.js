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

/** The draft for this account, read from the device once. @param {string} account */
export function loadDraft(account) {
	if (homeUi.draftFor === account) return;
	homeUi.draftFor = account;
	try {
		homeUi.draft = localStorage.getItem(draftKey(account)) ?? '';
	} catch {
		homeUi.draft = '';
	}
}

let timer = /** @type {ReturnType<typeof setTimeout>|null} */ (null);
/** Keeps the draft on the device a moment after typing stops. @param {string} text */
export function keepDraft(text) {
	homeUi.draft = text;
	if (timer) clearTimeout(timer);
	timer = setTimeout(() => {
		try {
			if (text.trim()) localStorage.setItem(draftKey(homeUi.draftFor ?? ''), text);
			else localStorage.removeItem(draftKey(homeUi.draftFor ?? ''));
		} catch {
			// fine
		}
	}, 300);
}
