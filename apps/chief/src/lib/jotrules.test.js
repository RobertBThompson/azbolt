import { describe, expect, it } from 'vitest';
import { accept, decisionFromRow, decisionToRow, phraseRe, ruleFromRow, ruleSays, ruleToRow, says, suggestFor } from './jotrules.js';

/** @type {import('./jotrules.js').Context} */
const base = {
	rules: {},
	orgs: { az: { name: 'Azbolt' }, home: { name: 'Home' } },
	people: { carmen: { name: 'Carmen Ruiz' }, al: { name: 'Al Smith' }, ann: { name: 'Ann Lee' }, ann2: { name: 'Ann Park' } },
	assets: [{ id: 'cabin', name: 'Lake Cabin' }]
};
/** @param {string} text @returns {import('./jotrules.js').JotLike} */
const jot = (text) => ({ text, org: null, people: [], assets: [] });

describe('phraseRe', () => {
	it('compiles a phrase once and reuses it, with the same answers every time', () => {
		const a = phraseRe('Main Street');
		expect(a).toBe(phraseRe('Main Street'));
		expect(phraseRe('a')).toBeNull();
		// Reused patterns keep no state between tests.
		for (let i = 0; i < 3; i++) expect(says('walk main  street now', 'Main Street')).toBe(true);
		expect(says('mainstreet', 'Main Street')).toBe(false);
	});
});

describe('says', () => {
	it('matches whole words in any case', () => {
		expect(says('Call carmen today', 'Carmen')).toBe(true);
		expect(says('Call Carmenita', 'Carmen')).toBe(false);
		expect(says('also', 'Al')).toBe(false);
		expect(says('fix the  lake   cabin roof', 'Lake Cabin')).toBe(true);
		expect(says('Café run', 'café')).toBe(true);
	});
	it('ignores a keyword too short to mean anything', () => {
		expect(says('a b c', 'a')).toBe(false);
	});
	it('takes regex characters literally', () => {
		expect(says('pay C++ invoice', 'C++')).toBe(true);
		expect(says('ask (Bob)', '(Bob)')).toBe(true);
		expect(says('ask xBobx', '.Bob.')).toBe(false);
	});
});

describe('suggestFor', () => {
	it('suggests from names on file', () => {
		const s = suggestFor('j1', jot('Talk to Carmen about Azbolt and the lake cabin'), base);
		expect(s.map((x) => `${x.kind}:${x.target}`)).toEqual(['organization:az', 'person:carmen', 'asset:cabin']);
		expect(s[0]).toMatchObject({ rule: null, reason: 'Says “Azbolt”' });
	});
	it('uses a first name only when no one else shares it', () => {
		expect(suggestFor('j1', jot('Lunch with Ann'), base)).toEqual([]);
		expect(suggestFor('j1', jot('Lunch with Ann Lee'), base).map((x) => x.target)).toEqual(['ann']);
	});
	it('puts a rule first and gives its reason', () => {
		const c = { ...base, rules: { r1: { keyword: 'rugby', org: 'home', people: ['al'], assets: [], off: false, uses: 0, lastUsed: '', notes: '', at: '1' } } };
		const s = suggestFor('j1', jot('Rugby practice, Azbolt call after'), c);
		expect(s.map((x) => `${x.kind}:${x.target}`)).toEqual(['organization:home', 'person:al']);
		expect(s[0]).toMatchObject({ rule: 'r1', reason: 'Your rule: “rugby”' });
	});
	it('skips a rule that is off', () => {
		const c = { ...base, rules: { r1: { keyword: 'rugby', org: 'home', people: [], assets: [], off: true, uses: 0, lastUsed: '', notes: '', at: '1' } } };
		expect(suggestFor('j1', jot('rugby'), c)).toEqual([]);
	});
	it('offers no organization once the jot has one, nor what it already carries', () => {
		const j = { text: 'Carmen and Azbolt', org: 'home', people: ['carmen'], assets: [] };
		expect(suggestFor('j1', j, base)).toEqual([]);
	});
	it('does not offer again what was decided for that jot, but does for another', () => {
		/** @type {import('./jotrules.js').Decision[]} */
		const decided = [{ jot: 'j1', kind: 'person', target: 'carmen', rule: null, reason: '', state: 'declined', at: '' }];
		expect(suggestFor('j1', jot('Carmen'), { ...base, decided })).toEqual([]);
		expect(suggestFor('j2', jot('Carmen'), { ...base, decided })).toHaveLength(1);
	});
	it('ignores a rule pointing at a record no longer on file', () => {
		const c = { ...base, rules: { r1: { keyword: 'golf', org: 'gone', people: ['gone'], assets: [], off: false, uses: 0, lastUsed: '', notes: '', at: '1' } } };
		expect(suggestFor('j1', jot('golf'), c)).toEqual([]);
	});
});

describe('accept', () => {
	it('attaches one suggestion to the placement', () => {
		const j = jot('x');
		expect(accept(j, { kind: 'organization', target: 'az', reason: '', rule: null })).toEqual({ org: 'az', people: [], assets: [] });
		expect(accept(j, { kind: 'person', target: 'al', reason: '', rule: null }).people).toEqual(['al']);
		expect(accept({ ...j, assets: ['cabin'] }, { kind: 'asset', target: 'cabin', reason: '', rule: null }).assets).toEqual(['cabin']);
	});
});

describe('rows', () => {
	it('reads and writes a rule', () => {
		const r = ruleFromRow({ id: 'r1', keyword: 'rugby', organization: 'home', people: ['al'], assets: [], off: false, uses: 2, last_used: '2026-11-01 10:00:00.000Z', created: 'x' });
		expect(r).toMatchObject({ id: 'r1', org: 'home', uses: 2, lastUsed: '2026-11-01' });
		expect(ruleToRow({ keyword: '  rugby   club ', org: null })).toEqual({ keyword: 'rugby club', organization: '' });
		expect(ruleSays({ ...r }, { org: () => 'Home', person: () => 'Al', asset: () => '' })).toBe('Home · Al');
	});
	it('stores a decision with exactly the one target its kind names', () => {
		const row = decisionToRow('j1', { kind: 'person', target: 'al', reason: 'Says “Al”', rule: null }, 'declined', 'u1');
		expect(row).toEqual({ jot: 'j1', kind: 'person', organization: '', person: 'al', asset: '', rule: '', reason: 'Says “Al”', state: 'declined', owner: 'u1' });
		expect(decisionFromRow({ id: 'd1', ...row })).toMatchObject({ kind: 'person', target: 'al', rule: null, state: 'declined' });
	});
});
