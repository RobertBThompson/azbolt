/**
 * Does a whole account hold together — and come apart cleanly?
 *
 * Makes two accounts. As the first, writes one record in every
 * collection Chief keeps, the way the app writes them. Then checks:
 *
 *   1. every collection accepted its record (so every migration ran,
 *      and the app and the server agree on the fields);
 *   2. the second account can list none of it, in any collection;
 *   3. deleting the first account's records in the app's own order
 *      succeeds, and nothing owned by it is left behind.
 *
 *   node infra/pocketbase/check-account.mjs http://127.0.0.1:8092
 *
 * It creates accounts named account-check-a@… and -b@… on the
 * instance you point it at and removes them at the end. Do not run it
 * against a server real people are using.
 */
import { argv, env, exit } from 'node:process';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const base = (argv[2] ?? 'http://127.0.0.1:8092').replace(/\/$/, '');
const stamp = Date.now();
const NOON = '2026-01-15 12:00:00.000Z';

/* The app's own order for deleting: children before what they point at.
   Keep in step with OWNED in apps/chief/src/lib/pb.js. */
const OWNED = [
	'rules',
	'plans',
	'sphere_overlaps',
	'claims',
	'tasks',
	'endeavors',
	'cash_entries',
	'liabilities',
	'ownerships',
	'asset_events',
	'valuations',
	'assets',
	'asset_categories',
	'jots',
	'people',
	'organizations',
	'spheres'
];

const ask = async (q) => {
	const rl = createInterface({ input: stdin, output: stdout, terminal: true });
	const a = await rl.question(q);
	rl.close();
	return a.trim();
};

/** @param {string} path @param {RequestInit & { token?: string }} [opts] */
async function call(path, opts = {}) {
	const { token, ...rest } = opts;
	const res = await fetch(`${base}${path}`, {
		...rest,
		headers: {
			'Content-Type': 'application/json',
			...(token ? { Authorization: token } : {}),
			...(rest.headers ?? {})
		}
	});
	const text = await res.text();
	let body = null;
	try {
		body = text ? JSON.parse(text) : null;
	} catch {
		body = text;
	}
	return { status: res.status, ok: res.ok, body };
}

let faults = 0;
const ok = (line) => console.log(`  ✓ ${line}`);
const bad = (line) => {
	faults += 1;
	console.log(`  ✗ ${line}`);
};

const superEmail = env.PB_SUPERUSER || (await ask('Superuser email: '));
const superPass = env.PB_PASSWORD || (await ask('Password: '));
const su = await call('/api/collections/_superusers/auth-with-password', {
	method: 'POST',
	body: JSON.stringify({ identity: superEmail, password: superPass })
});
if (!su.ok) {
	console.error(`Could not sign in as superuser: ${su.status}`);
	exit(1);
}
const suToken = su.body.token;

console.log(`Checking ${base}\n`);

const ACCOUNTS = ['a', 'b'].map((l) => ({
	label: l.toUpperCase(),
	email: `account-check-${l}-${stamp}@example.invalid`,
	password: 'check-pass-1234',
	id: '',
	token: ''
}));
for (const a of ACCOUNTS) {
	const made = await call('/api/collections/users/records', {
		method: 'POST',
		token: suToken,
		body: JSON.stringify({
			email: a.email,
			password: a.password,
			passwordConfirm: a.password,
			name: `Account check ${a.label}`
		})
	});
	if (!made.ok) {
		console.error(
			`Could not create account ${a.label}: ${made.status} ${JSON.stringify(made.body)}`
		);
		exit(1);
	}
	a.id = made.body.id;
	const auth = await call('/api/collections/users/auth-with-password', {
		method: 'POST',
		body: JSON.stringify({ identity: a.email, password: a.password })
	});
	a.token = auth.body.token;
}
const [A, B] = ACCOUNTS;

/* ── 1. One record in every collection, as the app writes them ─────── */

console.log('Writing one of everything as A');
/** @type {Record<string, string>} */
const made = {};
/** @param {string} coll @param {Record<string, any>} body */
async function write(coll, body) {
	const res = await call(`/api/collections/${coll}/records`, {
		method: 'POST',
		token: A.token,
		body: JSON.stringify({ ...body, owner: A.id })
	});
	if (!res.ok) {
		bad(`${coll}: ${res.status} ${JSON.stringify(res.body?.data ?? res.body)}`);
		return '';
	}
	ok(coll);
	made[coll] = res.body.id;
	return res.body.id;
}

/**
 * Read a record back and say which fields the server did not keep.
 *
 * PocketBase drops a field it does not know without a word, so a write
 * that succeeds proves nothing about a field a migration was meant to
 * add. On 16 Nov a server started before the pull took the Money
 * category's `kind` and a cash entry's `asset` and `account`, kept none
 * of them, and every write here still passed.
 *
 * @param {string} coll @param {string} id @param {Record<string, unknown>} want
 */
async function kept(coll, id, want) {
	if (!id) return false;
	const res = await call(`/api/collections/${coll}/records/${id}`, { token: A.token });
	const lost = Object.entries(want)
		.filter(([k, v]) => !res.ok || res.body?.[k] !== v)
		.map(([k]) => k);
	if (lost.length) {
		bad(
			`${coll}: the server did not keep ${lost.join(', ')}. A migration has not applied: ` +
				'restart PocketBase after the pull has finished, and check only one is running.'
		);
		return false;
	}
	ok(`${coll}: ${Object.keys(want).join(', ')} kept`);
	return true;
}

const sphere = await write('spheres', { name: `Check ${stamp}`, hue: '' });
const sphere2 = await call('/api/collections/spheres/records', {
	method: 'POST',
	token: A.token,
	body: JSON.stringify({ name: `Check other ${stamp}`, hue: '', owner: A.id })
});
if (sphere && sphere2.ok) {
	const [a, b] = [sphere, sphere2.body.id].sort();
	await write('sphere_overlaps', { a, b, share: '50' });
} else bad('second sphere: could not make one to overlap');
/* 1763102600: a sphere can sit inside another, as a branch. */
if (sphere && sphere2.ok) {
	const branched = await call(`/api/collections/spheres/records/${sphere2.body.id}`, {
		method: 'PATCH',
		token: A.token,
		body: JSON.stringify({ parent: sphere })
	});
	branched.ok && branched.body?.parent === sphere
		? ok('spheres: a branch keeps its parent (1763102600)')
		: bad(
				'spheres: parent not kept. A migration has not applied: restart PocketBase after the pull.'
			);
}
const org = await write('organizations', {
	name: `Check me ${stamp}`,
	code: 'C',
	is_self: true,
	spheres: sphere ? [sphere] : []
});
const org2 = await call('/api/collections/organizations/records', {
	method: 'POST',
	token: A.token,
	body: JSON.stringify({ name: `Check bank ${stamp}`, code: 'B', owner: A.id })
});
const lender = org2.ok ? org2.body.id : '';
if (!org2.ok) bad(`second organization: ${org2.status} ${JSON.stringify(org2.body?.data)}`);
const twice = await call('/api/collections/organizations/records', {
	method: 'POST',
	token: A.token,
	body: JSON.stringify({ name: `Check second me ${stamp}`, code: 'C', is_self: true, owner: A.id })
});
if (twice.ok) {
	bad('a second "you" was accepted: the one-per-account index is missing');
	await call(`/api/collections/organizations/records/${twice.body.id}`, {
		method: 'DELETE',
		token: A.token
	});
} else ok('a second "you" is refused');

await write('people', {
	first_name: 'Check',
	last_name: 'Person',
	spheres: sphere ? [sphere] : []
});
const jot = await write('jots', {
	text: 'A check jot',
	organization: org,
	sphere: sphere || undefined,
	sphered: NOON
});
/* 1763102200: a sphered jot names one sphere, and leaves the Task it
   queue when it is cleared. */
if (jot) {
	await kept('jots', jot, sphere ? { sphere } : { organization: org });
	const cleared = await call(`/api/collections/jots/records/${jot}`, {
		method: 'PATCH',
		token: A.token,
		body: JSON.stringify({ cleared: NOON })
	});
	if (cleared.ok && (await kept('jots', jot, { cleared: NOON })))
		ok('jots: sphere and cleared kept (1763102200)');
	else if (!cleared.ok) bad(`jots: could not be cleared (${cleared.status})`);
}
const category = await write('asset_categories', { name: `Check ${stamp}` });
/* The fixed Money category: made once, and neither renamed nor deleted. */
let moneyCategory = '';
{
	const m = await call('/api/collections/asset_categories/records', {
		method: 'POST',
		token: A.token,
		body: JSON.stringify({ name: 'Money', kind: 'money', owner: A.id })
	});
	if (!m.ok) bad(`asset_categories: could not make the Money category (${m.status})`);
	else if (await kept('asset_categories', m.body.id, { kind: 'money' })) {
		/* Without the marker the rules below have nothing to hold on to,
		   and their two failures would only repeat the one above. */
		moneyCategory = m.body.id;
		ok('asset_categories: Money category made');
		const rename = await call(`/api/collections/asset_categories/records/${m.body.id}`, {
			method: 'PATCH',
			token: A.token,
			body: JSON.stringify({ name: 'Renamed' })
		});
		rename.ok
			? bad('asset_categories: Money was renamed')
			: ok('asset_categories: Money cannot be renamed');
		const gone = await call(`/api/collections/asset_categories/records/${m.body.id}`, {
			method: 'DELETE',
			token: A.token
		});
		gone.ok
			? bad('asset_categories: Money was deleted')
			: ok('asset_categories: Money cannot be deleted');
	}
}
const asset = await write('assets', {
	name: 'Check asset',
	category,
	quantity: 1,
	units: 10000,
	valuation: 'whole',
	state: 'Soon'
});
await kept('assets', asset, { state: 'Soon' });
/* A money account is an asset in the Money category. */
const account = moneyCategory
	? await write('assets', {
			name: 'Check account',
			category: moneyCategory,
			quantity: 1,
			units: 10000,
			valuation: 'whole'
		})
	: asset;

/* Each person's one fixed money account: it can be renamed and moved
   between Now, Soon and Later, and nothing else. It goes only with the
   person, when their sign-in is deleted. */
if (moneyCategory) {
	const body = (/** @type {Record<string, unknown>} */ extra) =>
		JSON.stringify({
			category: moneyCategory,
			quantity: 1,
			units: 10000,
			valuation: 'whole',
			fixed: true,
			owner: A.id,
			...extra
		});
	const f = await call('/api/collections/assets/records', {
		method: 'POST',
		token: A.token,
		body: body({ name: 'Check fixed', state: 'Now' })
	});
	if (!f.ok) bad(`assets: could not make the fixed account (${f.status})`);
	else if (await kept('assets', f.body.id, { fixed: true, state: 'Now' })) {
		const patch = (/** @type {Record<string, unknown>} */ change) =>
			call(`/api/collections/assets/records/${f.body.id}`, {
				method: 'PATCH',
				token: A.token,
				body: JSON.stringify(change)
			});
		for (const [what, change] of [
			['renamed', { name: 'Check fixed, renamed' }],
			['moved to Soon', { state: 'Soon' }]
		]) {
			const r = await patch(change);
			r.ok
				? ok(`assets: the fixed account can be ${what}`)
				: bad(`assets: the fixed account could not be ${what} (${r.status})`);
		}
		for (const [what, change] of [
			['moved out of Money', { category }],
			['let go', { let_go: NOON }],
			['marked Done', { state: 'Done' }],
			['unfixed', { fixed: false }]
		]) {
			const r = await patch(change);
			r.ok
				? bad(`assets: the fixed account was ${what}`)
				: ok(`assets: the fixed account cannot be ${what}`);
		}
		const gone = await call(`/api/collections/assets/records/${f.body.id}`, {
			method: 'DELETE',
			token: A.token
		});
		gone.ok
			? bad('assets: the fixed account was deleted')
			: ok('assets: the fixed account cannot be deleted');
		const second = await call('/api/collections/assets/records', {
			method: 'POST',
			token: A.token,
			body: body({ name: 'Check second fixed' })
		});
		second.ok
			? bad('assets: a second fixed account was allowed')
			: ok('assets: one fixed account per person');
	}
}

await write('valuations', { asset, amount: 0, currency: 'USD', valued_on: NOON, note: '' });
await write('asset_events', {
	asset,
	type: 'Upkeep',
	detail: 'Checked',
	amount: 0,
	currency: 'USD',
	happened_on: NOON
});
const claim = await write('claims', {
	asset,
	kind: 'Agreement',
	title: 'Check claim',
	source: '',
	storage: 'paper',
	location: 'A drawer',
	hash: '',
	size: 0,
	file_name: ''
});

/* A file kept on the server opens for its owner with a pass, and for
   nobody without one. */
if (claim) {
	const form = new FormData();
	form.append('file', new Blob(['chief check file']), 'check.txt');
	form.append('storage', 'server');
	const up = await fetch(`${base}/api/collections/claims/records/${claim}`, {
		method: 'PATCH',
		headers: { Authorization: A.token },
		body: form
	});
	const rec = up.ok ? await up.json() : null;
	if (!rec?.file) bad(`claims: the file was not stored (${up.status})`);
	else {
		ok('claims: a file is stored');
		const bare = await fetch(`${base}/api/files/claims/${claim}/${rec.file}`);
		bare.ok
			? bad('claims: the file opens with no pass at all')
			: ok('claims: the file is refused without a pass');
		const pass = await call('/api/files/token', { method: 'POST', token: A.token });
		const mine = await fetch(
			`${base}/api/files/claims/${claim}/${rec.file}?token=${pass.body?.token}`
		);
		mine.ok && (await mine.text()) === 'chief check file'
			? ok('claims: its owner reads back exactly what was stored')
			: bad(`claims: its owner could not read it back (${mine.status})`);
		const theirs = await call('/api/files/token', { method: 'POST', token: B.token });
		const other = await fetch(
			`${base}/api/files/claims/${claim}/${rec.file}?token=${theirs.body?.token}`
		);
		other.ok
			? bad("claims: B opened A's file with B's own pass")
			: ok("claims: B's pass does not open A's file");
	}
}

await write('ownerships', {
	holder_org: org,
	held_asset: asset,
	role: 'Owner',
	units: 10000,
	since: NOON
});
await write('liabilities', {
	name: 'Check loan',
	type: 'Other',
	borrower: org,
	lender,
	asset,
	balance: 0,
	start_amount: 0,
	payment: 0,
	currency: 'USD',
	rate: 0,
	frequency: 'Monthly',
	months: 0,
	due_day: 31,
	started: NOON
});
const entry = await write('cash_entries', {
	label: 'Check entry',
	organization: org,
	type: 'Actual Expense',
	category: 'Office',
	amount: 0,
	currency: 'USD',
	frequency: 'Once',
	date: NOON,
	asset,
	account
});
await kept('cash_entries', entry, { asset, account });
const endeavor = await write('endeavors', {
	name: 'Check endeavor',
	outcome: '',
	organization: org,
	stage: 'Now',
	sphere
});
await kept('endeavors', endeavor, { sphere });
const task = await write('tasks', {
	name: 'Check task',
	state: 'Now',
	waiting_on: '',
	endeavor,
	from_jot: jot,
	organization: org,
	asset,
	effort: 'Medium',
	gain: 120000,
	currency: 'USD'
});
await kept('tasks', task, { asset, effort: 'Medium', gain: 120000, organization: org });

/* 1763102900: an asset counted in tokens at a rate, never cashed, and a
   value written as a count. Deleted again, so `made` is put back to the
   records that stay for B's reading check below. */
{
	const stays = { assets: made.assets, valuations: made.valuations, tasks: made.tasks };
	const goodwill = await write('assets', {
		name: 'Check goodwill',
		category,
		quantity: 5,
		count_unit: 'token',
		rate: 10000,
		liquidity: 'Never cashed',
		tangibility: 'Intangible'
	});
	await kept('assets', goodwill, { count_unit: 'token', rate: 10000, liquidity: 'Never cashed' });
	if (goodwill) {
		/* 1763103000: a task that adds a token, waiting for the OK, and the
		   value it added once it was, with the task and who did it. */
		await call(`/api/collections/assets/records/${goodwill}`, {
			method: 'PATCH',
			token: A.token,
			body: JSON.stringify({ rise_when_done: true })
		});
		await kept('assets', goodwill, { rise_when_done: true });
		const chore = await write('tasks', {
			name: 'Check sweep the kitchen',
			state: 'Done',
			asset: goodwill,
			gain: 10000,
			gain_count: 1,
			rise: 'Waiting',
			done_by: org
		});
		await kept('tasks', chore, { gain_count: 1, rise: 'Waiting' });
		const rose = await write('valuations', {
			asset: goodwill,
			amount: 60000,
			currency: 'USD',
			valued_on: NOON,
			note: 'Check sweep the kitchen',
			count: 6,
			count_unit: 'token',
			task: chore,
			done_by: org,
			added: 10000
		});
		await kept('valuations', rose, { task: chore, done_by: org, added: 10000 });
		if (chore)
			await call(`/api/collections/tasks/records/${chore}`, { method: 'DELETE', token: A.token });
		const counted = await write('valuations', {
			asset: goodwill,
			amount: 50000,
			currency: 'USD',
			valued_on: NOON,
			note: '',
			count: 5,
			count_unit: 'token'
		});
		await kept('valuations', counted, { count: 5, count_unit: 'token' });
		await call(`/api/collections/assets/records/${goodwill}`, {
			method: 'DELETE',
			token: A.token
		});
	}
	Object.assign(made, stays);
}

/* 1763102800: an organization split into shares, owned and managed by others. */
{
	const stays = { ownerships: made.ownerships };
	const group = await call('/api/collections/organizations/records', {
		method: 'POST',
		token: A.token,
		body: JSON.stringify({ name: `Check group ${Date.now()}`, units: 6, owner: A.id })
	});
	if (!group.ok) bad(`organizations: units refused ${group.status} ${JSON.stringify(group.body)}`);
	else {
		await kept('organizations', group.body.id, { units: 6 });
		const share = await write('ownerships', {
			holder_org: org,
			held_org: group.body.id,
			role: 'Owner',
			units: 1,
			since: NOON
		});
		await kept('ownerships', share, { held_org: group.body.id, units: 1 });
		const lead = await write('ownerships', {
			holder_org: org,
			held_org: group.body.id,
			role: 'Manager',
			units: 0,
			endeavor,
			since: NOON
		});
		await kept('ownerships', lead, { endeavor });
		for (const id of [share, lead])
			if (id)
				await call(`/api/collections/ownerships/records/${id}`, {
					method: 'DELETE',
					token: A.token
				});
		await call(`/api/collections/organizations/records/${group.body.id}`, {
			method: 'DELETE',
			token: A.token
		});
	}
	Object.assign(made, stays);
}

/* 1763102700: a General endeavor, and a task done by another organization. */
{
	const general = await write('endeavors', {
		name: 'General',
		outcome: '',
		organization: org,
		stage: 'Now',
		general: true
	});
	await kept('endeavors', general, { general: true });
	const doing = await write('tasks', {
		name: 'Check done by',
		state: 'Now',
		endeavor: general,
		done_by: org
	});
	await kept('tasks', doing, { endeavor: general, done_by: org });
}

/* 1763102500: a plan in two points, and an endeavor pushed from it. */
const plan = await write('plans', {
	sphere,
	title: 'Check plan',
	purpose: 'Two points',
	goals: 'First paragraph.\n\nSecond paragraph.'
});
if (await kept('plans', plan, { sphere, purpose: 'Two points' })) {
	const pushed = await write('endeavors', {
		name: 'Check pushed endeavor',
		outcome: 'Second paragraph.',
		organization: org,
		stage: 'Now',
		from_plan: plan
	});
	await kept('endeavors', pushed, { from_plan: plan });
}

/* 1763102400: rules, tied to organizations and followed through by an endeavor. */
const rule = await write('rules', {
	text: 'Thou shalt not forget to pay your taxes',
	organizations: [org],
	endeavor,
	watch: '2027-04-15 12:00:00.000Z',
	repeats: 'Every year',
	guards: 'Good standing',
	outcome: 'Kept'
});
if (await kept('rules', rule, { endeavor, repeats: 'Every year', outcome: 'Kept' })) {
	const back = await call(`/api/collections/rules/records/${rule}`, { token: A.token });
	back.body?.organizations?.[0] === org && String(back.body?.watch).startsWith('2027-04-15')
		? ok('rules: organizations and watch date kept (1763102400)')
		: bad('rules: organizations or watch date not kept');
}

/* 1763102300: an organization can be named before its type is chosen. */
{
	const plain = await call('/api/collections/organizations/records', {
		method: 'POST',
		token: A.token,
		body: JSON.stringify({ name: `Check no type ${Date.now()}` })
	});
	plain.ok
		? ok('organizations: saved with a name only (1763102300)')
		: bad(`organizations: name-only refused ${plain.status} ${JSON.stringify(plain.body)}`);
	if (plain.ok)
		await call(`/api/collections/organizations/records/${plain.body.id}`, {
			method: 'DELETE',
			token: A.token
		});
}

/* The app sorts by these; a collection without them reads as an error. */
for (const [coll, sort] of [
	['spheres', 'created'],
	['jots', '-created'],
	['tasks', 'created'],
	['ownerships', 'created']
]) {
	const res = await call(`/api/collections/${coll}/records?sort=${sort}`, { token: A.token });
	res.ok ? ok(`${coll} sorts by created`) : bad(`${coll} cannot sort by created: ${res.status}`);
}

/* ── 2. B sees none of it ─────────────────────────────────────────── */

console.log('\nReading as B');
for (const coll of OWNED) {
	const res = await call(`/api/collections/${coll}/records`, { token: B.token });
	if (!res.ok) bad(`${coll}: B's list failed with ${res.status}`);
	else if (res.body.totalItems > 0)
		bad(`${coll}: B can list ${res.body.totalItems} of A's records`);
	else ok(`${coll}: nothing of A's`);
	if (made[coll]) {
		const one = await call(`/api/collections/${coll}/records/${made[coll]}`, { token: B.token });
		if (one.ok) bad(`${coll}: B read A's record by its id`);
	}
}

/* ── 2b. Deleting one record, the way a person does ───────────────── */

console.log('\nDeleting single records as A');
{
	const post = (coll, body) =>
		call(`/api/collections/${coll}/records`, {
			method: 'POST',
			token: A.token,
			body: JSON.stringify({ ...body, owner: A.id })
		});
	const del = (coll, id) =>
		call(`/api/collections/${coll}/records/${id}`, { method: 'DELETE', token: A.token });
	const count = async (coll, filter) =>
		(
			await call(`/api/collections/${coll}/records?filter=${encodeURIComponent(filter)}`, {
				token: A.token
			})
		).body?.totalItems;

	// An organization with an endeavor under it must be refused, then go once it is empty.
	const x = await post('organizations', { name: `Check delete ${stamp}`, code: 'B' });
	const xe = await post('endeavors', {
		name: 'Under it',
		outcome: '',
		organization: x.body?.id,
		stage: 'Now'
	});
	const refused = await del('organizations', x.body?.id);
	refused.ok
		? bad('organizations: deleted while an endeavor still belonged to it')
		: refused.status === 400
			? ok('organizations: refused while an endeavor belongs to it')
			: bad(`organizations: refused with ${refused.status}, and the app expects 400`);
	await del('endeavors', xe.body?.id);
	(await del('organizations', x.body?.id)).ok
		? ok('organizations: deleted once nothing is under it')
		: bad('organizations: still refused with nothing under it');
	const again = await post('organizations', { name: `Check delete ${stamp}`, code: 'B' });
	again.ok
		? ok('organizations: the name can be used again')
		: bad('organizations: the name is still taken after deleting');
	if (again.ok) await del('organizations', again.body.id);

	// An asset takes its values, history, proofs and ownership links with it.
	const y = await post('assets', {
		name: 'Check delete asset',
		quantity: 1,
		units: 10000,
		valuation: 'whole'
	});
	const yid = y.body?.id;
	await post('valuations', { asset: yid, amount: 1, currency: 'USD', valued_on: NOON, note: '' });
	await post('asset_events', {
		asset: yid,
		type: 'Upkeep',
		detail: 'x',
		amount: 0,
		currency: 'USD',
		happened_on: NOON
	});
	await post('claims', {
		asset: yid,
		kind: 'Agreement',
		title: 'x',
		storage: 'paper',
		location: 'x'
	});
	await post('ownerships', {
		holder_org: org,
		held_asset: yid,
		role: 'Owner',
		units: 10000,
		since: NOON
	});
	const yt = await post('tasks', { name: 'Check work on it', state: 'Now', asset: yid });
	const gone = await del('assets', yid);
	if (!gone.ok) bad(`assets: could not be deleted with records hanging off it (${gone.status})`);
	else {
		let left = 0;
		for (const [coll, field] of [
			['valuations', 'asset'],
			['asset_events', 'asset'],
			['claims', 'asset'],
			['ownerships', 'held_asset']
		])
			left += (await count(coll, `${field} = "${yid}"`)) ?? 0;
		left
			? bad(`assets: ${left} records were left behind pointing at a deleted asset`)
			: ok('assets: its values, history, proofs and links went with it');
		// A task that named it stays, naming nothing.
		const t3 = await call(`/api/collections/tasks/records/${yt.body?.id}`, { token: A.token });
		t3.ok && !t3.body.asset
			? ok('assets: deleted; a task that worked on it stays')
			: bad(`assets: the task that named it is ${t3.status} ${t3.body?.asset ?? ''}`);
		if (t3.ok) await del('tasks', yt.body.id);
	}

	// A sphere goes; the person who was in it stays.
	const z = await post('spheres', { name: `Check delete sphere ${stamp}`, hue: '' });
	const zp = await post('people', { first_name: 'In', last_name: 'Sphere', spheres: [z.body?.id] });
	const sg = await del('spheres', z.body?.id);
	const still = await call(`/api/collections/people/records/${zp.body?.id}`, { token: A.token });
	sg.ok && still.ok && (still.body.spheres ?? []).length === 0
		? ok('spheres: deleted; the person in it stays, in no sphere')
		: bad(
				`spheres: delete ${sg.status}, person ${still.status} ${JSON.stringify(still.body?.spheres)}`
			);
	if (still.ok) await del('people', zp.body.id);

	// An endeavor goes; its task stays, unfiled. A jot goes; the task made from it stays.
	const en = await post('endeavors', {
		name: 'Check',
		outcome: '',
		organization: org,
		stage: 'Now'
	});
	const jt = await post('jots', { text: 'Check' });
	const tk = await post('tasks', {
		name: 'Check',
		state: 'Now',
		endeavor: en.body?.id,
		from_jot: jt.body?.id
	});
	const d1 = await del('endeavors', en.body?.id);
	const d2 = await del('jots', jt.body?.id);
	const t2 = await call(`/api/collections/tasks/records/${tk.body?.id}`, { token: A.token });
	d1.ok && d2.ok && t2.ok && !t2.body.endeavor && !t2.body.from_jot
		? ok('endeavors and jots: deleted; the task that pointed at them stays')
		: bad(
				`endeavors/jots: ${d1.status} ${d2.status}, task ${t2.status} ${t2.body?.endeavor}|${t2.body?.from_jot}`
			);
	if (t2.ok) await del('tasks', tk.body.id);
}

/* ── 3. A deletes everything, in the app's order ──────────────────── */

console.log('\nDeleting A, the way the app does');
for (const coll of OWNED) {
	const list = await call(`/api/collections/${coll}/records?perPage=200`, {
		token: A.token
	});
	if (!list.ok) {
		bad(`${coll}: could not list to delete (${list.status})`);
		continue;
	}
	let failed = 0;
	for (const r of list.body.items) {
		// The fixed Money category goes with the account, not before it.
		if (coll === 'asset_categories' && r.kind === 'money') continue;
		if (coll === 'assets' && r.fixed) continue;
		const del = await call(`/api/collections/${coll}/records/${r.id}`, {
			method: 'DELETE',
			token: A.token
		});
		if (!del.ok) {
			failed += 1;
			bad(
				`${coll}: delete refused: ${del.status} ${JSON.stringify(del.body?.message ?? del.body)}`
			);
		}
	}
	if (!failed) ok(`${coll}: ${list.body.items.length} removed`);
}
const gone = await call(`/api/collections/users/records/${A.id}`, {
	method: 'DELETE',
	token: A.token
});
gone.ok
	? ok('A removed their own sign-in')
	: bad(`A could not remove their own sign-in: ${gone.status}`);

console.log('\nLooking for anything left behind');
for (const coll of OWNED) {
	const left = await call(
		`/api/collections/${coll}/records?filter=${encodeURIComponent(`owner = "${A.id}"`)}`,
		{ token: suToken }
	);
	if (!left.ok) bad(`${coll}: could not check (${left.status})`);
	else if (left.body.totalItems > 0) bad(`${coll}: ${left.body.totalItems} of A's records remain`);
	else ok(`${coll}: clean`);
}

/* Tidy up, whatever happened above. */
for (const a of ACCOUNTS) {
	await call(`/api/collections/users/records/${a.id}`, { method: 'DELETE', token: suToken });
}

console.log(
	faults
		? `\n${faults} problem${faults === 1 ? '' : 's'}. Send this output back before anyone else uses this server.`
		: '\nAn account holds together, is walled off, and deletes cleanly.'
);
exit(faults ? 1 : 0);
