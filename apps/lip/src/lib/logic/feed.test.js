import { describe, it, expect } from 'vitest';
import { ENTITIES } from '../data/seed.js';
import { homeFeed, exploreList } from './feed.js';

describe('homeFeed', () => {
	it('shows four by default', () => {
		expect(homeFeed(ENTITIES, 'all').map((e) => e.id)).toEqual(['northbay', 'whole-story', 'geico-style', 'jane-mercer']);
	});
	it('filters companies and pressure, sorts trending by evidence', () => {
		expect(homeFeed(ENTITIES, 'Company').every((e) => e.type === 'Company')).toBe(true);
		expect(homeFeed(ENTITIES, 'pressure').map((e) => e.id)).toEqual(['northbay', 'whole-story', 'geico-style']);
		expect(homeFeed(ENTITIES, 'trending')[0].id).toBe('whole-story');
	});
	it('does not mutate the source', () => {
		const ids = ENTITIES.map((e) => e.id);
		homeFeed(ENTITIES, 'trending');
		expect(ENTITIES.map((e) => e.id)).toEqual(ids);
	});
});

describe('exploreList', () => {
	it('searches name and sub-label, case-insensitive', () => {
		expect(exploreList(ENTITIES, 'all', '  SENATE ').map((e) => e.id)).toEqual(['jane-mercer', 'rent-bill']);
	});
	it('combines type and search', () => {
		expect(exploreList(ENTITIES, 'Bill', 'rent').map((e) => e.id)).toEqual(['rent-bill']);
		expect(exploreList(ENTITIES, 'Idea', 'rent')).toEqual([]);
	});
});
