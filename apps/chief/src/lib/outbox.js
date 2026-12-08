/**
 * Throws that could not reach the server yet (Homepage spec §04: capture
 * never depends on the network). Each waits on this device, under the
 * account that threw it, until it is sent once.
 *
 * Every throw gets its record id here, before it is sent, so sending it
 * again after a lost answer finds the one already saved rather than
 * making a second (the server refuses a repeated id). Nothing in it is
 * ever rewritten: the words go up exactly as they were typed.
 */

/** @typedef {{ id: string, text: string, at: string }} Waiting */

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

/**
 * A record id in the server's own form: 15 lowercase letters and digits.
 * @param {() => number} [rand]
 */
export function newRecordId(rand = Math.random) {
	let id = '';
	for (let i = 0; i < 15; i++) id += ALPHABET[Math.floor(rand() * ALPHABET.length)];
	return id;
}

/** @param {string} account */
const keyFor = (account) => `chief.outbox.v1:${account}`;

/**
 * The throws waiting on this device for an account.
 * @param {string} account
 * @returns {Waiting[]}
 */
export function waiting(account) {
	if (!account) return [];
	try {
		const list = JSON.parse(localStorage.getItem(keyFor(account)) ?? '[]');
		return Array.isArray(list) ? list.filter((w) => w && typeof w.id === 'string' && typeof w.text === 'string') : [];
	} catch {
		return [];
	}
}

/** @param {string} account @param {Waiting[]} list */
function keep(account, list) {
	try {
		if (list.length) localStorage.setItem(keyFor(account), JSON.stringify(list));
		else localStorage.removeItem(keyFor(account));
	} catch {
		// A device that cannot store has nothing to keep.
	}
}

/** @param {string} account @param {Waiting} w */
export function hold(account, w) {
	keep(account, [...waiting(account).filter((x) => x.id !== w.id), w]);
}

/** @param {string} account @param {string} id */
export function release(account, id) {
	keep(account, waiting(account).filter((x) => x.id !== id));
}

/**
 * Whether an error is the network, not the server saying no: nothing came
 * back at all.
 * @param {any} e
 */
export const isNetwork = (e) => (e?.status === 0 && !e?.isAbort) || (typeof navigator !== 'undefined' && navigator.onLine === false);

/**
 * Whether the server refused because the row is already there (its id, or
 * another field that must be unique): the throw reached it before and the
 * answer was lost, or another device got there first.
 * @param {any} e
 */
export const alreadySaved = (e) =>
	e?.status === 400 &&
	Object.values(e?.response?.data ?? {}).some((/** @type {any} */ f) => f?.code === 'validation_not_unique');
