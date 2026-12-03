import { describe, expect, it } from 'vitest';
import { assetLinkTerms, assetLinkToRow, bookFromRows, dayInput, linkOpen, orgLinkTerms, orgLinkToRow } from './rows.js';
import { linkOf, links, orgUnitsLeft, uniqueIds } from './assets.js';

/** Ownership links from the form (decision 27). */
describe('asset link rows', () => {
	it('keeps an Owner share, clamped to whole units of 10,000', () => {
		expect(assetLinkTerms({ role: 'Owner', units: 2500.4 }).units).toBe(2500);
		expect(assetLinkTerms({ role: 'Owner', units: 12000 }).units).toBe(10000);
		expect(assetLinkTerms({ role: 'Owner', units: -5 }).units).toBe(0);
	});
	it('holds no units for a Control or Guarantor, and an unknown role is other', () => {
		expect(assetLinkTerms({ role: 'Control', units: 5000 })).toMatchObject({ role: 'Control', units: 0 });
		// Manager is the old name for Control (wave 14).
		expect(assetLinkTerms({ role: 'Manager', units: 5000 })).toMatchObject({ role: 'Control', units: 0 });
		expect(assetLinkTerms({ role: 'Boss', units: 5000 })).toMatchObject({ role: 'other', units: 0 });
	});
	it('stores date-input days as PocketBase days, and blank as blank', () => {
		const t = assetLinkTerms({ role: 'Owner', units: 1, started: '2026-03-01', ended: '' });
		expect(t.started).toBe('2026-03-01 00:00:00.000Z');
		expect(t.ended).toBe('');
	});
	it('names both ends and the owner', () => {
		expect(assetLinkToRow({ org: 'o1', asset: 'a1', role: 'Owner', units: 10000 }, 'u1')).toMatchObject({
			from_org: 'o1',
			to_asset: 'a1',
			owner: 'u1',
			units: 10000
		});
	});
	it('reads a stored day back as a date-input value', () => {
		expect(dayInput('2026-03-01 00:00:00.000Z')).toBe('2026-03-01');
		expect(dayInput('')).toBe('');
		expect(dayInput(null)).toBe('');
	});
	it('leaves an ended link out of the book, and keeps the row id of the rest', () => {
		const book = bookFromRows(
			/** @type {any} */ ({
				organizations: [{ id: 'o1', name: 'Org' }],
				assets: [{ id: 'a1', name: 'House', category: 'Real estate' }],
				asset_links: [
					{ id: 'l1', from_org: 'o1', to_asset: 'a1', role: 'Owner', units: 6000, started: '2025-01-02 00:00:00.000Z', ended: '' },
					{ id: 'l2', from_org: 'o1', to_asset: 'a1', role: 'Manager', units: 0, ended: '2026-01-01 00:00:00.000Z' }
				]
			}),
			() => ''
		);
		const links = /** @type {any[]} */ (book.assetLinks);
		expect(links).toHaveLength(1);
		expect(links[0]).toMatchObject({ rowId: 'l1', started: '2025-01-02', units: 6000 });
	});
});

/** Each link its own id (decision 29). */
describe('link ids', () => {
	const rows = /** @type {any} */ ({
		organizations: [{ id: 'o1', name: 'Org' }, { id: 'o2', name: 'Other' }],
		assets: [{ id: 'a1', name: 'House', category: 'real-estate' }],
		asset_links: [
			{ id: 'rowowner000001', from_org: 'o1', to_asset: 'a1', role: 'Owner', units: 10000, ended: '' },
			{ id: 'rowmanager0001', from_org: 'o1', to_asset: 'a1', role: 'Manager', units: 0, ended: '' }
		],
		org_links: [
			{ id: 'orglinkown0001', from_org: 'o1', to_org: 'o2', role: 'Owner', units: 10000 },
			{ id: 'orglinkman0001', from_org: 'o1', to_org: 'o2', role: 'Manager', units: 0 }
		]
	});
	it('gives two roles on the same asset their own ids, the row ids', () => {
		const book = bookFromRows(rows, () => '');
		expect(linkOf('rowowner000001', book)?.role).toBe('Owner');
		expect(linkOf('rowmanager0001', book)?.role).toBe('Control');
		expect(linkOf('orglinkman0001', book)?.role).toBe('Control');
		const ids = links(book).map((l) => l.id);
		expect(new Set(ids).size).toBe(ids.length);
	});
	it('tells sample links with the same ends apart by role, and keeps a lone one as it was', () => {
		const base = { owner: { cls: 'organization', id: 'x' }, owned: { cls: 'asset', id: 'y' }, units: null, startValue: null, currentValue: null, disposable: null, since: '', claims: 0 };
		const out = uniqueIds(
			/** @type {any[]} */ ([
				{ ...base, id: 'x-y', role: 'Owner' },
				{ ...base, id: 'x-y', role: 'Manager' },
				{ ...base, id: 'x-y', role: 'Manager' },
				{ ...base, id: 'x-z', role: 'Owner' }
			])
		);
		expect(out.map((l) => l.id)).toEqual(['x-y', 'x-y-manager', 'x-y-manager-2', 'x-z']);
	});
	it('gives every sample link a different id', () => {
		const ids = links().map((l) => l.id);
		expect(new Set(ids).size).toBe(ids.length);
	});
});

/** Future end dates and links between organizations (decision 31). */
describe('end dates and organization links', () => {
	const today = new Date(2026, 10, 14);
	it('a link holds until its end date, and not from that day on', () => {
		expect(linkOpen('', today)).toBe(true);
		expect(linkOpen('2026-12-01 00:00:00.000Z', today)).toBe(true);
		expect(linkOpen('2026-11-15 00:00:00.000Z', today)).toBe(true);
		expect(linkOpen('2026-11-14 00:00:00.000Z', today)).toBe(false);
		expect(linkOpen('2026-01-01 00:00:00.000Z', today)).toBe(false);
	});
	it('keeps a link with a future end date in the book, with its end date', () => {
		const book = bookFromRows(
			/** @type {any} */ ({
				organizations: [{ id: 'o1', name: 'Org' }],
				assets: [{ id: 'a1', name: 'House', category: 'real-estate' }],
				asset_links: [{ id: 'l1', from_org: 'o1', to_asset: 'a1', role: 'Owner', units: 5000, ended: '2999-01-01 00:00:00.000Z' }]
			}),
			() => ''
		);
		expect(book.assetLinks).toHaveLength(1);
		expect(book.assetLinks[0].ended).toBe('2999-01-01');
	});
	it('stores an organization link like an asset link, with Member holding nothing', () => {
		expect(orgLinkToRow({ from: 'o1', to: 'o2', role: 'Owner', units: 5000 }, 'u1')).toMatchObject({ from_org: 'o1', to_org: 'o2', role: 'Owner', units: 5000, owner: 'u1' });
		expect(orgLinkTerms({ role: 'Member', units: 5000 })).toMatchObject({ role: 'Member', units: 0 });
	});
	it('counts what other organizations hold of an organization, leaving out an ended link', () => {
		const book = bookFromRows(
			/** @type {any} */ ({
				organizations: [{ id: 'o1', name: 'A' }, { id: 'o2', name: 'B' }, { id: 'o3', name: 'Co' }],
				org_links: [
					{ id: 'k1', from_org: 'o1', to_org: 'o3', role: 'Owner', units: 6000, ended: '' },
					{ id: 'k2', from_org: 'o2', to_org: 'o3', role: 'Owner', units: 2500, ended: '2999-01-01 00:00:00.000Z' },
					{ id: 'k3', from_org: 'o2', to_org: 'o3', role: 'Owner', units: 1500, ended: '2020-01-01 00:00:00.000Z' },
					{ id: 'k4', from_org: 'o2', to_org: 'o3', role: 'Manager', units: 0, ended: '' }
				]
			}),
			() => ''
		);
		expect(orgUnitsLeft('o3', book)).toBe(1500);
		expect(orgUnitsLeft('o3', book, 'k1')).toBe(7500);
	});
});
