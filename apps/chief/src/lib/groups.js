import { categoryName, isMoneyUnit } from './assets.js';

/**
 * Asset groups (wave 22, plan 7a): a whole that assets belong to for
 * browsing and reporting, across categories. "The Heart of Joseph" holds
 * its copyright, manuscript, goodwill and publishing right side by side.
 *
 * A group adds no value of its own and passes on no ownership. Its total
 * adds its members, each counted once: a member that is a part of another
 * member is counted through that whole, not beside it. Tokens and other
 * units are never added to money.
 */

/**
 * @param {string} groupId
 * @param {import('./assets.js').Book} book
 * @returns {string[]} member asset ids, held ones first by name
 */
export function groupMembers(groupId, book) {
	return Object.entries(book.assets ?? {})
		.filter(([, a]) => a.group === groupId)
		.sort(([, a], [, b]) => Number(Boolean(a.letGo)) - Number(Boolean(b.letGo)) || String(a.name).localeCompare(String(b.name)))
		.map(([id]) => id);
}

/**
 * A group's members by category, in the book's category order.
 * @param {string} groupId
 * @param {import('./assets.js').Book} book
 * @returns {{ id: string, name: string, assets: string[] }[]}
 */
export function groupByCategory(groupId, book) {
	/** @type {Map<string, string[]>} */
	const by = new Map();
	for (const id of groupMembers(groupId, book)) {
		const c = book.assets[id].category || 'other';
		by.set(c, [...(by.get(c) ?? []), id]);
	}
	const order = (book.categories ?? []).map((c) => c.id);
	return [...by.entries()]
		.sort(([a], [b]) => (order.indexOf(a) + 1 || 999) - (order.indexOf(b) + 1 || 999))
		.map(([id, assets]) => ({ id, name: categoryName(id, book), assets }));
}

/**
 * What the group adds up to in money, each member once.
 * @param {string} groupId
 * @param {import('./assets.js').Book} book
 * @returns {{ total: number, counted: number, unvalued: number, throughWhole: number, other: number }}
 */
export function groupTotal(groupId, book) {
	const ids = groupMembers(groupId, book);
	const inGroup = new Set(ids);
	let total = 0;
	let counted = 0;
	let unvalued = 0;
	let throughWhole = 0;
	let other = 0;
	for (const id of ids) {
		const a = book.assets[id];
		if (a.letGo) continue;
		if (a.parent && inGroup.has(a.parent)) {
			throughWhole += 1;
			continue;
		}
		if (!isMoneyUnit(a)) {
			other += 1;
			continue;
		}
		if (a.value === null || a.value === undefined) {
			unvalued += 1;
			continue;
		}
		total += a.value;
		counted += 1;
	}
	return { total, counted, unvalued, throughWhole, other };
}

/**
 * Groups with their member counts, by name.
 * @param {import('./assets.js').Book} book
 * @returns {{ id: string, name: string, kind: string, count: number }[]}
 */
export function groupList(book) {
	return Object.entries(book.groups ?? {})
		.map(([id, g]) => ({ id, name: g.name, kind: g.kind, count: groupMembers(id, book).length }))
		.sort((a, b) => a.name.localeCompare(b.name));
}
