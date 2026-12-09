import { describe, expect, it } from 'vitest';
import { dirtyKeys, dueISO, formOf, reconcile, taskPatch } from './taskform.js';

const task = {
	name: 'Paint the fence',
	due: new Date(2026, 11, 20),
	effort: 'low',
	impact: 'high',
	asset: 'fence',
	repeat: '',
	miss: null,
	when: 'Due 2026-12-20',
	repeatSpawned: false
};

describe('dueISO', () => {
	it('reads dates, ISO strings and nothing', () => {
		expect(dueISO(new Date(2026, 0, 5))).toBe('2026-01-05');
		expect(dueISO('2026-03-04T10:00:00Z')).toBe('2026-03-04');
		expect(dueISO(null)).toBe('');
		expect(dueISO(new Date('x'))).toBe('');
	});
});

describe('formOf', () => {
	it('fills every field from the stored task', () => {
		expect(formOf(task)).toEqual({
			name: 'Paint the fence',
			due: '2026-12-20',
			effort: 'low',
			impact: 'high',
			asset: 'fence',
			repeat: '',
			miss: ''
		});
		expect(formOf({ name: 'x', repeat: 'weekly', miss: -2, asset: null }).miss).toBe('2');
	});
});

describe('dirtyKeys', () => {
	it('is empty before the form has been filled', () => {
		expect(dirtyKeys(formOf(task), null)).toEqual([]);
	});
	it('lists exactly the edited fields', () => {
		const base = formOf(task);
		expect(dirtyKeys(base, base)).toEqual([]);
		expect(dirtyKeys({ ...base, name: 'Paint it', impact: 'low' }, base)).toEqual(['name', 'impact']);
	});
});

describe('reconcile', () => {
	it('fills a form that has no base yet', () => {
		const next = formOf(task);
		expect(reconcile(formOf({ name: '' }), null, next)).toEqual(next);
	});

	it('keeps an unsaved edit when another field is saved (the lost-edits bug)', () => {
		const base = formOf(task);
		// The person retyped the name, then saved the due date.
		const form = { ...base, name: 'Paint the whole fence', due: '2026-12-24' };
		const saved = { ...task, due: new Date(2026, 11, 24), when: 'Due 2026-12-24' };
		const out = reconcile(form, base, formOf(saved));
		expect(out.name).toBe('Paint the whole fence');
		expect(out.due).toBe('2026-12-24');
	});

	it('keeps edits across a change that touches a different field', () => {
		const base = formOf(task);
		const form = { ...base, effort: 'high', miss: '3' };
		const out = reconcile(form, base, formOf({ ...task, name: 'Renamed elsewhere' }));
		expect(out.effort).toBe('high');
		expect(out.miss).toBe('3');
		expect(out.name).toBe('Renamed elsewhere');
	});

	it('lets untouched fields follow the stored task', () => {
		const base = formOf(task);
		const out = reconcile(base, base, formOf({ ...task, impact: 'low', asset: null }));
		expect(out.impact).toBe('low');
		expect(out.asset).toBe('');
	});

	it('is clean again once the edit is the stored value', () => {
		const base = formOf(task);
		const form = { ...base, name: 'Paint it' };
		const next = formOf({ ...task, name: 'Paint it' });
		const out = reconcile(form, base, next);
		expect(dirtyKeys(out, next)).toEqual([]);
	});
});

describe('taskPatch', () => {
	const base = formOf(task);
	it('saves nothing when nothing changed', () => {
		expect(taskPatch(task, base, [], null)).toBeNull();
	});
	it('changes only the edited fields', () => {
		const form = { ...base, name: '  New name  ', effort: 'high' };
		const out = taskPatch(task, form, ['name', 'effort'], null);
		expect(out).toEqual({ ...task, name: 'New name', effort: 'high' });
	});
	it('refuses an empty name', () => {
		expect(taskPatch(task, { ...base, name: '  ' }, ['name'], null)).toBeNull();
	});
	it('writes and clears the due date', () => {
		const set = taskPatch(task, { ...base, due: '2027-01-02' }, ['due'], null);
		expect(set?.due).toEqual(new Date(2027, 0, 2));
		expect(set?.when).toBe('Due 2027-01-02');
		const cleared = taskPatch(task, { ...base, due: '' }, ['due'], null);
		expect(cleared?.due).toBeNull();
		expect(cleared?.when).toBe('No date yet');
	});
	it('clears the asset to null', () => {
		expect(taskPatch(task, { ...base, asset: '' }, ['asset'], null)?.asset).toBeNull();
	});
	it('sets repeat and a miss that is always taken off', () => {
		const out = taskPatch(task, { ...base, repeat: 'weekly', miss: '2' }, ['repeat', 'miss'], 2);
		expect(out).toMatchObject({ repeat: 'weekly', repeatSpawned: false, miss: -2 });
	});
	it('keeps repeatSpawned when the repeat is unchanged', () => {
		const t = { ...task, repeat: 'weekly', repeatSpawned: true, miss: -1 };
		const out = taskPatch(t, { ...formOf(t), miss: '4' }, ['miss'], 4);
		expect(out).toMatchObject({ repeat: 'weekly', repeatSpawned: true, miss: -4 });
	});
	it('refuses a miss that is not a number', () => {
		expect(taskPatch(task, { ...base, repeat: 'weekly', miss: 'abc' }, ['repeat', 'miss'], NaN)).toBeNull();
	});
});
