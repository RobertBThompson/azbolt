import { describe, expect, it } from 'vitest';
import { perspective } from './orgtypes.js';
import { bookFromRows, orgToRow } from './rows.js';

describe('wave 20: outside organizations and "This is me"', () => {
	it('shows the Chief and "This is me" organizations as Us, others as Them', () => {
		expect(perspective({ isChief: true })).toBe('Us');
		expect(perspective({ isMe: true })).toBe('Us');
		expect(perspective({ members: [] })).toBe('Them');
		expect(perspective({ members: [{ who: 'me' }] })).toBe('Us');
	});

	it('writes outside only when asked, and reads both flags back', () => {
		expect(orgToRow({ name: 'First Bank', code: 'B', outside: true }, 'u1').outside).toBe(true);
		expect('outside' in orgToRow({ name: 'Mine', code: 'C' }, 'u1')).toBe(false);
		const book = bookFromRows(
			/** @type {any} */ ({
				organizations: [
					{ id: 'o1', name: 'First Bank', code: 'B', outside: true },
					{ id: 'o2', name: 'Pat', code: 'C', is_me: true, person: 'p1' }
				]
			}),
			() => null
		);
		expect(/** @type {any} */ (book.orgs.o1).outside).toBe(true);
		expect(/** @type {any} */ (book.orgs.o2).isMe).toBe(true);
		expect(/** @type {any} */ (book.orgs.o2).stage).toBe('now');
	});
});
