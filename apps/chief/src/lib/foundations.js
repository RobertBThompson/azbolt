/**
 * Foundations every Chief account has (decision 38): at least one Money
 * account that cannot be deleted or moved to Done while it is the last
 * one still held. The PocketBase hook in chief_foundations_lib.js keeps
 * the same rule; keep the two in step. (Decision 37, a "Build <Sphere>"
 * endeavor for each sphere, was retired in wave 16: an endeavor belongs
 * to an organization, and a task that needs one gets a default on its
 * organization. `buildEndeavorName` stays only to recognise old ones.)
 */

import { isMoneyCategory } from './money.js';

export const MAIN_MONEY_NAME = 'Main account';
export const LAST_MONEY_MESSAGE = 'You need to keep at least one Money account.';

/**
 * A sphere's name as it should appear in "Build <Sphere>". All-caps
 * starter names ("FAMILY") become "Family".
 * @param {string} name
 */
export function displaySphereName(name) {
	const n = String(name ?? '').trim();
	if (!n) return 'Sphere';
	if (n.toUpperCase() === n) {
		return n.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
	}
	return n;
}

/**
 * @param {string} name the sphere's own name
 */
export function buildEndeavorName(name) {
	return `Build ${displaySphereName(name)}`;
}

/**
 * @param {{ letGo?: boolean, stage?: string|null, category?: string }} a
 */
export function isHeldMoneyAsset(a) {
	if (!isMoneyCategory(a.category)) return false;
	if (a.letGo) return false;
	const stage = a.stage || 'now';
	return stage !== 'done';
}

/**
 * Held Money accounts in a book, other than `exceptId` when given.
 * @param {import('./assets.js').Book} book
 * @param {string} [exceptId]
 */
export function heldMoneyAssets(book, exceptId) {
	return Object.entries(book.assets).filter(
		([id, a]) => id !== exceptId && isHeldMoneyAsset(a)
	);
}

/**
 * @param {string} id
 * @param {import('./assets.js').Book} book
 */
export function isLastMoneyAccount(id, book) {
	const a = book.assets[id];
	if (!a || !isHeldMoneyAsset(a)) return false;
	return heldMoneyAssets(book, id).length === 0;
}

/**
 * Whether a change (delete, Done, or leaving Money) would leave the
 * account with no Money account.
 * @param {{
 *   id: string,
 *   deleting?: boolean,
 *   stage?: string|null,
 *   category?: string|null
 * }} next
 * @param {import('./assets.js').Book} book
 */
export function wouldLeaveNoMoney(next, book) {
	const a = book.assets[next.id];
	if (!a || !isHeldMoneyAsset(a)) return false;
	if (heldMoneyAssets(book, next.id).length) return false;
	if (next.deleting) return true;
	const category = next.category != null ? next.category : a.category;
	const stage = next.stage != null ? next.stage : a.stage || 'now';
	const stillHeld = isMoneyCategory(category) && stage !== 'done' && !a.letGo;
	return !stillHeld;
}

/**
 * The organization floating assets and endeavors go to: the Chief
 * organization, or the first one, so nothing is left floating.
 * @param {{ chief?: string, orgs?: Record<string, any> }} book
 */
export function holdingOrgId(book) {
	if (book?.chief && book.orgs?.[book.chief]) return book.chief;
	const ids = Object.keys(book?.orgs ?? {});
	return ids[0] ?? '';
}

