/**
 * Does this PocketBase match what Chief's client expects?
 *
 * The repo and the server drifted apart once already: the checked-in
 * schema described spheres and people while the client called people
 * and organizations, and nothing said so until a screen came back
 * empty. This says so.
 *
 *   node infra/pocketbase/check-schema.mjs http://127.0.0.1:8092
 *
 * Reads only. It needs a superuser to list collections; set
 * PB_SUPERUSER and PB_PASSWORD, or it will ask.
 */
import { createInterface } from 'node:readline/promises';
import { stdin, stdout, argv, env, exit } from 'node:process';

/** What each collection must have for the client to work. */
const EXPECTED = {
	spheres: ['name', 'blurb', 'hue', 'parent', 'retired', 'archived', 'owner'],
	organizations: [
		'name',
		'code',
		'charter',
		'blurb',
		'spheres',
		'controlled_by',
		'is_self',
		'units',
		'archived',
		'owner'
	],
	people: [
		'first_name',
		'last_name',
		'role',
		'relationship',
		'email',
		'phone',
		'notes',
		'organization',
		'spheres',
		'archived',
		'owner'
	],
	jots: [
		'text',
		'organization',
		'sphere',
		'sphered',
		'cleared',
		'task',
		'people',
		'archived',
		'owner'
	],
	asset_categories: ['name', 'kind', 'archived', 'owner'],
	assets: [
		'name',
		'category',
		'blurb',
		'quantity',
		'rights',
		'period',
		'tangibility',
		'liquidity',
		'inventory',
		'storage',
		'notes',
		'units',
		'valuation',
		'parent',
		'let_go',
		'state',
		'fixed',
		'from_plan',
		'count_unit',
		'rate',
		'rise_when_done',
		'archived',
		'owner'
	],
	valuations: [
		'asset',
		'amount',
		'currency',
		'valued_on',
		'note',
		'count',
		'count_unit',
		'task',
		'done_by',
		'added',
		'owner'
	],
	ownerships: [
		'holder_org',
		'holder_asset',
		'held_org',
		'held_asset',
		'role',
		'units',
		'since',
		'endeavor',
		'archived',
		'owner'
	],
	liabilities: [
		'name',
		'type',
		'borrower',
		'lender',
		'asset',
		'start_amount',
		'balance',
		'payment',
		'currency',
		'rate',
		'frequency',
		'months',
		'due_day',
		'started',
		'notes',
		'archived',
		'owner'
	],
	asset_events: [
		'asset',
		'type',
		'detail',
		'amount',
		'currency',
		'happened_on',
		'archived',
		'owner'
	],
	endeavors: [
		'name',
		'outcome',
		'organization',
		'stage',
		'sphere',
		'general',
		'from_plan',
		'archived',
		'owner'
	],
	plans: [
		'sphere',
		'title',
		'purpose',
		'summary',
		'does',
		'runs',
		'ownership',
		'operations',
		'goals',
		'archived',
		'owner'
	],
	rules: [
		'text',
		'organizations',
		'endeavor',
		'watch',
		'repeats',
		'guards',
		'outcome',
		'outcome_on',
		'archived',
		'owner'
	],
	tasks: [
		'name',
		'state',
		'waiting_on',
		'due',
		'done_on',
		'endeavor',
		'organization',
		'done_by',
		'from_jot',
		'notes',
		'asset',
		'effort',
		'gain',
		'gain_count',
		'rise',
		'currency',
		'archived',
		'owner'
	],
	sphere_overlaps: ['a', 'b', 'share', 'owner'],
	claims: [
		'asset',
		'kind',
		'title',
		'source',
		'storage',
		'location',
		'file',
		'file_name',
		'size',
		'hash',
		'checked_on',
		'archived',
		'owner'
	],
	cash_entries: [
		'label',
		'organization',
		'type',
		'category',
		'amount',
		'currency',
		'frequency',
		'date',
		'settles',
		'period',
		'liability',
		'asset',
		'account',
		'archived',
		'owner'
	]
};

/** Every collection holding a person's records is owner-scoped, all five ways. */
const RULES = ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule'];

const base = (argv[2] ?? 'http://127.0.0.1:8092').replace(/\/$/, '');

const ask = async (q, hide = false) => {
	const rl = createInterface({ input: stdin, output: stdout, terminal: true });
	if (hide) stdout.write(q);
	const answer = hide ? await rl.question('') : await rl.question(q);
	rl.close();
	return answer.trim();
};

const email = env.PB_SUPERUSER || (await ask('Superuser email: '));
const password = env.PB_PASSWORD || (await ask('Password: ', true));

const res = await fetch(`${base}/api/collections/_superusers/auth-with-password`, {
	method: 'POST',
	headers: { 'Content-Type': 'application/json' },
	body: JSON.stringify({ identity: email, password })
});
if (!res.ok) {
	console.error(`Could not sign in to ${base}: ${res.status} ${await res.text()}`);
	exit(1);
}
const { token } = await res.json();

const list = await fetch(`${base}/api/collections?perPage=200`, {
	headers: { Authorization: token }
});
const { items } = await list.json();
const byName = Object.fromEntries(items.map((c) => [c.name, c]));

let faults = 0;
const fault = (line) => {
	faults += 1;
	console.log(`  ✗ ${line}`);
};

for (const [name, fields] of Object.entries(EXPECTED)) {
	console.log(`${name}`);
	const c = byName[name];
	if (!c) {
		fault('missing');
		continue;
	}
	const have = new Set((c.fields ?? []).map((f) => f.name));
	const missing = fields.filter((f) => !have.has(f));
	if (missing.length) fault(`missing fields: ${missing.join(', ')}`);
	const extra = [...have].filter(
		(f) => !fields.includes(f) && !['id', 'created', 'updated'].includes(f)
	);
	if (extra.length) console.log(`  · also has: ${extra.join(', ')}`);
	for (const rule of RULES) {
		const v = c[rule];
		if (typeof v !== 'string' || !v.includes('@request.auth.id')) {
			fault(`${rule} is ${v === null ? 'open to everyone' : JSON.stringify(v)}`);
		}
	}
	if (!faults) console.log('  ✓ as expected');
}

/* The fixed things the server itself refuses to lose: the Money
   category, and each person's one fixed money account. */
const holds = [
	['asset_categories', 'deleteRule', "kind != 'money'"],
	['asset_categories', 'updateRule', "kind != 'money'"],
	['assets', 'deleteRule', 'fixed = false'],
	['assets', 'updateRule', 'fixed = false']
];
console.log('fixed records');
for (const [name, rule, part] of holds) {
	const v = byName[name]?.[rule];
	if (typeof v !== 'string' || !v.includes(part)) fault(`${name}.${rule} does not hold ${part}`);
}
if (!(byName.assets?.indexes ?? []).some((i) => i.includes('idx_assets_owner_fixed'))) {
	fault('assets has no one-fixed-account-per-person index');
}

const users = byName.users;
if (users) {
	console.log('users');
	/* Open on purpose for now: friends are getting accounts before any
	   of this is public. It is listed rather than counted as a fault so
	   that the state is deliberate and visible every time. */
	/* PocketBase: an empty rule lets anyone in; null leaves it to admins. */
	console.log(
		users.createRule === ''
			? '  · sign-up is open to anyone — deliberate while testing, close it before wider use'
			: users.createRule === null
				? '  · sign-up is closed: only an admin can make an account'
				: `  · sign-up is restricted: ${JSON.stringify(users.createRule)}`
	);
}

console.log(faults ? `\n${faults} to fix.` : '\nSchema matches.');
exit(faults ? 1 : 0);
