import { describe, expect, it } from 'vitest';
import { BRANCHES, personOfOrg, personOrgFields, personOrgOf } from './personorg.js';

const book = {
	orgs: {
		o1: { name: 'Carmen Ruiz', code: 'C', person: 'p1' },
		o2: { name: 'Azbolt', code: 'B' },
		o3: { name: 'June', code: 'C', members: [{ who: 'june', role: 'self' }] },
		o4: { name: 'Club', code: 'CO', members: [{ who: 'p2', role: 'self' }] }
	}
};

describe('Person and Person Org', () => {
	it('names the two sides plainly', () => {
		expect(BRANCHES.contact.label).toBe('Contact');
		expect(BRANCHES.associate.long).toBe('Person Org (associate)');
	});

	it('finds the Person Org that stands for a person', () => {
		expect(personOrgOf('p1', book)).toBe('o1');
		expect(personOrgOf('june', book)).toBe('o3');
		expect(personOrgOf('nobody', book)).toBeNull();
		expect(personOrgOf('', book)).toBeNull();
	});

	it('only an individual stands for a person by membership', () => {
		expect(personOfOrg('o4', book)).toBeNull();
		expect(personOfOrg('o2', book)).toBeNull();
		expect(personOfOrg('o1', book)).toBe('p1');
		expect(personOfOrg('missing', book)).toBeNull();
	});

	it('makes a Person Org with the same name, as an individual, in their spheres', () => {
		expect(personOrgFields({ id: 'p9', name: ' Al Smith ', spheres: ['family'] })).toEqual({
			name: 'Al Smith',
			code: 'C',
			person: 'p9',
			spheres: ['family']
		});
	});
});
