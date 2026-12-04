import { describe, expect, it } from 'vitest';
import { bookFromRows, levelOf, personFromRow } from './rows.js';

describe('wave 21: Friend | Associate', () => {
	it('reads a 1–10 level, and anything else as not set', () => {
		expect(levelOf(7)).toBe(7);
		expect(levelOf(0)).toBe(null);
		expect(levelOf(11)).toBe(null);
		expect(levelOf(undefined)).toBe(null);
	});

	it('carries the friendship level on a person and work email and level on an organization', () => {
		expect(personFromRow({ id: 'p1', first_name: 'Pat', friendship_level: 8 }).friendship).toBe(8);
		expect(personFromRow({ id: 'p2', first_name: 'Sam' }).friendship).toBe(null);
		const book = bookFromRows(
			/** @type {any} */ ({
				organizations: [{ id: 'o1', name: 'Pat', code: 'C', person: 'p1', work_email: 'pat@work.example', associate_level: 6 }]
			}),
			() => null
		);
		const o = /** @type {any} */ (book.orgs.o1);
		expect(o.workEmail).toBe('pat@work.example');
		expect(o.associateLevel).toBe(6);
	});
});
