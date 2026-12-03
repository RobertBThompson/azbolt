/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 7 (PocketBase 0.40 JSVM): Money as a budget, not a ledger
 * (decision 32).
 *
 *   assets.money_kind       optional: bank, savings, brokerage,
 *                           crypto_wallet, or cash. Only meaningful on a
 *                           Money asset.
 *   assets.review_cadence   optional: daily, weekly or monthly. How often
 *                           the Chief means to update that account's
 *                           balance.
 *   cash_entries.asset      optional: the asset a payment is tied to
 *                           (a car payment to the car).
 *   cash_entries.from_account  optional: the Money asset it is paid from.
 *
 * The app requires a payment to be tied to an asset or a liability (the
 * liability field is already on cash_entries). The schema leaves both
 * relations optional, so older untied entries can stay. Every new
 * relation must point at the owner's own records. Nothing is deleted
 * when the related row is.
 *
 * Way back: the four fields are dropped and the cash_entries rules lose
 * the two new owner checks. Nothing else changes.
 */

/** @param {string} f @param {boolean} [multi] */
function ownRel(f, multi = false) {
	const empty = multi ? `${f}:length = 0` : `${f} = ''`;
	const bodyEmpty = multi ? `@request.body.${f}:length = 0` : `@request.body.${f} = ''`;
	return {
		create: `(${empty} || ${f}.owner = @request.auth.id)`,
		update: `(@request.body.${f}:isset = false || ${bodyEmpty} || @request.body.${f}.owner = @request.auth.id)`
	};
}

const ASSET = ownRel('asset');
const FROM = ownRel('from_account');


/** @param {string} rule @param {string} part */
function strip(rule, part) {
	const bits = String(rule || '')
		.split(' && ')
		.map((s) => s.trim())
		.filter((s) => s && s !== part);
	return bits.join(' && ');
}

migrate(
	(app) => {
		const assets = app.findCollectionByNameOrId('assets');
		assets.fields.add(
			new SelectField({
				name: 'money_kind',
				values: ['bank', 'savings', 'brokerage', 'crypto_wallet', 'cash'],
				maxSelect: 1
			})
		);
		assets.fields.add(
			new SelectField({
				name: 'review_cadence',
				values: ['daily', 'weekly', 'monthly'],
				maxSelect: 1
			})
		);
		app.save(assets);

		const cash = app.findCollectionByNameOrId('cash_entries');
		cash.fields.add(
			new RelationField({
				name: 'asset',
				maxSelect: 1,
				cascadeDelete: false,
				collectionId: assets.id
			})
		);
		cash.fields.add(
			new RelationField({
				name: 'from_account',
				maxSelect: 1,
				cascadeDelete: false,
				collectionId: assets.id
			})
		);
		cash.createRule = `${cash.createRule} && ${ASSET.create} && ${FROM.create}`;
		cash.updateRule = `${cash.updateRule} && ${ASSET.update} && ${FROM.update}`;
		app.save(cash);
	},
	(app) => {
		const cash = app.findCollectionByNameOrId('cash_entries');
		cash.createRule = strip(strip(cash.createRule, FROM.create), ASSET.create);
		cash.updateRule = strip(strip(cash.updateRule, FROM.update), ASSET.update);
		cash.fields.removeByName('from_account');
		cash.fields.removeByName('asset');
		app.save(cash);

		const assets = app.findCollectionByNameOrId('assets');
		assets.fields.removeByName('review_cadence');
		assets.fields.removeByName('money_kind');
		app.save(assets);
	}
);
