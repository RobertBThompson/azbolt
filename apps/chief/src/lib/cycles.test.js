import { describe, expect, it } from 'vitest';
import { dayOpen, loopMessage, openOwnerOrgEdges, orgLoopMessage, ownershipLoop } from './cycles.js';

describe('ownership loops between organizations', () => {
	const edges = [
		{ id: 'ab', from: 'a', to: 'b' },
		{ id: 'bc', from: 'b', to: 'c' }
	];

	it('allows a new link that does not close a loop', () => {
		expect(ownershipLoop('x', 'a', edges)).toBeNull();
		expect(ownershipLoop('a', 'd', edges)).toBeNull();
	});

	it('names a two-organization loop', () => {
		expect(ownershipLoop('b', 'a', edges)).toEqual(['b', 'a', 'b']);
		expect(loopMessage(['b', 'a', 'b'], { a: 'Acme', b: 'Household' })).toBe(
			'This would close a loop: Household → Acme → Household.'
		);
	});

	it('names a longer loop', () => {
		expect(ownershipLoop('c', 'a', edges)).toEqual(['c', 'a', 'b', 'c']);
		expect(loopMessage(['c', 'a', 'b', 'c'], { a: 'A', b: 'B', c: 'C' })).toBe(
			'This would close a loop: C → A → B → C.'
		);
	});

	it('treats an organization holding itself as a loop', () => {
		expect(ownershipLoop('a', 'a', edges)).toEqual(['a']);
		expect(loopMessage(['a'], { a: 'Acme' })).toBe('An organization cannot own itself (Acme).');
	});

	it('ignores the link being edited, so saving it again is allowed', () => {
		// a → b already exists; re-saving that same record must not treat it as
		// a second edge that loops through itself.
		const existing = [
			{ id: 'ab', from: 'a', to: 'b' },
			{ id: 'bc', from: 'b', to: 'c' }
		];
		expect(ownershipLoop('a', 'b', existing, 'ab')).toBeNull();
		// A reverse Owner link still closes the loop, even when this link is excluded.
		const looped = [
			{ id: 'ab', from: 'a', to: 'b' },
			{ id: 'ba', from: 'b', to: 'a' }
		];
		expect(ownershipLoop('a', 'b', looped, 'ab')).toEqual(['a', 'b', 'a']);
	});

	it('reads open Owner shares from the book, and skips other roles', () => {
		const book = {
			orgs: { a: { name: 'Acme' }, b: { name: 'Household' } },
			orgShares: [
				{ rowId: 'ab', owner: 'a', owned: 'b', role: 'Owner' },
				{ rowId: 'ba-man', owner: 'b', owned: 'a', role: 'Manager' }
			]
		};
		expect(openOwnerOrgEdges(book)).toEqual([{ id: 'ab', from: 'a', to: 'b' }]);
		expect(orgLoopMessage('b', 'a', book)).toBe('This would close a loop: Household → Acme → Household.');
		expect(orgLoopMessage('a', 'b', book)).toBe('');
		expect(orgLoopMessage('b', 'b', book)).toBe('An organization cannot own itself (Household).');
	});

	it('ignores a link whose end date is today or earlier', () => {
		const now = new Date(2026, 10, 16);
		expect(dayOpen('2026-11-16', now)).toBe(false);
		expect(dayOpen('2026-11-17', now)).toBe(true);
		expect(dayOpen('', now)).toBe(true);
		const book = {
			orgs: { a: { name: 'Acme' }, b: { name: 'Household' } },
			orgShares: [
				{ rowId: 'past', owner: 'a', owned: 'b', role: 'Owner', ended: '1999-01-01' },
				{ rowId: 'future', owner: 'a', owned: 'b', role: 'Owner', ended: '2099-01-01' }
			]
		};
		expect(openOwnerOrgEdges(book).map((e) => e.id)).toEqual(['future']);
	});
});
