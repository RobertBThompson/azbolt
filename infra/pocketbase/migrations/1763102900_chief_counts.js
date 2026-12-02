// PocketBase runs these in its own JS runtime, where `migrate`,
// `NumberField`, `TextField` and `app` are globals. They are not Node
// modules.

/**
 * Counts and rates (stakes and sight, step 4).
 *
 * Robert, 2 Dec: "We want metrics, but also I don't think we want so
 * many metrics that don't speak to each other in math." So every value
 * stays in dollars, and an asset may also be counted in its own unit
 * with a rate: Household Goodwill in tokens, 1 token = $100.
 *
 * - `assets.count_unit`: what one of it is called ("token"). Empty: not
 *   counted. The count itself is the asset's `quantity`.
 * - `assets.rate`: what one is worth, in cents. Not whole cents only:
 *   a point can be worth a tenth of a cent.
 * - `valuations.count` and `valuations.count_unit`: the count behind a
 *   value, and what it was counted in then, so the history reads
 *   "5 tokens, then 6". A value with no unit was not a count.
 * - `assets.liquidity` gains "Never cashed": worth something, but never
 *   sold or spent (goodwill). It counts in Value like anything else,
 *   and the widget says how much of Value it is.
 */
migrate(
	function (app) {
		const assets = app.findCollectionByNameOrId('assets');
		let changed = false;
		if (!assets.fields.getByName('count_unit')) {
			assets.fields.add(new TextField({ name: 'count_unit', max: 40 }));
			changed = true;
		}
		if (!assets.fields.getByName('rate')) {
			assets.fields.add(new NumberField({ name: 'rate', min: 0 }));
			changed = true;
		}
		/* Set as a plain list, as 1763102300 does for stages: the list
		   PocketBase hands back is not a JavaScript array. */
		const liquidity = assets.fields.getByName('liquidity');
		if (liquidity) {
			liquidity.values = ['Liquid', 'Not liquid', 'Never cashed'];
			changed = true;
		}
		if (changed) app.save(assets);

		const values = app.findCollectionByNameOrId('valuations');
		changed = false;
		if (!values.fields.getByName('count')) {
			values.fields.add(new NumberField({ name: 'count', min: 0 }));
			changed = true;
		}
		if (!values.fields.getByName('count_unit')) {
			values.fields.add(new TextField({ name: 'count_unit', max: 40 }));
			changed = true;
		}
		if (changed) app.save(values);
	},
	function (app) {
		const assets = app.findCollectionByNameOrId('assets');
		for (const r of app.findAllRecords('assets')) {
			if (r.get('liquidity') === 'Never cashed') {
				r.set('liquidity', 'Not liquid');
				app.save(r);
			}
		}
		const liquidity = assets.fields.getByName('liquidity');
		if (liquidity) liquidity.values = ['Liquid', 'Not liquid'];
		for (const name of ['count_unit', 'rate'])
			if (assets.fields.getByName(name)) assets.fields.removeByName(name);
		app.save(assets);
		const values = app.findCollectionByNameOrId('valuations');
		for (const name of ['count', 'count_unit'])
			if (values.fields.getByName(name)) values.fields.removeByName(name);
		app.save(values);
	}
);
