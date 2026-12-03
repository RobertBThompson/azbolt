/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 8 (PocketBase 0.40 JSVM): asset category management,
 * Receipt claims, and Money payments with a kind, a required account,
 * and income (decisions 32–33).
 *
 *   claims.kind            gains 'Receipt' (proof of purchase).
 *   asset_categories       the Chief's own category list: a name and a
 *                          slug, plus `retired` for a built-in category
 *                          that was deleted. Money is not stored here
 *                          and cannot be retired.
 *   cash_entries.payment_kind   loan, bill, insurance, upkeep, or income.
 *   cash_entries.payee_org      optional: who a bill is paid to, or the
 *                               source of incoming money.
 *   cash_entries.to_account     optional: the Money asset income lands in.
 *   cash_entries.covered_asset  optional: what an insurance policy covers.
 *
 * Every new relation must point at the owner's own records. Nothing is
 * deleted when the related row is. Older cash rows can leave the new
 * fields empty.
 *
 * Way back: the new fields and the collection are dropped, and Receipt
 * is taken off the kind list. Existing receipt rows are left as-is so
 * a down does not have to rewrite claims.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
const UPDATE_OWN =
	'owner = @request.auth.id && (@request.body.owner:isset = false || @request.body.owner = @request.auth.id)';

/** @param {string} f */
function ownRel(f) {
	return {
		create: `(${f} = '' || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || @request.body.${f} = '' || @request.body.${f}.owner = @request.auth.id)`
	};
}

/** @param {string} rule @param {string} part */
function strip(rule, part) {
	const bits = String(rule || '')
		.split(' && ')
		.map((s) => s.trim())
		.filter((s) => s && s !== part);
	return bits.join(' && ');
}

const PAYEE = ownRel('payee_org');
const TO = ownRel('to_account');
const COVERED = ownRel('covered_asset');

const RECEIPT = 'Receipt';
const KINDS = ['loan', 'bill', 'insurance', 'upkeep', 'income'];

migrate(
	(app) => {
		const claims = app.findCollectionByNameOrId('claims');
		const kind = claims.fields.getByName('kind');
		if (kind && Array.isArray(kind.values) && !kind.values.includes(RECEIPT)) {
			kind.values = [...kind.values, RECEIPT];
			app.save(claims);
		}

		const usersId = app.findCollectionByNameOrId('users').id;
		app.save(
			new Collection({
				type: 'base',
				name: 'asset_categories',
				listRule: OWNER_ONLY,
				viewRule: OWNER_ONLY,
				createRule: CREATE_OWN,
				updateRule: UPDATE_OWN,
				deleteRule: OWNER_ONLY,
				fields: [
					{ name: 'slug', type: 'text', required: true, presentable: false, min: 1, max: 60, pattern: '^[a-z0-9-]+$' },
					{ name: 'name', type: 'text', required: true, presentable: true, min: 1, max: 80 },
					{ name: 'retired', type: 'bool' },
					{ name: 'owner', type: 'relation', required: true, maxSelect: 1, cascadeDelete: true, collectionId: usersId },
					{ name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
					{ name: 'updated', type: 'autodate', onCreate: true, onUpdate: true }
				],
				indexes: [
					'CREATE INDEX idx_asset_categories_owner ON asset_categories (owner)',
					'CREATE UNIQUE INDEX idx_asset_categories_owner_slug ON asset_categories (owner, slug)'
				]
			})
		);

		const orgs = app.findCollectionByNameOrId('organizations');
		const assets = app.findCollectionByNameOrId('assets');
		const cash = app.findCollectionByNameOrId('cash_entries');
		cash.fields.add(
			new SelectField({
				name: 'payment_kind',
				values: KINDS,
				maxSelect: 1
			})
		);
		cash.fields.add(
			new RelationField({
				name: 'payee_org',
				maxSelect: 1,
				cascadeDelete: false,
				collectionId: orgs.id
			})
		);
		cash.fields.add(
			new RelationField({
				name: 'to_account',
				maxSelect: 1,
				cascadeDelete: false,
				collectionId: assets.id
			})
		);
		cash.fields.add(
			new RelationField({
				name: 'covered_asset',
				maxSelect: 1,
				cascadeDelete: false,
				collectionId: assets.id
			})
		);
		cash.createRule = `${cash.createRule} && ${PAYEE.create} && ${TO.create} && ${COVERED.create}`;
		cash.updateRule = `${cash.updateRule} && ${PAYEE.update} && ${TO.update} && ${COVERED.update}`;
		app.save(cash);
	},
	(app) => {
		const cash = app.findCollectionByNameOrId('cash_entries');
		cash.createRule = strip(strip(strip(cash.createRule, PAYEE.create), TO.create), COVERED.create);
		cash.updateRule = strip(strip(strip(cash.updateRule, PAYEE.update), TO.update), COVERED.update);
		cash.fields.removeByName('covered_asset');
		cash.fields.removeByName('to_account');
		cash.fields.removeByName('payee_org');
		cash.fields.removeByName('payment_kind');
		app.save(cash);

		try {
			app.delete(app.findCollectionByNameOrId('asset_categories'));
		} catch (e) {
			/* already gone */
		}

		const claims = app.findCollectionByNameOrId('claims');
		const kind = claims.fields.getByName('kind');
		if (kind && Array.isArray(kind.values) && kind.values.includes(RECEIPT)) {
			kind.values = kind.values.filter((/** @type {string} */ v) => v !== RECEIPT);
			app.save(claims);
		}
	}
);
