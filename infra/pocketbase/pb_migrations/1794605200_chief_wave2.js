/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 2 (PocketBase 0.40 JSVM). Built from docs/chief-decisions.md.
 *
 *   people.spheres   now a relation to `spheres`, like jots.spheres. One way
 *                    to say "in a sphere" everywhere, so overlaps (decision
 *                    10) apply to people too. Existing names are moved
 *                    over: each becomes (or finds) a sphere record of the
 *                    same account, matched without regard to case.
 *   assets           category (a slug, e.g. 'contract'; the Chief's own list),
 *                    optional `parent` (self-relation) and `value_mode`
 *                    whole | parts, empty meaning whole (decision 6). No
 *                    value column: value lives in valuations (decision 4).
 *   valuations       asset, amount_cents (integer), currency (ISO 4217, the
 *                    app writes 'USD'), as_of date (decisions 4, 7, 13). The
 *                    latest one is the asset's value; none means "Needs value".
 *   asset_links      organization → asset, role, units out of 10,000 (decision
 *                    5). Only an Owner holds units. An asset inside another
 *                    is said with `parent`, not with a link.
 *   claims           proof for an asset: kind, storage_type + locator, and a
 *                    content hash. No file blob, no provider (decision 12).
 *   tasks            state now | soon | later | done, waiting_on (who or
 *                    what), who (a person), endeavor, sphere, due and
 *                    priority kept apart (decision 8).
 *   liabilities      amounts in cents + currency; the schedule is started +
 *                    frequency + due_day, and due dates are computed with a
 *                    31st landing on a short month's last day (decision 15).
 *   cash_entries     one row per cash line, typed (Cash In, Accrued Expense…).
 *                    paid_on is when it actually moved: an accrued or payable
 *                    line is not cash out until it has one (decision 9).
 *
 * Every collection is owner-scoped like wave 1 (decision 11): an account
 * sees and changes only its own rows, and every relation must point at
 * the same account's rows.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

/** @param {string} usersId */
const ownerField = (usersId) => ({
	name: 'owner',
	type: 'relation',
	required: true,
	maxSelect: 1,
	cascadeDelete: true,
	collectionId: usersId
});

const autodates = [
	{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
	{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
];

/**
 * @param {string} f a relation field
 * @param {boolean} [multi]
 * @returns {{ create: string, update: string }} the relation, when set,
 *   points at this account's own rows
 */
function ownRel(f, multi = false) {
	const empty = multi ? `${f}:length = 0` : `${f} = ''`;
	const bodyEmpty = multi ? `@request.body.${f}:length = 0` : `@request.body.${f} = ''`;
	return {
		create: `(${empty} || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || ${bodyEmpty} || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** @param {{ create: string, update: string }[]} parts */
const all = (parts) => ({
	create: parts.map((p) => p.create).join(' && '),
	update: parts.map((p) => p.update).join(' && ')
});

/**
 * @param {string} name
 * @param {string} usersId
 * @param {any[]} fields
 * @param {string[]} [indexes]
 * @param {{ create?: string, update?: string }} [extra]
 */
function owned(name, usersId, fields, indexes = [], extra = {}) {
	return new Collection({
		type: 'base',
		name,
		listRule: OWNER_ONLY,
		viewRule: OWNER_ONLY,
		createRule: extra.create ? `${CREATE_OWN} && ${extra.create}` : CREATE_OWN,
		updateRule: extra.update ? `${UPDATE_OWN} && ${extra.update}` : UPDATE_OWN,
		deleteRule: OWNER_ONLY,
		fields: [...fields, ownerField(usersId), ...autodates],
		indexes: [`CREATE INDEX idx_${name}_owner ON ${name} (owner)`, ...indexes]
	});
}

/** @param {string} name @param {string} id @param {Record<string, any>} [o] */
const rel = (name, id, o = {}) => ({
	name,
	type: 'relation',
	maxSelect: 1,
	cascadeDelete: false,
	collectionId: id,
	...o
});

const CURRENCY = { name: 'currency', type: 'text', required: true, min: 3, max: 3, pattern: '^[A-Z]{3}$' };
const cents = (name, required = false) => ({ name, type: 'number', onlyInt: true, min: 0, required });

/** "australian rugby" → "Australian Rugby" */
const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

migrate(
	(app) => {
		const usersId = app.findCollectionByNameOrId('users').id;
		const spheresCol = app.findCollectionByNameOrId('spheres');
		const orgsId = app.findCollectionByNameOrId('organizations').id;

		/* ── people.spheres: JSON names → relation ───────────────────── */
		const peopleCol = app.findCollectionByNameOrId('people');
		/** @type {{ id: string, owner: string, names: string[] }[]} */
		const moving = [];
		for (const r of app.findAllRecords('people')) {
			let names = [];
			try {
				const v = JSON.parse(r.getString('spheres') || '[]');
				if (Array.isArray(v)) names = v.filter((n) => typeof n === 'string' && n.trim());
			} catch (e) {
				names = [];
			}
			if (names.length) moving.push({ id: r.id, owner: r.getString('owner'), names });
		}
		peopleCol.fields.removeByName('spheres');
		app.save(peopleCol);
		peopleCol.fields.add(
			new RelationField({ name: 'spheres', maxSelect: 999, cascadeDelete: false, collectionId: spheresCol.id })
		);
		const pr = ownRel('spheres', true);
		peopleCol.createRule = `${CREATE_OWN} && ${pr.create}`;
		peopleCol.updateRule = `${UPDATE_OWN} && ${pr.update}`;
		app.save(peopleCol);

		for (const m of moving) {
			const mine = app.findRecordsByFilter('spheres', 'owner = {:o}', '', 0, 0, { o: m.owner });
			const ids = [];
			for (const raw of m.names) {
				const key = raw.trim().toLowerCase();
				let s = mine.find((x) => x.getString('name').toLowerCase() === key);
				if (!s) {
					s = new Record(spheresCol);
					s.set('name', title(key));
					s.set('owner', m.owner);
					app.save(s);
					mine.push(s);
				}
				if (!ids.includes(s.id)) ids.push(s.id);
			}
			const p = app.findRecordById('people', m.id);
			p.set('spheres', ids);
			app.save(p);
		}

		/* ── assets ──────────────────────────────────────────────────── */
		const assets = owned(
			'assets',
			usersId,
			[
				{ name: 'name', type: 'text', required: true, presentable: true, max: 160 },
				{ name: 'category', type: 'text', required: true, max: 60, pattern: '^[a-z0-9-]+$' },
				{ name: 'blurb', type: 'text', max: 240 },
				{ name: 'value_mode', type: 'select', maxSelect: 1, values: ['whole', 'parts'] },
				{ name: 'quantity', type: 'number', onlyInt: true, min: 0 },
				{ name: 'rights', type: 'text', max: 80 },
				{ name: 'period', type: 'text', max: 120 },
				{ name: 'tangibility', type: 'select', maxSelect: 1, values: ['Tangible', 'Intangible'] },
				{ name: 'liquidity', type: 'select', maxSelect: 1, values: ['Liquid', 'Not liquid'] },
				{ name: 'inventory', type: 'bool' },
				{ name: 'storage', type: 'text', max: 240 },
				{ name: 'movement', type: 'text', max: 240 },
				{ name: 'spheres', type: 'relation', maxSelect: 999, cascadeDelete: false, collectionId: spheresCol.id },
				{ name: 'notes', type: 'text', max: 5000 },
				{ name: 'let_go', type: 'bool' }
			],
			[],
			ownRel('spheres', true)
		);
		app.save(assets);
		// The parent is the same collection, so it can only be added once the
		// collection exists.
		assets.fields.add(new RelationField({ name: 'parent', maxSelect: 1, cascadeDelete: false, collectionId: assets.id }));
		assets.addIndex('idx_assets_parent', false, 'parent', '');
		const ap = ownRel('parent');
		const as = ownRel('spheres', true);
		assets.createRule = `${CREATE_OWN} && ${ap.create} && ${as.create}`;
		// Not its own parent.
		assets.updateRule = `${UPDATE_OWN} && ${ap.update} && ${as.update} && (@request.body.parent:isset = false || @request.body.parent != id)`;
		app.save(assets);

		/* ── valuations ──────────────────────────────────────────────── */
		const assetRel = (o = {}) => rel('asset', assets.id, { required: true, cascadeDelete: true, ...o });
		const fixedAsset = {
			create: 'asset.owner = @request.auth.id',
			update: '@request.body.asset:isset = false'
		};
		app.save(
			owned(
				'valuations',
				usersId,
				[
					assetRel(),
					cents('amount_cents', false),
					CURRENCY,
					{ name: 'as_of', type: 'date', required: true },
					{ name: 'source', type: 'text', max: 120 },
					{ name: 'notes', type: 'text', max: 2000 }
				],
				['CREATE INDEX idx_valuations_asset ON valuations (asset, as_of)'],
				fixedAsset
			)
		);

		/* ── asset_links ─────────────────────────────────────────────── */
		app.save(
			owned(
				'asset_links',
				usersId,
				[
					rel('from_org', orgsId, { required: true, cascadeDelete: true }),
					rel('to_asset', assets.id, { required: true, cascadeDelete: true }),
					{ name: 'role', type: 'select', required: true, maxSelect: 1, values: ['Owner', 'Manager', 'Guarantor', 'other'] },
					// Out of 10,000. Only an Owner holds units.
					{ name: 'units', type: 'number', onlyInt: true, min: 0, max: 10000 },
					{ name: 'started', type: 'date' },
					{ name: 'ended', type: 'date' },
					{ name: 'notes', type: 'text', max: 2000 }
				],
				[
					'CREATE UNIQUE INDEX idx_asset_links_pair ON asset_links (from_org, to_asset, role)',
					'CREATE INDEX idx_asset_links_to ON asset_links (to_asset)'
				],
				{
					create: 'from_org.owner = @request.auth.id && to_asset.owner = @request.auth.id',
					update: '@request.body.from_org:isset = false && @request.body.to_asset:isset = false'
				}
			)
		);

		/* ── claims ──────────────────────────────────────────────────── */
		app.save(
			owned(
				'claims',
				usersId,
				[
					assetRel(),
					{
						name: 'kind',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: [
							'Ownership token',
							'Title / provenance',
							'Agreement',
							'Statement',
							'Storage record',
							'Insurance',
							'Movement authorization'
						]
					},
					{ name: 'detail', type: 'text', max: 240 },
					{ name: 'verified', type: 'bool' },
					// Where the proof is: a self-hosted file now, a token later.
					{ name: 'storage_type', type: 'select', maxSelect: 1, values: ['file', 'url', 'token'] },
					{ name: 'locator', type: 'text', max: 1000 },
					// e.g. "sha256:9f86d0…"
					{ name: 'content_hash', type: 'text', max: 200, pattern: '^[a-z0-9-]+:[0-9a-fA-F]+$' }
				],
				['CREATE INDEX idx_claims_asset ON claims (asset)'],
				fixedAsset
			)
		);

		/* ── tasks ───────────────────────────────────────────────────── */
		app.save(
			owned(
				'tasks',
				usersId,
				[
					{ name: 'name', type: 'text', required: true, presentable: true, max: 240 },
					{ name: 'state', type: 'select', required: true, maxSelect: 1, values: ['now', 'soon', 'later', 'done'] },
					// Who or what it is held up by. Works with any state.
					{ name: 'waiting_on', type: 'text', max: 160 },
					rel('who', peopleCol.id),
					// An endeavor key until endeavors are records.
					{ name: 'endeavor', type: 'text', max: 60 },
					rel('sphere', spheresCol.id),
					{ name: 'when', type: 'text', max: 80 },
					{ name: 'due', type: 'date' },
					{ name: 'priority', type: 'select', maxSelect: 1, values: ['high', 'normal', 'low'] },
					{ name: 'notes', type: 'text', max: 5000 }
				],
				[],
				all([ownRel('who'), ownRel('sphere')])
			)
		);

		/* ── liabilities ─────────────────────────────────────────────── */
		app.save(
			owned(
				'liabilities',
				usersId,
				[
					{ name: 'name', type: 'text', required: true, presentable: true, max: 160 },
					{ name: 'type', type: 'select', required: true, maxSelect: 1, values: ['Loan Note', 'Lease', 'Contract', 'Contingent', 'Other'] },
					rel('borrower', orgsId, { required: true }),
					rel('lender', orgsId),
					rel('asset', assets.id),
					cents('start_cents'),
					CURRENCY,
					// Percent a year, e.g. 6.25.
					{ name: 'rate', type: 'number', min: 0, max: 100 },
					cents('payment_cents'),
					{ name: 'frequency', type: 'select', required: true, maxSelect: 1, values: ['Monthly', 'Quarterly', 'Yearly'] },
					{ name: 'months', type: 'number', onlyInt: true, min: 0 },
					{ name: 'started', type: 'date' },
					// Empty: the start date's day. A day a month lacks is its last day.
					{ name: 'due_day', type: 'number', onlyInt: true, min: 0, max: 31 },
					{ name: 'notes', type: 'text', max: 5000 }
				],
				[],
				all([ownRel('borrower'), ownRel('lender'), ownRel('asset')])
			)
		);
		const liabilitiesId = app.findCollectionByNameOrId('liabilities').id;

		/* ── cash_entries ────────────────────────────────────────────── */
		app.save(
			owned(
				'cash_entries',
				usersId,
				[
					rel('org', orgsId, { required: true }),
					{ name: 'label', type: 'text', required: true, max: 160 },
					{
						name: 'type',
						type: 'select',
						required: true,
						maxSelect: 1,
						values: [
							'Cash In',
							'Cash Receivable',
							'Cash Projected',
							'Actual Expense',
							'Accrued Expense',
							'Projected Expense',
							'Payable'
						]
					},
					{ name: 'category', type: 'text', max: 80 },
					cents('amount_cents'),
					CURRENCY,
					// When it happened or is expected; for a monthly line, its first.
					{ name: 'date', type: 'date', required: true },
					{ name: 'frequency', type: 'select', required: true, maxSelect: 1, values: ['Once', 'Monthly'] },
					// When it actually moved. Accrued or payable is not cash out until set.
					{ name: 'paid_on', type: 'date' },
					rel('liability', liabilitiesId),
					{ name: 'notes', type: 'text', max: 2000 }
				],
				['CREATE INDEX idx_cash_entries_date ON cash_entries (owner, date)'],
				all([ownRel('org'), ownRel('liability')])
			)
		);
	},
	(app) => {
		for (const name of ['cash_entries', 'liabilities', 'tasks', 'claims', 'asset_links', 'valuations', 'assets']) {
			try {
				app.delete(app.findCollectionByNameOrId(name));
			} catch (e) {
				// already gone
			}
		}
		// people.spheres back to JSON names.
		const peopleCol = app.findCollectionByNameOrId('people');
		/** @type {Record<string, string[]>} */
		const names = {};
		for (const r of app.findAllRecords('people')) {
			const ids = r.getStringSlice('spheres');
			if (!ids.length) continue;
			names[r.id] = ids
				.map((id) => {
					try {
						return app.findRecordById('spheres', id).getString('name').toLowerCase();
					} catch (e) {
						return '';
					}
				})
				.filter(Boolean);
		}
		peopleCol.fields.removeByName('spheres');
		peopleCol.createRule = CREATE_OWN;
		peopleCol.updateRule = UPDATE_OWN;
		app.save(peopleCol);
		peopleCol.fields.add(new JSONField({ name: 'spheres', maxSize: 4000 }));
		app.save(peopleCol);
		for (const [id, n] of Object.entries(names)) {
			const p = app.findRecordById('people', id);
			p.set('spheres', n);
			app.save(p);
		}
	}
);
