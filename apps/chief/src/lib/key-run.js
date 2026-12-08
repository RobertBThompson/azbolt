/**
 * Carrying out a finished throw (key.js reads it; this makes it so).
 *
 * The records a throw makes are made in order — what it goes with first
 * (a new organization, person, category or group), then the record
 * itself, then its link — and each one made is remembered. If any step
 * fails, the ones already made are taken away again, newest first, so a
 * throw never leaves half of itself behind (spec §6.1: no partial
 * writes). The throw stays in Update it with the reason.
 */
import { currentBook } from './assets.js';
import {
	addAsset,
	addAssetCategory,
	addControl,
	addGroup,
	addOrganization,
	addOwnership,
	addPerson,
	deleteAssetCategory,
	removeAsset,
	removeGroup,
	removeOrganization,
	removePerson,
	removeTask,
	saveTask,
	setAssetGroup
} from './live.js';
import { addTaskFor } from './now-actions.js';
import { personOrgOf } from './personorg.js';
import { status, work } from './state.svelte.js';

/** @typedef {{ type: 'task'|'asset'|'person'|'organization'|'category'|'group'|'link', id: string }} Made */

/** @param {string} name */
function personName(name) {
	const [first, ...rest] = name.trim().split(/\s+/);
	return { first_name: first ?? '', last_name: rest.join(' ') };
}

/**
 * Takes away one record a throw made.
 * @param {Made} m
 */
export async function removeMade(m) {
	if (m.type === 'task') return removeTask(m.id);
	if (m.type === 'asset') return removeAsset(m.id);
	if (m.type === 'organization') return removeOrganization(m.id);
	if (m.type === 'group') return removeGroup(m.id);
	if (m.type === 'category') return (await deleteAssetCategory(m.id)).ok;
	if (m.type === 'person') {
		// Their Person Org came with them; it goes first.
		const po = personOrgOf(m.id, currentBook());
		if (po) await removeOrganization(po);
		return removePerson(m.id);
	}
	return false;
}

/**
 * Carries out a throw. Returns what it became, or null (status.error says
 * why, and nothing it made is left behind).
 * @param {import('./key.js').Draft} d
 * @returns {Promise<Made|null>}
 */
export async function runThrow(d) {
	/** @type {Made[]} */
	const made = [];
	const book = /** @type {any} */ (currentBook());
	const chief = book.chief ?? '';
	/** @param {Made['type']} type @param {string|null} id */
	const note = (type, id) => {
		if (!id) throw new Error(status.error || `Could not add the ${type === 'organization' ? 'organization' : type}.`);
		made.push({ type, id });
		return id;
	};
	try {
		if (d.kind !== 'link' && d.kind !== 't' && status.source !== 'live') throw new Error('Sign in to add this; the sample only keeps tasks.');
		let org = d.org;
		let person = d.person;
		let category = d.category;
		let group = d.group;
		if (!org && d.newOrg.trim()) org = note('organization', await addOrganization({ name: d.newOrg.trim(), code: 'B', spheres: [] }));
		if (!person && d.newPerson.trim()) person = note('person', await addPerson(personName(d.newPerson)));
		if (d.kind === 'a' && !category && d.newCategory.trim()) category = note('category', await addAssetCategory(d.newCategory.trim()));
		if (d.kind === 'a' && !group && d.newGroup.trim()) group = note('group', await addGroup({ name: d.newGroup.trim() }));
		const name = d.name.trim();

		if (d.kind === 't') {
			const id = note('task', await addTaskFor(name, { kind: 'self', id: 'me' }, { org: org || chief, asset: d.asset || null, person: person || null }));
			return { type: 'task', id };
		}
		if (d.kind === 'a') {
			const id = note(
				'asset',
				await addAsset({ name, category, org: org || chief, value: typeof d.value === 'number' ? d.value : null, stage: 'now', group: group || null })
			);
			return { type: 'asset', id };
		}
		if (d.kind === 'p') return { type: 'person', id: note('person', await addPerson(personName(name))) };
		if (d.kind === 'o') return { type: 'organization', id: note('organization', await addOrganization({ name, code: 'B', spheres: [] })) };
		if (d.kind === 'link') return await link(d);
		throw new Error('Say what it is first.');
	} catch (/** @type {any} */ e) {
		const why = status.error || e?.message || 'Could not finish it.';
		for (const m of made.reverse()) await removeMade(m);
		status.error = why;
		return null;
	}
}

/**
 * Links two records already in Chief, the way chosen.
 * @param {import('./key.js').Draft} d
 * @returns {Promise<Made>}
 */
async function link(d) {
	const { from, to, relation } = d;
	if (!from || !to || !relation) throw new Error('Pick the two records and how they are linked.');
	const isOrg = (/** @type {import('./key.js').Ref} */ r) => r.type === 'o' || r.type === 'po';
	if (relation === 'owner' || relation === 'control') {
		if (status.source !== 'live') throw new Error('Sign in to link these; the sample keeps no ownership.');
		// The organization holds; if both are organizations, the first named holds the second.
		const holder = isOrg(from) ? from : to;
		const held = holder === from ? to : from;
		const node = { cls: /** @type {'organization'|'asset'} */ (isOrg(held) ? 'organization' : 'asset'), id: held.id };
		const ok = relation === 'owner' ? await addOwnership({ from: holder.id, held: node, parts: null }) : await addControl({ from: holder.id, held: node });
		if (!ok) throw new Error(status.error || 'Could not link them.');
		return { type: 'link', id: `${relation}:${holder.id}:${held.id}` };
	}
	if (relation === 'on') {
		const task = from.type === 't' ? from : to;
		const other = task === from ? to : from;
		const before = work.tasks[task.id];
		if (!before) throw new Error('That task is no longer there.');
		const next =
			other.type === 'a' ? { ...before, asset: other.id } : other.type === 'p' ? { ...before, person: other.id } : { ...before, org: other.id };
		if (!(await saveTask(task.id, next))) throw new Error(status.error || 'Could not link them.');
		return { type: 'link', id: `on:${task.id}:${other.id}` };
	}
	if (relation === 'group') {
		const asset = from.type === 'a' ? from : to;
		const grp = asset === from ? to : from;
		if (!(await setAssetGroup(asset.id, grp.id))) throw new Error(status.error || 'Could not put it in the group.');
		return { type: 'link', id: `group:${asset.id}:${grp.id}` };
	}
	throw new Error('Chief has no link like that yet.');
}
