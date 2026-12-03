/**
 * Placeholder content, taken verbatim from the v3 experience map so the
 * screens show what the map specifies rather than invented copy.
 * There is no backend yet — see docs/chief/README.md.
 */

/**
 * @type {Record<string, {
 *   first: string, name: string, role: string, spheres: string[],
 *   strength: string, last: string, next: string, cadence: string,
 *   email: string, phone: string, endeavors: string, notes: string
 * }>}
 */
export const PEOPLE = {
	carmen: {
		first: 'Carmen',
		name: 'Carmen Ruiz',
		role: 'Operations lead',
		spheres: ['business', 'career'],
		strength: 'steady',
		last: '4 days ago',
		next: 'Today 3:30 PM',
		cadence: 'Weekly',
		email: 'carmen@azbolt.example',
		phone: '+1 555 0148',
		endeavors: 'Storage build-out',
		notes: 'Prefers a call to a message. Reads nothing after 8 PM.'
	},
	maia: {
		first: 'Maia',
		name: 'Maia Thompson',
		role: 'Daughter',
		spheres: ['children', 'family'],
		strength: 'strong',
		last: 'Yesterday',
		next: 'Tonight 7:00 PM',
		cadence: 'Every few days',
		email: 'maia@example.com',
		phone: '+1 555 0102',
		endeavors: '—',
		notes: 'Finals in three weeks. Ask about the recital, not the grades.'
	},
	june: {
		first: 'June',
		name: 'June Okafor',
		role: 'Spouse',
		spheres: ['spouse', 'family'],
		strength: 'strong',
		last: 'Today',
		next: 'Saturday morning',
		cadence: 'Daily',
		email: 'june@example.com',
		phone: '+1 555 0111',
		endeavors: 'House refinance',
		notes: 'Anniversary 14 June. Hates surprises, loves plans.'
	},
	bishop: {
		first: 'Elias',
		name: 'Elias Moreau',
		role: 'Bishop',
		spheres: ['church'],
		strength: 'steady',
		last: 'Sunday',
		next: 'Sunday after the meeting',
		cadence: 'Weekly',
		email: 'elias@example.org',
		phone: '+1 555 0163',
		endeavors: 'Service rota',
		notes: 'Asked twice about the welfare visit. Follow through.'
	},
	dev: {
		first: 'Dev',
		name: 'Dev Patel',
		role: 'Co-founder',
		spheres: ['business'],
		strength: 'fading',
		last: '6 weeks ago',
		next: 'Not scheduled',
		cadence: 'Monthly',
		email: 'dev@example.com',
		phone: '+1 555 0177',
		endeavors: 'Series A memo',
		notes: 'Went quiet after the valuation conversation.'
	},
	nan: {
		first: 'Nan',
		name: 'Nan Whitfield',
		role: 'Grandmother',
		spheres: ['family'],
		strength: 'fading',
		last: '5 weeks ago',
		next: 'Not scheduled',
		cadence: 'Fortnightly',
		email: '—',
		phone: '+1 555 0190',
		endeavors: '—',
		notes: 'Landline only. Mornings are better.'
	},
	koa: {
		first: 'Koa',
		name: 'Koa Fifita',
		role: 'Club captain',
		/* A sphere the Chief does not otherwise deal in. Invented on the
		   spot, and nothing had to be configured first. */
		spheres: ['australian rugby'],
		strength: 'new',
		last: 'Last month',
		next: 'Not scheduled',
		cadence: 'Occasional',
		email: 'koa@example.au',
		phone: '+61 400 555 012',
		endeavors: '—',
		notes: 'Met at the tournament. Said to call if ever in Brisbane.'
	},
	sofia: {
		first: 'Sofia',
		name: 'Sofia Lindqvist',
		role: 'Mentor',
		spheres: ['career', 'hobby'],
		strength: 'steady',
		last: '2 weeks ago',
		next: 'Month end',
		cadence: 'Monthly',
		email: 'sofia@example.se',
		phone: '+46 70 555 0133',
		endeavors: 'Woodwork bench',
		notes: 'Always asks what you stopped doing, not what you started.'
	}
};

/**
 * Organizations, in the Lexicon's terms.
 *
 * Every one carries a type code from the C–CN vocabulary, a charter
 * (its intension), the life Spheres it operates in, its members with
 * their membership roles, and its two capacities stated separately:
 * Asset Rights — what it may hold and claim — and Action Stewardship —
 * what it is answerable for having done. An Organization may steward
 * actions over Assets it holds no right in, which is why the two are
 * never collapsed into one list.
 *
 * resolution is a state, not a species: a proposed Organization is a
 * real record that can accumulate evidence and later resolve.
 *
 * Perspective (Me / You / Us / Them) is deliberately absent. It is
 * contextual and derived from membership, never stored here.
 *
 * @type {Record<string, {
 *   name: string, code: string, charter: string, blurb: string,
 *   spheres: string[], resolution: string,
 *   members: { who: string, role: string, kind: string }[],
 *   rights: string[], stewardship: string[],
 *   controls?: string[], controlledBy?: string|null
 * }>}
 */
export const ORGS = {
	'robert-org': {
		name: 'Robert',
		code: 'C',
		charter: 'Stand behind everything you hold, the way a person does',
		blurb: 'Your own organization',
		spheres: ['family'],
		resolution: 'known',
		members: [{ who: 'me', role: 'self', kind: 'person' }],
		rights: ['Title', 'Transfer', 'Receive income', 'Pledge'],
		stewardship: ['Direct', 'Approve', 'Account for'],
		controls: [],
		controlledBy: null
	},
	'june-org': {
		name: 'June',
		code: 'C',
		charter: 'Stand behind everything June holds, the way a person does',
		blurb: 'June\u2019s own organization',
		spheres: ['family'],
		resolution: 'known',
		members: [{ who: 'june', role: 'self', kind: 'person' }],
		rights: ['Title', 'Transfer', 'Receive income', 'Pledge'],
		stewardship: ['Direct', 'Approve', 'Account for'],
		controls: [],
		controlledBy: null
	},
	household: {
		name: 'Household',
		code: 'CO',
		charter: 'Hold the home and what the family shares, half and half',
		blurb: 'Held 50/50 by you and June',
		spheres: ['family'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'owner', kind: 'person' },
			{ who: 'june', role: 'owner', kind: 'person' }
		],
		rights: ['Title', 'Transfer', 'Receive income', 'Pledge'],
		stewardship: ['Direct', 'Approve', 'Account for'],
		controls: [],
		controlledBy: null
	},
	tn: {
		name: 'TN Holdings',
		code: 'B',
		charter: 'Hold and steward the family\u2019s assets across generations',
		blurb: 'Parent holding company',
		spheres: ['family', 'business'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'owner', kind: 'person' },
			{ who: 'june', role: 'owner', kind: 'person' }
		],
		rights: ['Title', 'Transfer', 'Receive income', 'Pledge'],
		stewardship: ['Direct', 'Approve', 'Account for'],
		controls: ['azbolt', 'save'],
		controlledBy: null
	},
	azbolt: {
		name: 'Azbolt',
		code: 'B',
		charter: 'Build and run the Build Suite as a for-profit software company',
		blurb: 'Software company',
		spheres: ['business', 'career'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'owner', kind: 'person' },
			{ who: 'carmen', role: 'operations', kind: 'person' },
			{ who: 'dev', role: 'co-founder', kind: 'person' }
		],
		rights: ['Title', 'License', 'Receive income', 'Modify'],
		stewardship: ['Direct', 'Perform', 'Report'],
		controls: [],
		controlledBy: 'tn'
	},
	save: {
		name: 'SAVE',
		code: 'DN',
		charter: 'Carry the charitable work of the family holding',
		blurb: 'Nonprofit arm of TN Holdings',
		spheres: ['stewardship', 'community'],
		resolution: 'known',
		members: [{ who: 'me', role: 'trustee', kind: 'person' }],
		rights: ['Receive income', 'Use', 'Benefit'],
		stewardship: ['Safeguard', 'Consecrate', 'Report'],
		controls: [],
		controlledBy: 'tn'
	},
	eagle: {
		name: 'Club Eagle DAO',
		code: 'DO',
		charter: 'Design and build without central control',
		blurb: 'Decentralized development body',
		spheres: ['business'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'contributor', kind: 'person' },
			{ who: 'dev', role: 'contributor', kind: 'person' }
		],
		rights: ['Voting', 'Access', 'Benefit'],
		stewardship: ['Propose', 'Perform', 'Delegate'],
		controls: [],
		controlledBy: null
	},
	circle: {
		name: 'Circle of Friends',
		code: 'CO',
		charter: 'Hold things in common among friends without a controlling entity',
		blurb: 'Common organization',
		spheres: ['community', 'hobby'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'member', kind: 'person' },
			{ who: 'sofia', role: 'member', kind: 'person' },
			{ who: 'koa', role: 'member', kind: 'person' }
		],
		rights: ['Use', 'Access'],
		stewardship: ['Contribute', 'Safeguard'],
		controls: [],
		controlledBy: null
	},
	ward: {
		name: 'Cottonwood Ward',
		code: 'CN',
		charter: 'The ecclesiastical body this household belongs to',
		blurb: 'Congregation',
		spheres: ['church'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'member', kind: 'person' },
			{ who: 'bishop', role: 'bishop', kind: 'person' },
			{ who: 'june', role: 'member', kind: 'person' }
		],
		rights: ['Receive income'],
		stewardship: ['Direct', 'Safeguard', 'Account for'],
		controls: [],
		controlledBy: null
	},
	council: {
		name: 'Ward Council',
		code: 'CC',
		charter: 'Deliberate and decide for the ward on welfare and service',
		blurb: 'Committee of Cottonwood Ward',
		spheres: ['church', 'stewardship'],
		resolution: 'known',
		members: [
			{ who: 'bishop', role: 'chair', kind: 'person' },
			{ who: 'me', role: 'member', kind: 'person' }
		],
		rights: [],
		stewardship: ['Decide', 'Approve', 'Report'],
		controls: [],
		controlledBy: 'ward'
	},
	storage: {
		name: 'Storage Build-out',
		code: 'P',
		charter: 'Coordinate the storage build until it is finished and handed over',
		blurb: 'Project group',
		spheres: ['business'],
		resolution: 'known',
		members: [
			{ who: 'me', role: 'sponsor', kind: 'person' },
			{ who: 'carmen', role: 'responsible', kind: 'person' }
		],
		rights: ['Use'],
		stewardship: ['Direct', 'Perform', 'Account for'],
		controls: [],
		controlledBy: 'azbolt'
	},
	bank: {
		name: 'Deseret First',
		code: 'B',
		charter: 'The lender holding the house note',
		blurb: 'Counterparty \u2014 not a body you belong to',
		spheres: ['family'],
		resolution: 'known',
		members: [],
		rights: ['Receive income', 'Pledge', 'Exclude'],
		stewardship: ['Account for'],
		controls: [],
		controlledBy: null
	},
	fifita: {
		name: 'Fifita Rugby Club',
		code: 'CO',
		charter: 'Run the club and its season',
		blurb: 'Koa\u2019s club \u2014 known, not joined',
		spheres: ['australian rugby'],
		resolution: 'known',
		members: [{ who: 'koa', role: 'captain', kind: 'person' }],
		rights: ['Use'],
		stewardship: ['Direct', 'Perform'],
		controls: [],
		controlledBy: null
	},
	ame: {
		name: 'AME',
		code: 'DO',
		charter: 'An international reserve and exchange body; governance still open',
		blurb: 'Proposed \u2014 governance undecided',
		spheres: ['business'],
		resolution: 'proposed',
		members: [{ who: 'me', role: 'proposer', kind: 'person' }],
		rights: [],
		stewardship: ['Propose'],
		controls: [],
		controlledBy: null
	},
	'city-power': {
		name: 'City Power',
		code: 'B',
		charter: 'Supply electricity to the household',
		blurb: 'The electric utility',
		spheres: ['family'],
		resolution: 'known',
		members: [],
		rights: [],
		stewardship: [],
		controls: [],
		controlledBy: null
	},
	'westfield-schools': {
		name: 'Westfield School District',
		code: 'DN',
		charter: 'Employ staff and run the schools',
		blurb: 'A paycheck source in the sample',
		spheres: ['career'],
		resolution: 'known',
		members: [],
		rights: [],
		stewardship: [],
		controls: [],
		controlledBy: null
	}
};

/**
 * @type {Record<string, {
 *   name: string, org: string, state: import('./tasks.js').EndeavorState,
 *   outcome: string, progress: number, milestones: string,
 *   next: string, owner: string, due: string, stats: [string, string][],
 *   sphere?: string|null
 * }>}
 */
export const ENDEAVORS = {
	website: {
		name: 'Website launch',
		org: 'azbolt',
		sphere: 'business',
		state: 'now',
		outcome: 'Outcome: publish a clear purchase path.',
		progress: 0.68,
		milestones: '8 of 12 milestones',
		next: 'Approve homepage',
		owner: 'Robert',
		due: 'Today',
		stats: [
			['5', 'People'],
			['3', 'Assets'],
			['2', 'Risks']
		]
	},
	build: {
		name: 'Build pilot',
		org: 'azbolt',
		sphere: 'business',
		state: 'now',
		outcome: 'Outcome: one site running end to end.',
		progress: 0.42,
		milestones: '5 of 12 milestones',
		next: 'Unblock Daniel',
		owner: 'Daniel',
		due: 'This week',
		stats: [
			['3', 'People'],
			['6', 'Assets'],
			['1', 'Risks']
		]
	},
	'build-family': {
		name: 'Build Family',
		org: 'household',
		sphere: 'family',
		state: 'now',
		outcome: 'Outcome: strengthen what the family holds.',
		progress: 0.2,
		milestones: 'Just started',
		next: 'Review the house value',
		owner: 'Robert',
		due: 'This week',
		stats: []
	},
	'build-business': {
		name: 'Build Business',
		org: 'azbolt',
		sphere: 'business',
		state: 'now',
		outcome: 'Outcome: grow what the company holds.',
		progress: 0.15,
		milestones: 'Just started',
		next: 'Unblock Daniel',
		owner: 'Robert',
		due: 'This week',
		stats: []
	},
	ame: {
		name: 'AME research',
		org: 'ame',
		sphere: null,
		state: 'soon',
		outcome: 'Outcome: know whether AME is worth proposing.',
		progress: 0,
		milestones: 'Not started',
		next: 'First read-through',
		owner: 'Robert',
		due: 'Starts Monday',
		stats: []
	}
};

/**
 * Milestones a new account is given with the sample endeavors (seed.js).
 * The sample screens show the endeavors' own words instead.
 * @type {{ endeavor: string, title: string, done: boolean }[]}
 */
export const SAMPLE_MILESTONES = [
	{ endeavor: 'website', title: 'Copy written', done: true },
	{ endeavor: 'website', title: 'Design approved', done: true },
	{ endeavor: 'website', title: 'Checkout tested', done: false },
	{ endeavor: 'website', title: 'Site live', done: false },
	{ endeavor: 'build', title: 'Pilot site chosen', done: true },
	{ endeavor: 'build', title: 'Kit delivered', done: false },
	{ endeavor: 'build', title: 'First run end to end', done: false }
];

/**
 * Tasks, each in one state (Now, Soon, Later, Done) and optionally
 * waiting on someone (decision 8). See tasks.js.
 * @type {Record<string, import('./tasks.js').Task>}
 */
export const TASKS = {
	carmen: {
		name: 'Talk to Carmen',
		when: 'Today · 3:30–3:50 PM',
		who: 'Carmen Ruiz',
		person: 'carmen',
		org: 'azbolt',
		endeavor: 'website',
		tags: ['High priority'],
		state: 'now',
		waitingOn: null,
		effort: 'low',
		impact: 'medium'
	},
	homepage: {
		name: 'Approve homepage',
		when: 'Today · 4:00 PM',
		who: 'You',
		person: null,
		org: 'azbolt',
		endeavor: 'website',
		tags: [],
		state: 'now',
		waitingOn: null,
		effort: 'low',
		impact: 'high'
	},
	'storage-review': {
		name: 'Review storage process',
		when: 'This week',
		who: 'Daniel',
		person: null,
		org: 'azbolt',
		endeavor: 'build',
		tags: [],
		state: 'soon',
		waitingOn: { what: 'Daniel' },
		effort: 'high',
		impact: 'high',
		asset: 'storage-racking'
	},
	'house-value': {
		name: 'Review the house value',
		when: 'This week',
		who: 'You',
		person: null,
		org: 'household',
		endeavor: 'build-family',
		tags: [],
		state: 'now',
		waitingOn: null,
		effort: 'low',
		impact: 'high',
		asset: 'family-home'
	},
	'piano-tune': {
		name: 'Decide whether to keep the piano',
		when: 'Someday',
		who: 'You',
		person: null,
		org: 'household',
		endeavor: 'build-family',
		tags: [],
		state: 'later',
		waitingOn: null,
		effort: 'low',
		impact: 'low',
		asset: 'upright-piano'
	},
	'welfare-visit': {
		name: 'Plan the welfare visit',
		when: 'Before Sunday',
		who: 'Elias Moreau',
		person: 'bishop',
		org: 'ward',
		endeavor: '',
		tags: [],
		state: 'soon',
		waitingOn: null
	},
	'bench-plans': {
		name: 'Draw up the woodwork bench',
		when: 'No date yet',
		who: 'You',
		person: null,
		org: 'robert-org',
		endeavor: '',
		tags: [],
		state: 'later',
		waitingOn: { what: 'Sofia’s measurements', person: 'sofia' }
	},
	'recital-tickets': {
		name: 'Book recital tickets',
		when: 'Done yesterday',
		who: 'You',
		person: null,
		org: 'household',
		endeavor: '',
		tags: [],
		state: 'done',
		waitingOn: null
	}
};

/**
 * Jots that have been thrown and not yet sphered.
 *
 * A fresh jot is untitled and in All life. Neither is a defect — throwing
 * is meant to cost nothing, and All life is a real placement rather than
 * a blank. This is the queue Sphere It works through.
 *
 * @type {Record<string, { text: string, meta: string, thrown: string }>}
 */
export const UNSPHERED = {
	'j-2041': {
		text: 'Call my daughter, and talk to Carmen ASAP',
		meta: 'Untitled · all life · 6:12 PM',
		thrown: '6:12 PM'
	},
	'j-2039': {
		text: 'Check storage before Friday',
		meta: 'Untitled · all life · 2:48 PM',
		thrown: '2:48 PM'
	},
	'j-2036': {
		text: 'Ask about the thing before it closes',
		meta: 'Untitled · all life · yesterday',
		thrown: 'yesterday'
	}
};

/*
 * The four detail screens below used to draw one designed record for any
 * id. Each list and its detail now read the same record, so an id that
 * is not here is a not-found page rather than somebody else's record.
 */

/**
 * Things Chief noticed. Suggestions with their evidence, never actions.
 *
 * @type {Record<string, {
 *   name: string, meta: string, title: string, detail: string,
 *   evidence: { href: string, meta: string },
 *   related: { href: string, meta: string },
 *   confidence: string, action: string
 * }>}
 */
export const OPPORTUNITIES = {
	'idle-equipment': {
		name: 'Idle equipment',
		meta: '18 items unused since March; Build pilot needs 4',
		title: 'Idle equipment could unblock Build',
		detail: '18 items have no recorded use since March; the Build pilot needs four.',
		evidence: { href: '/records/assets', meta: 'Asset activity · 18 matching records' },
		related: { href: '/work/endeavors/build', meta: 'Build pilot · 2 tasks waiting' },
		confidence: 'High · records agree',
		action: 'Turn into an endeavor action'
	},
	'carmen-idle': {
		name: 'Carmen has no next action',
		meta: 'Shared endeavor has been still for 9 days',
		title: 'Carmen has no next action',
		detail: 'Website launch is shared with Carmen and nothing on it has moved for 9 days.',
		evidence: {
			href: '/work/endeavors/website',
			meta: 'Endeavor activity · last change 9 days ago'
		},
		related: { href: '/people/carmen', meta: 'Carmen Mendez · Operations' },
		confidence: 'Medium · one endeavor',
		action: 'Turn into an endeavor action'
	},
	invoice: {
		name: 'Invoice due Friday',
		meta: 'Azbolt · not matched to any cash entry',
		title: 'Invoice due Friday is not in cash yet',
		detail: 'An Azbolt invoice falls due Friday and no cash entry matches it.',
		evidence: { href: '/records/money', meta: 'Cash entries · no match in five weeks' },
		related: { href: '/organizations/azbolt', meta: 'Azbolt · cash in' },
		confidence: 'High · due date on the invoice',
		action: 'Turn into an endeavor action'
	}
};

/**
 * Placement rules, each learned from a correction the user approved.
 *
 * @type {Record<string, {
 *   name: string, meta: string, title: string,
 *   applies: string, placement: string, source: string, used: string
 * }>}
 */
export const PLACEMENT_RULES = {
	carmen: {
		name: 'Carmen',
		meta: 'Azbolt · work-hour blocks',
		title: 'Carmen → Azbolt work',
		applies: '“Carmen” during work hours',
		placement: 'Azbolt · work task',
		source: 'Approved 12 August',
		used: '4 proposals · last used today'
	},
	daughter: {
		name: 'My daughter',
		meta: 'Personal · evenings',
		title: 'My daughter → Personal',
		applies: '“My daughter” in the evening',
		placement: 'Personal · reminder',
		source: 'Approved 3 September',
		used: '2 proposals · last used yesterday'
	},
	receipts: {
		name: 'Receipts',
		meta: 'Cash out · Azbolt',
		title: 'Receipts → Azbolt cash out',
		applies: 'A photo of a receipt',
		placement: 'Azbolt · cash out entry',
		source: 'Approved 21 July',
		used: '7 proposals · last used Monday'
	}
};

/**
 * Reporting relationships. `who` and `to` are People ids where the
 * person has a Directory record, and null where they do not yet; a
 * screen links only to records that exist.
 *
 * @type {Record<string, {
 *   name: string, meta: string,
 *   who: string|null, whoName: string, to: string|null, toName: string,
 *   as: string, effective: string
 * }>}
 */
export const REPORTING = {
	pamela: {
		name: 'Pamela Anderson',
		meta: 'CEO · reports to the board',
		who: null,
		whoName: 'Pamela Anderson',
		to: null,
		toName: 'The board',
		as: 'CEO',
		effective: 'Current · since January'
	},
	carmen: {
		name: 'Carmen Mendez',
		meta: 'Operations · reports to Pamela',
		who: 'carmen',
		whoName: 'Carmen Mendez',
		to: 'pamela',
		toName: 'Pamela Anderson',
		as: 'Operations lead',
		effective: 'Current · since 2 May'
	},
	sam: {
		name: 'Sam Smith',
		meta: 'Sales · reports to Carmen',
		who: null,
		whoName: 'Sam Smith',
		to: 'carmen',
		toName: 'Carmen Mendez',
		as: 'Sales',
		effective: 'Current · since 9 September'
	}
};

/**
 * Calendar items. `task` is a TASKS id when the block came from a task,
 * and null for a block that is only time.
 *
 * @type {Record<string, {
 *   time: string, name: string, meta: string, kind: string,
 *   when: string, calendar: string, task: string|null
 * }>}
 */
export const CALENDAR_ITEMS = {
	carmen: {
		time: '3:30 PM',
		name: 'Talk to Carmen',
		meta: 'Work · Azbolt',
		kind: 'Task block · Azbolt',
		when: 'Today · 3:30–3:50 PM',
		calendar: 'Google Calendar · two-way',
		task: 'carmen'
	},
	daughter: {
		time: '7:00 PM',
		name: 'Call my daughter',
		meta: 'Personal',
		kind: 'Personal block',
		when: 'Today · 7:00–7:20 PM',
		calendar: 'Google Calendar · two-way',
		task: null
	}
};
