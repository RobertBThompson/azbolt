/// <reference path="../pb_data/types.d.ts" />

/**
 * Chief — wave 1 collections (PocketBase 0.40 JSVM).
 *
 * Built from docs/chief-decisions.md. Lean on purpose: only what the
 * Directory, the ownership spine and Jot need now, with room left for
 * the waves below so none of them needs a table rebuilt.
 *
 * Wave 1 (this file)
 *   people           who someone is. People never own anything (decision 3);
 *                    each stands behind an organization.
 *   organizations    every holder: an individual (the Chief's own is_chief),
 *                    a household (decision 14), a business, a trust...
 *   org_links        organization → organization, with a role and, for an
 *                    Owner, share units out of 10,000 (decisions 2, 4, 5).
 *                    Robert's org and the spouse's org each own 5000 of
 *                    Household.
 *   spheres          areas of a life.
 *   sphere_overlaps  one row per related pair, 50 or 25; no row means no
 *                    overlap (decision 10).
 *   jots             raw capture: Throw it, Sphere it, Task it (decision 1).
 *
 * Planned next waves (not created here)
 *   assets       optional `parent` (self-relation) + `value_mode` whole | parts
 *                (decision 6). No stored value on the asset itself.
 *   valuations   asset, amount_cents (int), currency (ISO 4217, default USD),
 *                date, source. Current value = latest valuation; no valuation
 *                means "Needs value", never $0 (decisions 4, 7, 13).
 *   asset_links  organization or asset → asset, role, units out of 10,000
 *                (decision 5); never a stored current value.
 *   claims       proof for an asset: storage { type, locator } + content_hash
 *                (sha256 etc.), no file blob, so self-hosted now and ERC-721
 *                later is a new storage type, not a new table (decision 12).
 *   tasks        state now | soon | later | done, optional waiting_on, due
 *                date and priority kept separate (decision 8).
 *   money        liabilities and cash entries; every amount is amount_cents
 *                (integer) + currency, accrued is not cash out until paid,
 *                schedules are computed from start + frequency + due day,
 *                never stored (decisions 9, 13, 15).
 *
 * Every collection carries a required `owner` (the account) and is walled
 * to it by its API rules (decision 11). Sharing with other parties is not
 * done in Chief; it goes out to CHAIM.
 */

const OWNER_ONLY = 'owner = @request.auth.id';
const CREATE_OWN = "@request.auth.id != '' && owner = @request.auth.id";
// An update may not hand a row to another account.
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
 * @param {string} name
 * @param {string} usersId
 * @param {any[]} fields
 * @param {string[]} [indexes]
 * @param {{ create?: string, update?: string }} [extra] conditions added to the
 *   owner rules, e.g. that a relation points at this account's own rows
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

migrate(
	(app) => {
		const usersId = app.findCollectionByNameOrId('users').id;

		const people = owned(
			'people',
			usersId,
			[
				{ name: 'first_name', type: 'text', required: true, presentable: true, max: 80 },
				{ name: 'last_name', type: 'text', max: 80 },
				{ name: 'email', type: 'email' },
				{ name: 'phone', type: 'text', max: 40 },
				// Read and written by apps/chief/src/lib/pb.js today.
				{ name: 'role', type: 'text', max: 120 },
				{ name: 'relationship', type: 'text', max: 80 },
				{ name: 'notes', type: 'text', max: 5000 },
				{ name: 'archived', type: 'bool' }
			]
		);
		app.save(people);

		const organizations = owned(
			'organizations',
			usersId,
			[
				{ name: 'name', type: 'text', required: true, presentable: true, max: 120 },
				{
					name: 'kind',
					type: 'select',
					required: true,
					maxSelect: 1,
					values: ['individual', 'household', 'business', 'trust', 'nonprofit', 'other']
				},
				// The account's own individual organization: "your net worth" is its net worth.
				{ name: 'is_chief', type: 'bool' },
				// Who stands behind an individual organization.
				{
					name: 'person',
					type: 'relation',
					maxSelect: 1,
					cascadeDelete: false,
					collectionId: people.id
				},
				// Short line under the name; pb.js reads and writes it.
				{ name: 'blurb', type: 'text', max: 240 },
				{ name: 'notes', type: 'text', max: 5000 },
				{ name: 'archived', type: 'bool' }
			],
			[
				'CREATE UNIQUE INDEX idx_organizations_owner_name ON organizations (owner, name)',
				// At most one Chief organization per account.
				'CREATE UNIQUE INDEX idx_organizations_one_chief ON organizations (owner) WHERE is_chief = TRUE'
			],
			// The person behind it has to be one of this account's own people.
			{
				create: "(person = '' || person.owner = @request.auth.id)",
				update:
					"(@request.body.person:isset = false || @request.body.person = '' || @request.body.person.owner = @request.auth.id)"
			}
		);
		app.save(organizations);

		const orgLinks = owned(
			'org_links',
			usersId,
			[
				{
					name: 'from_org',
					type: 'relation',
					required: true,
					maxSelect: 1,
					cascadeDelete: true,
					collectionId: organizations.id
				},
				{
					name: 'to_org',
					type: 'relation',
					required: true,
					maxSelect: 1,
					cascadeDelete: true,
					collectionId: organizations.id
				},
				{
					name: 'role',
					type: 'select',
					required: true,
					maxSelect: 1,
					values: ['Owner', 'Manager', 'Guarantor', 'Member', 'other']
				},
				// Owner share out of 10,000 (basis points). Only an Owner holds units.
				{ name: 'units', type: 'number', onlyInt: true, min: 0, max: 10000 },
				{ name: 'started', type: 'date' },
				{ name: 'ended', type: 'date' },
				{ name: 'notes', type: 'text', max: 5000 }
			],
			[
				'CREATE INDEX idx_org_links_from ON org_links (from_org)',
				'CREATE INDEX idx_org_links_to ON org_links (to_org)'
			],
			// Both ends are this account's own organizations, and not the same
			// one. The ends are fixed: a different holder is a different link.
			{
				create:
					'from_org != to_org && from_org.owner = @request.auth.id && to_org.owner = @request.auth.id',
				update: '@request.body.from_org:isset = false && @request.body.to_org:isset = false'
			}
		);
		app.save(orgLinks);

		const spheres = owned(
			'spheres',
			usersId,
			[
				{ name: 'name', type: 'text', required: true, presentable: true, max: 80 },
				{ name: 'color', type: 'text', max: 32 },
				{ name: 'icon', type: 'text', max: 64 },
				{ name: 'sort', type: 'number', onlyInt: true },
				{ name: 'archived', type: 'bool' }
			],
			['CREATE UNIQUE INDEX idx_spheres_owner_name ON spheres (owner, name)']
		);
		app.save(spheres);

		const overlaps = owned(
			'sphere_overlaps',
			usersId,
			[
				{
					name: 'sphere_a',
					type: 'relation',
					required: true,
					maxSelect: 1,
					cascadeDelete: true,
					collectionId: spheres.id
				},
				{
					name: 'sphere_b',
					type: 'relation',
					required: true,
					maxSelect: 1,
					cascadeDelete: true,
					collectionId: spheres.id
				},
				{ name: 'overlap', type: 'select', required: true, maxSelect: 1, values: ['50', '25'] }
			],
			[
				// One row per pair, whichever way round it was entered.
				'CREATE UNIQUE INDEX idx_sphere_overlaps_pair ON sphere_overlaps (min(sphere_a, sphere_b), max(sphere_a, sphere_b))'
			],
			// Two of this account's own spheres, not the same one. The pair is
			// fixed; only the overlap changes.
			{
				create:
					'sphere_a != sphere_b && sphere_a.owner = @request.auth.id && sphere_b.owner = @request.auth.id',
				update: '@request.body.sphere_a:isset = false && @request.body.sphere_b:isset = false'
			}
		);
		app.save(overlaps);

		const jots = owned('jots', usersId, [
			{ name: 'text', type: 'text', required: true, max: 10000 },
			{
				name: 'status',
				type: 'select',
				required: true,
				maxSelect: 1,
				values: ['open', 'thrown', 'sphered', 'tasked']
			},
			{
				name: 'spheres',
				type: 'relation',
				maxSelect: 999,
				cascadeDelete: false,
				collectionId: spheres.id
			},
			// Where it was jotted from (an asset, a person, a plan) and what it became.
			{ name: 'source_type', type: 'text', max: 40 },
			{ name: 'source_id', type: 'text', max: 40 },
			{ name: 'result_type', type: 'text', max: 40 },
			{ name: 'result_id', type: 'text', max: 40 }
		], [], {
			// Only this account's own spheres.
			create: '(spheres:length = 0 || spheres.owner = @request.auth.id)',
			update:
				'(@request.body.spheres:isset = false || @request.body.spheres:length = 0 || @request.body.spheres.owner = @request.auth.id)'
		});
		app.save(jots);
	},
	(app) => {
		for (const name of [
			'jots',
			'sphere_overlaps',
			'spheres',
			'org_links',
			'organizations',
			'people'
		]) {
			try {
				app.delete(app.findCollectionByNameOrId(name));
			} catch (e) {
				// already gone
			}
		}
	}
);
