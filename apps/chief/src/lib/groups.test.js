import { describe, expect, it } from 'vitest';
import { assetHomeCards, groupByCategory, groupList, groupMembers, groupTotal } from './groups.js';

/** @returns {any} */
const book = () => ({
	categories: [
		{ id: 'copyright', name: 'Copyright' },
		{ id: 'manuscript', name: 'Manuscript' }
	],
	groups: { hoj: { name: 'The Heart of Joseph', kind: 'Book', notes: '' } },
	assets: {
		copy: { name: 'HOJ Copyright', category: 'copyright', value: 20000, group: 'hoj' },
		ms: { name: 'HOJ Manuscript', category: 'manuscript', value: 15000, group: 'hoj', parent: 'copy' },
		pub: { name: 'HOJ Publishing', category: 'license', value: null, group: 'hoj' },
		other: { name: 'Family car', category: 'vehicle', value: 9000 }
	}
});

describe('asset groups', () => {
	it('lists members and groups them by category', () => {
		const b = book();
		expect(groupMembers('hoj', b)).toEqual(['copy', 'ms', 'pub']);
		expect(groupByCategory('hoj', b).map((c) => c.id)).toEqual(['copyright', 'manuscript', 'license']);
		expect(groupList(b)).toEqual([{ id: 'hoj', name: 'The Heart of Joseph', kind: 'Book', count: 3 }]);
	});

	it('counts each member once: a part is counted through its whole', () => {
		const t = groupTotal('hoj', book());
		expect(t.total).toBe(20000);
		expect(t.throughWhole).toBe(1);
		expect(t.unvalued).toBe(1);
	});
});

describe('asset home cards', () => {
	it('puts Money first, then each group, then the rest, ranked with Done apart', () => {
		const b = book();
		b.assets.cash = { name: 'Checking', category: 'money', value: 100 };
		b.assets.old = { name: 'Old car', category: 'vehicle', value: 1, stage: 'done' };
		/** @type {Record<string, string>} */
		const st = { pub: 'soon', old: 'done' };
		const cards = assetHomeCards(Object.keys(b.assets), b, (id) => st[id] ?? 'now', (c) => c === 'money');
		expect(cards.map((c) => c.key)).toEqual(['money', 'hoj', 'none']);
		expect(cards[1].open).toEqual(['copy', 'ms', 'pub']);
		expect(cards[2].open).toEqual(['other']);
		expect(cards[2].done).toEqual(['old']);
		expect(cards[2].name).toBe('Not in a group');
	});
});
