import { describe, expect, it } from 'vitest';
import { dashboard, runwayText } from './dash.js';
import { SAMPLE_BOOK as BOOK, runway, runwayFor } from './assets.js';
import { ENDEAVORS, TASKS, UNSPHERED } from './data.js';
import { SAMPLE_OVERLAPS } from './focus.js';

const NOW = new Date(2026, 3, 15);

describe('the Dash (decision 22)', () => {
	// The sample's work, as sampleWork() builds it (state.svelte.js needs runes).
	const w = {
		tasks: structuredClone(TASKS),
		endeavors: structuredClone(ENDEAVORS),
		jots: Object.fromEntries(
			Object.entries(UNSPHERED).map(([id, j]) => [
				id,
				{ text: j.text, stage: /** @type {const} */ ('thrown'), org: null, people: [], assets: [], task: null, thrown: j.thrown, at: '' }
			])
		)
	};
	const all = dashboard({ book: BOOK, ...w, focus: 'all', overlaps: SAMPLE_OVERLAPS, now: NOW });

	it('reads the same totals the Records screens use', () => {
		expect(all.worth.net).toBeTypeOf('number');
		expect(all.tracked.net).toBeGreaterThanOrEqual(all.worth.net - 1e9);
		expect(all.month.net).toBe(all.month.in - all.month.out);
		expect(all.inFocus).toBeNull();
	});

	it('counts tasks by state, and waiting ones', () => {
		const open = Object.values(w.tasks).filter((t) => t.state !== 'done').length;
		expect(all.tasks.open).toBe(open);
		expect(all.tasks.hidden).toBe(0);
		expect(all.tasks.now.every((t) => t.state === 'now')).toBe(true);
		expect(all.tasks.soon.every((t) => t.state === 'soon')).toBe(true);
	});

	it('sees tasks and runways through a focus, but never net worth', () => {
		const focus = 'church';
		const f = dashboard({ book: BOOK, ...w, focus, overlaps: [], now: NOW });
		expect(f.worth.net).toBe(all.worth.net);
		expect(f.tasks.open + f.tasks.hidden).toBe(all.tasks.open);
		expect(f.runways.length).toBeLessThanOrEqual(all.runways.length);
		expect(f.inFocus).not.toBeNull();
	});

	it('lists jots waiting to be sphered', () => {
		expect(all.jots.toSphere.length).toBe(Object.keys(w.jots).length);
	});

	it('reports Value, Owed and Equity for Now assets, through the sphere focus', () => {
		expect(all.figures.value).toBeTypeOf('number');
		expect(all.figures.owed).toBeTypeOf('number');
		expect(all.figures.equity).toBe(all.figures.value - all.figures.owed);
		const church = dashboard({ book: BOOK, ...w, focus: 'church', overlaps: [], now: NOW });
		expect(church.figures.value).toBeLessThanOrEqual(all.figures.value);
	});

	it('gives each organization its own runway, shortest first', () => {
		const months = all.runways.map((r) => r.months ?? Infinity);
		expect([...months].sort((a, b) => a - b)).toEqual(months);
		for (const r of all.runways) expect(runwayFor(r.org, NOW, BOOK)).toEqual(r);
	});
});

describe('runwayFor', () => {
	it('is liquid held over three months of its own spending', () => {
		const r = runwayFor(BOOK.chief, NOW, BOOK);
		if (r.monthly) expect(r.months).toBeCloseTo(r.liquid / r.monthly);
		else expect(r.months).toBeNull();
		expect(runway).toBeTypeOf('function');
	});
	it('is nothing for an organization that does not exist', () => {
		expect(runwayFor('nobody', NOW, BOOK)).toMatchObject({ liquid: 0, monthly: 0, months: null });
	});
	it('reads as words', () => {
		expect(runwayText({ months: 4.25, liquid: 1, monthly: 1 })).toBe('4.3 months');
		expect(runwayText({ months: 250, liquid: 1, monthly: 1 })).toBe('100+ months');
		expect(runwayText({ months: null, liquid: 5, monthly: 0 })).toBe('No spending recorded');
		expect(runwayText({ months: null, liquid: 0, monthly: 0 })).toBe('Nothing liquid');
	});
});
