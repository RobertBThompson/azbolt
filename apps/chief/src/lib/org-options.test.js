import { describe, expect, it } from 'vitest';
import { orgChoices } from './org-options.js';

describe('orgChoices', () => {
	it('lists your organizations first, then people by name, then outside ones', () => {
		const got = orgChoices({
			b: { name: 'Bank of Utah', outside: true },
			z: { name: 'Zion Holdings' },
			p: { name: 'Carmen Ruiz (Person)', person: 'p1' },
			a: { name: 'Azbolt' }
		});
		expect(got.map((o) => [o.label, o.group])).toEqual([
			['Azbolt', 'Your organizations'],
			['Zion Holdings', 'Your organizations'],
			['Carmen Ruiz', 'People'],
			['Bank of Utah', 'Outside']
		]);
	});
	it('can leave some out', () => {
		expect(orgChoices({ a: { name: 'A' }, b: { name: 'B' } }, { skip: ['a'] }).map((o) => o.value)).toEqual(['b']);
	});
});
