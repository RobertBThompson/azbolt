import { describe, expect, it } from 'vitest';
import {
	findBuildEndeavor,
	mailHref,
	preselectSphere,
	smsHref,
	spheresForOrg,
	splitPicks,
	telHref,
	usageScores
} from './jot-picks.js';

describe('spheresForOrg / preselectSphere', () => {
	const all = ['family', 'church', 'business'];

	it('offers only the spheres tied to the organization', () => {
		expect(spheresForOrg(['church', 'family'], all)).toEqual(['church', 'family']);
	});

	it('offers every sphere when the organization has none, or when none is picked', () => {
		expect(spheresForOrg([], all)).toEqual(all);
	});

	it('preselects the only tied sphere', () => {
		expect(preselectSphere(['family'], 'church')).toBe('family');
		expect(preselectSphere(['family'], '')).toBe('family');
	});

	it('keeps a current pick that is still tied, and clears one that is not', () => {
		expect(preselectSphere(['church', 'family'], 'family')).toBe('family');
		expect(preselectSphere(['church', 'family'], 'business')).toBe('');
	});

	it('keeps the current pick when the organization has no ties', () => {
		expect(preselectSphere([], 'hobby')).toBe('hobby');
	});
});

describe('splitPicks / usageScores', () => {
	it('shows a few in-focus picks, selected first, and hides the rest', () => {
		const { shown, rest } = splitPicks({
			ids: ['a', 'b', 'c', 'd', 'e', 'f'],
			selected: ['e'],
			inFocus: (id) => id !== 'f',
			kind: 'org',
			scores: new Map([
				['org:c', 9],
				['org:a', 2],
				['org:b', 1]
			]),
			limit: 3
		});
		expect(shown[0]).toBe('e');
		expect(shown).toContain('c');
		expect(shown).not.toContain('f');
		expect(shown.length).toBe(3);
		expect(rest).toContain('f');
		expect(new Set([...shown, ...rest])).toEqual(new Set(['a', 'b', 'c', 'd', 'e', 'f']));
	});

	it('ranks a recent jot above an older mention', () => {
		const now = new Date('2026-12-01T18:00:00Z');
		const scores = usageScores(
			{
				jots: {
					new: { org: 'wife', people: ['june'], assets: [], at: '2026-11-30T18:00:00Z' },
					old: { org: 'work', people: ['carmen'], assets: [], at: '2026-01-01T18:00:00Z' }
				},
				tasks: { t1: { org: 'work', person: 'carmen', asset: null } }
			},
			now
		);
		expect(scores.get('org:wife') ?? 0).toBeGreaterThan(scores.get('org:work') ?? 0);
	});
});

describe('contact hrefs', () => {
	it('builds tel, sms and mailto links, and skips blanks or a dash', () => {
		expect(telHref('+1 555 0148')).toBe('tel:+15550148');
		expect(smsHref('+1 555 0148')).toBe('sms:+15550148');
		expect(mailHref('carmen@azbolt.example')).toBe('mailto:carmen@azbolt.example');
		expect(telHref('')).toBe('');
		expect(telHref('—')).toBe('');
		expect(mailHref('—')).toBe('');
		expect(mailHref('not-an-email')).toBe('');
	});
});

describe('findBuildEndeavor', () => {
	const endeavors = {
		'build-family': { name: 'Build Family', org: 'household', sphere: 'family' },
		'build-business': { name: 'Build Business', org: 'azbolt', sphere: 'business' }
	};

	it('returns the Build endeavor on the same organization', () => {
		expect(findBuildEndeavor(endeavors, { org: 'household', sphere: 'family', sphereName: 'FAMILY' })).toBe(
			'build-family'
		);
	});

	it('does not move the task to a Build endeavor on a different organization', () => {
		expect(findBuildEndeavor(endeavors, { org: 'household', sphere: 'business', sphereName: 'BUSINESS' })).toBe(
			''
		);
	});
});

