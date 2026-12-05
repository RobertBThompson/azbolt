/**
 * Kingdom Trail — scenarios as plain data (game design: Donald, Seattle,
 * Claude; Robert's rules). Each one can be added or changed here without
 * touching the engine. Amounts are examples for learning, not advice.
 *
 * Shape:
 *   id, title, kind ('natural' | 'evil' | 'good' | 'inside'), force,
 *   severity (1–5; 0 for a good organization, which is never an enemy),
 *   needs     when it can appear (all must hold):
 *               assetKind 'vehicle'|'equipment'|'land'|'inventory'
 *               lease true · owedOver n · afterSeason n · runwayUnder n
 *               reputation n · stalled true · pushStreak n · followup true
 *               beforeSeason n · inOver n (Cash In a month)
 *               campaign true (only in a campaign's set story, campaigns.js)
 *   counterpart  who you deal with (trust is kept per counterpart)
 *   setup, neutralizedBy, lesson
 *   real      what "Make it real" puts into a plan: { plan, tasks[] }
 *   choices   [{ label, cost, path?: 'strong'|'pressure', effects } |
 *              { label, cost, path?, if: cond, then: effects, else: effects }]
 *
 * Effects (all optional):
 *   cash · inMonthly · outMonthly · worthPct (on the asset the scenario is
 *   about) · proof · coverage · reputation · allies · trust (on the
 *   counterpart) · counts { formed, aligned, overcome, kept, lifted } ·
 *   owed { name, balance, payment } · slow { pct, seasons } (Cash In cut)
 *   · sources (revenue sources) · becoming (your organizations grew) ·
 *   queue { id, in } (a later scenario) · flag · note (plain words) ·
 *   org { name, role } (a new organization) · sellAsset kind · manager
 *   (a Manager named) · unstall · mergeStalled · closeStalled ·
 *   asset { name, kind, worth, org? } (an asset arrives; org is a role,
 *   and an organization with that role is formed if you have none)
 *   inMonthly and outMonthly under 1 (either way) are a share of today's
 *   figure: 0.1 is +10%; 1 or more is dollars a month.
 *
 * Conditions: { proof: 50 } proof at least 50 · { coverage: n } ·
 *   { runway: n } months · { trust: n } with the counterpart · { manager: true }
 *   someone besides you manages a key asset · { flag: 'name' }
 */

/** @typedef {Record<string, any>} Effects */
/** @typedef {{ label: string, cost: string, path?: 'strong'|'pressure', effects?: Effects, if?: Record<string, any>, then?: Effects, else?: Effects, negotiate?: boolean }} Choice */
/**
 * A negotiation table (negotiation.js): what they say they want, why
 * (hidden until you ask or listen), the least each side will take, and the
 * issues an offer is built from. Each option is worth something to you
 * (`you`) and to them (`them`), may serve one of their interests, and has
 * its effects if agreed. `close` applies to any deal that is agreed.
 * @typedef {{
 *   position: string, interests: string[], decoys?: string[], theirWalk: number, yourWalk: number,
 *   quote?: boolean, close?: Effects,
 *   issues: { id: string, label: string, options: { label: string, you: number, them: number, serves?: string, fx?: Effects }[] }[]
 * }} TableData
 */
/**
 * @typedef {{
 *   id: string, title: string, kind: 'natural'|'evil'|'good'|'inside', force: string,
 *   severity: number, needs?: Record<string, any>, counterpart?: string,
 *   setup: string, neutralizedBy: string, lesson: string,
 *   real: { plan: string, tasks: string[] }, choices: Choice[], table?: TableData
 * }} Scenario
 */

/** @type {Scenario[]} */
export const SCENARIOS = [
	/* ── Natural forces ─────────────────────────────────────────────── */
	{
		id: 'hail',
		title: 'Hail on the work truck',
		kind: 'natural',
		force: 'Weather',
		severity: 2,
		needs: { assetKind: 'vehicle' },
		counterpart: 'Body shop',
		setup: 'A spring hailstorm dents the work truck and cracks the windshield. Repair estimate: $6,800. Your policy deductible is $1,000.',
		neutralizedBy: 'Coverage and proof: insured, documented assets shrug off weather.',
		lesson: 'Insurance only works as well as the proof behind it.',
		real: {
			plan: 'Insurance and proof review',
			tasks: ['Photograph each vehicle and piece of equipment', 'Attach the policies as claims', 'Set a date to review each value']
		},
		choices: [
			{
				label: 'File the insurance claim',
				cost: '$1,000 if your proof is in order; slower if not',
				path: 'strong',
				if: { proof: 50 },
				then: { cash: -1000, slow: { pct: 10, seasons: 1 }, note: 'Proof on file: the claim paid. $1,000 deductible, the truck out for a season.' },
				else: { cash: -1000, slow: { pct: 15, seasons: 2 }, note: 'Thin proof: the claim dragged on for two seasons.' }
			},
			{
				label: 'Pay cash for the repair',
				cost: '$6,800 now, no downtime',
				effects: { cash: -6800, note: 'Repaired straight away. The reserve took the hit.' }
			},
			{
				label: 'Keep driving it as is',
				cost: 'Truck worth drops about 30%',
				effects: { worthPct: -30, note: 'Nothing spent now. The truck is worth less, and the damage will show.' }
			},
			{
				label: 'Ask the body shop for a fleet rate',
				cost: 'Commit three future jobs; needs some trust',
				if: { trust: 0 },
				then: { cash: -5780, trust: 1, allies: 1, note: 'Three jobs promised for 15% off. The shop becomes an ally.' },
				else: { cash: -6800, note: 'They do not know you yet. Full price this time.' }
			}
		]
	},
	{
		id: 'market',
		title: 'The market goes quiet',
		kind: 'natural',
		force: 'Market cycle',
		severity: 3,
		needs: { afterSeason: 4 },
		setup: 'Demand in your main line drops 30% for the next three seasons. Nobody did anything wrong; the cycle turned.',
		neutralizedBy: 'A reserve and a second source of revenue.',
		lesson: 'A second source of revenue is cheapest to start before you need it.',
		real: {
			plan: 'New revenue source',
			tasks: ['Write the monthly income you expect from it', 'Set a 90-day endeavor', 'Hold the first three customer conversations']
		},
		choices: [
			{ label: 'Trim expenses by category', cost: 'Cash Out −15%; no growth this season', effects: { slow: { pct: 30, seasons: 3 }, outMonthly: -0.15, note: 'You cut two expense lines. Leaner, but nothing new this season.' } },
			{ label: 'Open a second revenue source', cost: '$2,000', path: 'strong', effects: { cash: -2000, slow: { pct: 20, seasons: 3 }, sources: 1, inMonthly: 0.1, becoming: 2, counts: { formed: 1 }, note: 'A second line opened. It starts small and grows.' } },
			{ label: 'Talk to your lender before you need to', cost: 'One conversation', effects: { slow: { pct: 30, seasons: 3 }, trust: 1, flag: 'standbyLine', note: 'A standby line at 9% is in place, before the need.' } },
			{
				label: 'Wait it out on reserves',
				cost: 'Works with six months of runway',
				if: { runway: 6 },
				then: { slow: { pct: 30, seasons: 3 }, note: 'The reserve carried you. Quiet seasons, no damage.' },
				else: { slow: { pct: 30, seasons: 3 }, cash: -2500, note: 'The reserve was thin. A hard winter on the books.' }
			}
		]
	},
	{
		id: 'illness',
		title: 'You are out for a season',
		kind: 'natural',
		force: 'Illness',
		severity: 3,
		needs: { pushStreak: 3 },
		setup: 'An illness keeps you off work for about three months. Work that depends only on you stops.',
		neutralizedBy: 'Depth: a Manager on key assets, a partner, a reserve.',
		lesson: 'Owner is not the same as Manager. Name both before you need them.',
		real: {
			plan: 'Depth and continuity',
			tasks: ['Name a Manager on each key asset in Ownership', 'Write a one-page how-we-run-it', 'Review disability coverage']
		},
		choices: [
			{ label: 'Pause everything', cost: 'Cash In −40% this season', effects: { slow: { pct: 40, seasons: 1 }, note: 'Everything stopped. Payments still came due.' } },
			{
				label: 'Lean on a named Manager',
				cost: 'Only works if someone besides you manages',
				path: 'strong',
				if: { manager: true },
				then: { slow: { pct: 30, seasons: 1 }, note: 'Your Manager kept the work going at 70%.' },
				else: { slow: { pct: 60, seasons: 1 }, note: 'No one else was named. The work stopped.' }
			},
			{
				label: 'Ask a partner organization to cover',
				cost: 'They keep a quarter of the margin; needs trust',
				if: { trust: 1 },
				then: { slow: { pct: 25, seasons: 1 }, allies: 1, counts: { lifted: 1 }, note: 'A partner covered. Both organizations came through it.' },
				else: { slow: { pct: 60, seasons: 1 }, note: 'No partner trusted you enough yet.' }
			},
			{ label: 'Sell receivables at a discount', cost: 'Cash now at 85%', effects: { cash: 1500, slow: { pct: 60, seasons: 1 }, note: 'Cash now, at a cost. Calm, but expensive.' } }
		]
	},
	{
		id: 'fire',
		title: 'Fire at the leased shop',
		kind: 'natural',
		force: 'Disaster',
		severity: 4,
		needs: { lease: true },
		counterpart: 'Landlord',
		setup: 'An electrical fire closes the shop for two seasons. The lease payment of $1,800 a month is still on the books.',
		neutralizedBy: 'Coverage, a lease you have actually read, and trust with the landlord.',
		lesson: 'The lease clause you skipped is the one that matters on the bad day.',
		real: {
			plan: 'Lease and interruption review',
			tasks: ['Attach the lease as a claim', 'Note the casualty and abatement clauses', 'Price business-interruption coverage']
		},
		table: {
			position: 'The rent stays $1,800 a month while the shop is closed',
			interests: ['relationship', 'risk'],
			theirWalk: 2,
			yourWalk: 0,
			close: { slow: { pct: 40, seasons: 2 } },
			issues: [
				{
					id: 'rent',
					label: 'Rent while closed',
					options: [
						{ label: 'Full rent', you: -2, them: 2 },
						{ label: 'Half rent for three months', you: 0, them: 1, fx: { cash: 2700 } },
						{ label: 'Three months abated', you: 2, them: -1, fx: { cash: 5400 } }
					]
				},
				{
					id: 'term',
					label: 'The lease',
					options: [
						{ label: 'As it is', you: 0, them: 0 },
						{ label: 'Extend by two years', you: 0, them: 2, serves: 'relationship', fx: { counts: { kept: 1 } } }
					]
				},
				{
					id: 'insurance',
					label: 'Their insurance claim',
					options: [
						{ label: 'Leave it to them', you: 0, them: 0 },
						{ label: 'Share your records for their claim', you: 0, them: 1, serves: 'risk' }
					]
				}
			]
		},
		choices: [
			{
				label: 'Use business-interruption coverage',
				cost: 'Only if you carry it',
				path: 'strong',
				if: { coverage: 15 },
				then: { slow: { pct: 15, seasons: 2 }, note: 'Coverage paid 70% of the lost margin.' },
				else: { slow: { pct: 50, seasons: 2 }, note: 'No interruption coverage. Two thin seasons.' }
			},
			{ label: 'Sit down with the landlord', cost: 'Prepare, then make an offer', negotiate: true },
			{ label: 'Relocate to a temporary space', cost: '$5,000 to set up', effects: { cash: -5000, slow: { pct: 15, seasons: 1 }, note: 'Back to 80% next season in a temporary space.' } }
		]
	},

	/* ── Harmful forces ─────────────────────────────────────────────── */
	{
		id: 'bank-details',
		title: 'The changed bank details',
		kind: 'evil',
		force: 'Fraud',
		severity: 3,
		needs: { owedOver: 5000 },
		counterpart: 'Supplier',
		setup: 'An email that looks like your supplier asks you to send this month’s $14,200 to a new bank account.',
		neutralizedBy: 'Process and proof. A call to a number you already have beats every fake email.',
		lesson: 'Never change where money goes based on the same channel that asked.',
		real: {
			plan: 'Payment check',
			tasks: ['Write a two-step check for any change of payee details', 'Store each payee’s verified details as a claim on the organization']
		},
		choices: [
			{ label: 'Call the supplier on the number you already have', cost: 'Five minutes', path: 'strong', effects: { proof: 10, counts: { overcome: 1 }, flag: 'paymentCheck', note: 'The fraud was exposed. Nothing lost.' } },
			{ label: 'Pay as asked', cost: '$14,200', effects: { cash: -14200, note: 'The money went to the fraudster. Recovery may take seasons.' } },
			{ label: 'Hold payment until it is sorted', cost: 'The real supplier waits', effects: { trust: -1, note: 'Nothing lost, but the real supplier waited without word.' } }
		]
	},
	{
		id: 'theft',
		title: 'Equipment taken from the job site',
		kind: 'evil',
		force: 'Theft',
		severity: 2,
		needs: { assetKind: 'equipment' },
		setup: 'A $9,500 generator and tool set disappear overnight.',
		neutralizedBy: 'Proof (serials, receipts), coverage and site security.',
		lesson: 'A claim with a serial number is worth more than a lock.',
		real: {
			plan: 'Equipment proof and security',
			tasks: ['Inventory equipment with serial numbers', 'Attach receipts as claims', 'Price a lockbox and site camera']
		},
		choices: [
			{
				label: 'Police report and insurance claim',
				cost: 'Recovery depends on your proof',
				path: 'strong',
				if: { proof: 50 },
				then: { cash: -950, note: 'Serials and receipts on file: 90% recovered.' },
				else: { cash: -5700, note: 'Without serials, only 40% came back.' }
			},
			{ label: 'Replace it on credit', cost: 'A new loan at 14%', effects: { owed: { name: 'Equipment replacement loan', balance: 9500, payment: 330 }, note: 'Work continues. A new loan on the books.' } },
			{ label: 'Rent until it is sorted', cost: '$600 a season', effects: { cash: -600, note: 'Rented equipment bought time without new debt.' } }
		]
	},
	{
		id: 'extortion',
		title: 'Pay us or else',
		kind: 'evil',
		force: 'Extortion',
		severity: 3,
		needs: { reputation: 4 },
		setup: 'Someone demands $3,000 or they will flood your listings with fake reviews and disrupt your storefront.',
		neutralizedBy: 'Standing, allies and lawful channels. You rise above it; you never copy it.',
		lesson: 'Harmful forces are neutralized by strength and lawful process, not by becoming like them.',
		real: {
			plan: 'Threat response',
			tasks: ['Build a response checklist', 'Keep copies of threats as claims', 'Join or contact a local business association']
		},
		choices: [
			{ label: 'Document it and report it', cost: 'Damage limited to a season', path: 'strong', effects: { slow: { pct: 10, seasons: 1 }, reputation: 1, note: 'Reported to the authorities and the platforms. It ended.' } },
			{ label: 'Rally the business association', cost: 'Uses your standing', path: 'strong', effects: { allies: 2, note: 'Neighbors shared what they had seen. The threat ended.' } },
			{ label: 'Pay quietly', cost: '$3,000 now', effects: { cash: -3000, queue: { id: 'extortion-returns', in: 4 }, note: 'Paid. They may be back.' } },
			{ label: 'Threaten them back', cost: 'Pressure', path: 'pressure', effects: { reputation: -2, note: 'It escalated. Your name took the damage.' } }
		]
	},
	{
		id: 'extortion-returns',
		title: 'They came back',
		kind: 'evil',
		force: 'Extortion',
		severity: 3,
		needs: { followup: true },
		setup: 'The people you paid last year are back, asking for $5,000 this time.',
		neutralizedBy: 'Lawful channels and allies. Paying taught them you would.',
		lesson: 'What you pay a harmful force once, it asks for again.',
		real: { plan: 'Threat response', tasks: ['Report both demands with copies as claims', 'Contact the business association'] },
		choices: [
			{ label: 'Report both demands', cost: 'A season of noise', path: 'strong', effects: { slow: { pct: 10, seasons: 1 }, reputation: 1, note: 'Reported with the first demand on file. It stopped.' } },
			{ label: 'Pay again', cost: '$5,000', effects: { cash: -5000, note: 'Paid again.' } }
		]
	},
	{
		id: 'permit',
		title: 'The permit that needs a fee',
		kind: 'evil',
		force: 'Corruption',
		severity: 3,
		needs: { afterSeason: 3 },
		setup: 'An official hints that an off-the-books payment of $1,500 would get your permit approved this month instead of in six months.',
		neutralizedBy: 'Integrity, documentation, and allies who know the process.',
		lesson: 'A shortcut that has to stay secret is a liability you have not booked yet.',
		real: {
			plan: 'Permit plan',
			tasks: ['List the required documents', 'Schedule the inspections', 'Note every contact and date']
		},
		choices: [
			{ label: 'Refuse and follow the process', cost: 'Two seasons of delay', path: 'strong', effects: { slow: { pct: 10, seasons: 2 }, reputation: 1, flag: 'cleanPermit', note: 'Slower, and nothing to hide later.' } },
			{
				label: 'Escalate through the proper office with records',
				cost: 'Needs good records',
				if: { proof: 60 },
				then: { reputation: 1, allies: 1, note: 'Your records carried it. Approved properly.' },
				else: { slow: { pct: 10, seasons: 2 }, note: 'Thin records. The usual wait.' }
			},
			{ label: 'Pay the fee', cost: '$1,500 and a secret', path: 'pressure', effects: { cash: -1500, queue: { id: 'investigation', in: 5 }, note: 'Approved this month.' } }
		]
	},
	{
		id: 'investigation',
		title: 'An investigation',
		kind: 'evil',
		force: 'Corruption, coming due',
		severity: 4,
		needs: { followup: true },
		setup: 'The office that took your permit fee is under investigation. Your payment is in their records.',
		neutralizedBy: 'Nothing, now. The time was before.',
		lesson: 'The shortcut was a liability all along; this is the bill.',
		real: { plan: 'Make it right', tasks: ['Get counsel', 'Gather every record of the permit', 'Cooperate fully'] },
		choices: [
			{ label: 'Cooperate fully', cost: 'Fines and fees', path: 'strong', effects: { cash: -8000, reputation: -1, note: 'Costly, but on the record and behind you.' } },
			{ label: 'Say nothing', cost: 'Pressure', path: 'pressure', effects: { cash: -15000, reputation: -3, note: 'It went worse for the silence.' } }
		]
	},
	{
		id: 'lawsuit',
		title: 'A nuisance lawsuit',
		kind: 'evil',
		force: 'Litigation abuse',
		severity: 4,
		needs: { afterSeason: 5 },
		setup: 'A former contractor sues for $40,000 on a thin claim, betting you will pay to make it go away.',
		neutralizedBy: 'Proof (signed contracts, records) and a calm process.',
		lesson: 'Contracts are assets. Unsigned work is unprotected ground.',
		real: {
			plan: 'Contracts as assets',
			tasks: ['Write a standard contract', 'Attach signed contracts as claims', 'Add each contract as a Contract asset']
		},
		choices: [
			{
				label: 'Propose mediation',
				cost: 'A negotiation',
				path: 'strong',
				if: { proof: 70 },
				then: { cash: -1000, note: 'Your records showed the claim was thin. Dismissed.' },
				else: { cash: -4000, note: 'Settled in mediation for $4,000.' }
			},
			{
				label: 'Defend fully',
				cost: '$12,000 in legal costs',
				if: { proof: 70 },
				then: { cash: -12000, reputation: 1, note: 'You won. It cost, but the record is clean.' },
				else: { cash: -20000, note: 'A coin toss without records. It went against you.' }
			},
			{ label: 'Settle fast at $8,000', cost: '$8,000', effects: { cash: -8000, note: 'Over in a season. Others may notice it works.' } },
			{ label: 'Countersue to scare them off', cost: 'Pressure: $15,000 and three seasons', path: 'pressure', effects: { cash: -15000, reputation: -1, note: 'Three seasons of fighting. Expensive, and people noticed.' } }
		]
	},
	{
		id: 'predatory',
		title: 'Fast cash, steep price',
		kind: 'evil',
		force: 'Predatory lending',
		severity: 2,
		needs: { runwayUnder: 2 },
		counterpart: 'Your lender',
		setup: 'A lender offers $20,000 today. The fine print works out to about 60% a year, taken daily from your sales.',
		neutralizedBy: 'A reserve, lender relationships, and assets that can become money.',
		lesson: 'Money and assets are both mediums. Sometimes the asset is the better one to move.',
		real: {
			plan: 'Cash reserve target',
			tasks: ['List idle assets', 'Ask your lender about a standby line', 'Set a reserve target in months']
		},
		choices: [
			{ label: 'Take it', cost: 'Sales cut 12% for eight seasons', effects: { cash: 20000, slow: { pct: 12, seasons: 8 }, note: 'Cash now. The daily draws will run for two years.' } },
			{
				label: 'Go to your existing lender with numbers',
				cost: 'Needs some trust',
				path: 'strong',
				if: { trust: 0 },
				then: { owed: { name: 'Short-term loan at 11%', balance: 10000, payment: 900 }, cash: 10000, trust: 1, note: 'A fair short-term loan from someone who knows you.' },
				else: { note: 'They need a history first. No loan this time.' }
			},
			{ label: 'Lease out or sell an idle asset', cost: 'An asset becomes money', path: 'strong', effects: { inMonthly: 400, sources: 1, note: 'An idle asset now earns. No new debt.' } }
		]
	},

	/* ── Good and neutral organizations (never enemies) ──────────────── */
	{
		id: 'joint-venture',
		title: 'A partner proposes a joint venture',
		kind: 'good',
		force: 'Partner organization',
		severity: 0,
		needs: { reputation: 4, afterSeason: 3 },
		counterpart: 'Partner firm',
		setup: 'A complementary firm proposes a new joint organization to bid a $180,000 contract neither can win alone.',
		neutralizedBy: 'Not an enemy. Their rise does not cost yours.',
		lesson: 'Clear Owner and Manager roles turn a good handshake into a durable organization.',
		real: {
			plan: 'Joint venture',
			tasks: ['Propose the ownership: shares, Owner and Manager', 'Add the contract as an asset', 'Set a bid endeavor with tasks']
		},
		table: {
			position: 'A 50/50 joint organization, roles to settle later',
			interests: ['volume', 'risk'],
			theirWalk: 3,
			yourWalk: 1,
			close: { org: { name: 'Joint venture', role: 'Joint' }, inMonthly: 1300, sources: 1, becoming: 2, counts: { formed: 1 } },
			issues: [
				{
					id: 'shares',
					label: 'Shares',
					options: [
						{ label: '50/50', you: 0, them: 1 },
						{ label: '55/45, yours', you: 1, them: 0 },
						{ label: '60/40, yours', you: 2, them: -2 },
						{ label: '45/55, theirs', you: -1, them: 2 }
					]
				},
				{
					id: 'roles',
					label: 'Who manages',
					options: [
						{ label: 'You manage it all', you: 1, them: -1 },
						{ label: 'They manage it all', you: -1, them: 1 },
						{ label: 'Written split: you deliver, they bid', you: 1, them: 1, serves: 'risk', fx: { counts: { aligned: 1 } } }
					]
				},
				{
					id: 'volume',
					label: 'Work for them',
					options: [
						{ label: 'Nothing promised', you: 0, them: 0 },
						{ label: 'First call on your overflow work', you: 0, them: 2, serves: 'volume' },
						{ label: 'A minimum volume, guaranteed', you: -2, them: 2, serves: 'volume' }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down and negotiate', cost: 'Prepare, then make an offer', negotiate: true },
			{ label: 'Accept 50/50 as offered', cost: 'Roles left vague', effects: { org: { name: 'Joint venture', role: 'Joint' }, inMonthly: 1200, sources: 1, counts: { formed: 1 }, queue: { id: 'jv-dispute', in: 3 }, note: 'A fine deal on paper. Nobody said who runs it.' } },
			{ label: 'Decline', cost: 'No risk, no gain', effects: { note: 'Declined politely.' } }
		]
	},
	{
		id: 'jv-dispute',
		title: 'Who runs the joint venture?',
		kind: 'inside',
		force: 'Unclear roles',
		severity: 2,
		needs: { followup: true },
		counterpart: 'Partner firm',
		setup: 'Three seasons in, you and your partner each assumed the other was managing the contract. A deadline slipped.',
		neutralizedBy: 'Written roles: Owner and Manager named.',
		lesson: 'Owner and Manager are separate roles. Write both down at the start.',
		real: { plan: 'Joint venture roles', tasks: ['Name the Manager in writing', 'Agree a monthly check-in'] },
		choices: [
			{ label: 'Sit down and write the roles', cost: 'An afternoon', path: 'strong', effects: { trust: 1, counts: { aligned: 1, kept: 1 }, note: 'Roles written. The work steadied.' } },
			{ label: 'Insist you run it', cost: 'Pressure', path: 'pressure', effects: { trust: -2, reputation: -1, note: 'You got your way. They will leave when they can.' } }
		]
	},
	{
		id: 'guarantee',
		title: 'The lender wants a guarantee',
		kind: 'good',
		force: 'Lender',
		severity: 0,
		needs: { owedOver: 1 },
		counterpart: 'Your lender',
		setup: 'Your bank will renew a $50,000 line, but asks for your personal guarantee.',
		neutralizedBy: 'Not an enemy. A lender protecting itself is doing its job.',
		lesson: 'Know your alternative before you negotiate. It changes every answer.',
		real: {
			plan: 'Credit terms',
			tasks: ['Gather 12 months of cash in and out', 'Ask two lenders for terms', 'Attach the term sheets as claims']
		},
		table: {
			position: 'Your personal guarantee on the $50,000 line',
			interests: ['risk', 'certainty'],
			theirWalk: 2,
			yourWalk: -1,
			quote: true,
			issues: [
				{
					id: 'security',
					label: 'Security',
					options: [
						{ label: 'Personal guarantee', you: -2, them: 2, serves: 'risk', fx: { flag: 'personalGuarantee' } },
						{ label: 'Pledge one asset', you: -1, them: 1, serves: 'risk' },
						{ label: 'Nothing extra', you: 0, them: -1 }
					]
				},
				{
					id: 'reporting',
					label: 'Reporting',
					options: [
						{ label: 'None', you: 0, them: 0 },
						{ label: 'Quarterly statements', you: 0, them: 1, serves: 'certainty', fx: { proof: 5 } }
					]
				},
				{
					id: 'size',
					label: 'Line size',
					options: [
						{ label: '$50,000', you: 0, them: 0 },
						{ label: '$35,000', you: -1, them: 1, serves: 'risk' }
					]
				}
			]
		},
		choices: [
			{ label: 'Sign the personal guarantee', cost: 'Your own exposure rises', effects: { flag: 'personalGuarantee', counts: { kept: 1 }, note: 'Renewed. You are now the Guarantor on the line.' } },
			{ label: 'Offer specific collateral instead', cost: 'Pledge one asset', path: 'strong', effects: { trust: 1, counts: { kept: 1 }, note: 'Exposure limited to the pledged asset.' } },
			{ label: 'Shop a second lender first', cost: 'Builds your alternative', path: 'strong', effects: { trust: 1, counts: { kept: 1 }, note: 'With a written offer in hand, the guarantee was dropped.' } },
			{ label: 'Sit down and negotiate the terms', cost: 'Prepare, then make an offer', negotiate: true }
		]
	},
	{
		id: 'supplier',
		title: 'Supplier raises prices 18%',
		kind: 'good',
		force: 'Supplier',
		severity: 0,
		needs: { afterSeason: 2 },
		counterpart: 'Supplier',
		setup: 'Your main supplier’s own costs rose; they pass on an 18% increase next season.',
		neutralizedBy: 'Not an enemy. Solve the shared problem.',
		lesson: 'Trade on what each side values differently.',
		real: {
			plan: 'Supplier agreement',
			tasks: ['Ask for their cost drivers', 'Prepare a volume forecast', 'Draft terms']
		},
		table: {
			position: 'An 18% increase from next season',
			interests: ['certainty', 'costs'],
			theirWalk: 3,
			yourWalk: -1,
			quote: true,
			issues: [
				{
					id: 'price',
					label: 'Price',
					options: [
						{ label: '+18% as asked', you: -3, them: 3, fx: { outMonthly: 0.06 } },
						{ label: '+10%', you: -1, them: 1, fx: { outMonthly: 0.035 } },
						{ label: '+5%', you: 0, them: -1, fx: { outMonthly: 0.017 } },
						{ label: 'Hold the price', you: 1, them: -3 }
					]
				},
				{
					id: 'volume',
					label: 'Commitment',
					options: [
						{ label: 'No commitment', you: 0, them: 0 },
						{ label: '6 months of volume', you: 0, them: 1, serves: 'certainty' },
						{ label: '12 months of volume', you: 0, them: 2, serves: 'certainty', fx: { counts: { kept: 1 } } }
					]
				},
				{
					id: 'terms',
					label: 'Payment',
					options: [
						{ label: 'Pay in 30 days', you: 0, them: 0 },
						{ label: 'Pay in 15 days', you: 0, them: 1, serves: 'costs' },
						{ label: 'A deposit up front', you: -1, them: 1, serves: 'costs', fx: { cash: -1500 } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down and negotiate', cost: 'Prepare, then make an offer', negotiate: true },
			{
				label: 'Pay earlier for a discount',
				cost: 'Works with four months of runway',
				if: { runway: 4 },
				then: { outMonthly: 0.04, trust: 1, note: 'Paying in 15 days instead of 30 held it to +10%.' },
				else: { outMonthly: 0.06, note: 'Too thin to pay early. The full increase applied.' }
			},
			{ label: 'Switch suppliers', cost: 'A season of quality risk', effects: { outMonthly: -0.02, slow: { pct: 10, seasons: 1 }, note: 'Cheaper, with a rough season.' } },
			{ label: 'Demand they hold the price', cost: 'Pressure', path: 'pressure', effects: { trust: -2, reputation: -1, note: 'They held it once. You are last in line now.' } }
		]
	},
	{
		id: 'school',
		title: 'The school asks for help',
		kind: 'good',
		force: 'Community',
		severity: 0,
		needs: { assetKind: 'equipment' },
		counterpart: 'Local school',
		setup: 'A local school asks to use your space or equipment on Saturdays for a trades program, or for a $2,000 sponsorship.',
		neutralizedBy: 'Not an enemy. Helping a good organization rise counts toward your Kingdom.',
		lesson: 'An asset’s rights can create value without changing its owner.',
		real: {
			plan: 'Use agreement',
			tasks: ['Draft a use agreement', 'Add the school as an organization', 'Attach proof of insurance as a claim']
		},
		choices: [
			{ label: 'Lend it under a simple use agreement', cost: 'Saturdays', path: 'strong', effects: { reputation: 2, allies: 1, counts: { lifted: 1, kept: 1 }, note: 'The program runs on your equipment. A hiring pipeline opens.' } },
			{ label: 'Give the sponsorship', cost: '$2,000', effects: { cash: -2000, reputation: 1, counts: { lifted: 1 }, note: 'The program is funded.' } },
			{ label: 'Decline politely', cost: 'Nothing', effects: { note: 'Declined.' } }
		]
	},
	{
		id: 'buyer',
		title: 'Someone wants your best asset',
		kind: 'good',
		force: 'Buyer',
		severity: 0,
		needs: { assetKind: 'equipment', afterSeason: 3 },
		counterpart: 'Buyer',
		setup: 'A firm offers $48,000 for equipment you carry at $35,000 and use about half the year.',
		neutralizedBy: 'Not an enemy. An offer shows what your asset is worth to others.',
		lesson: 'Renting and leasing turn idle assets into revenue without letting go.',
		real: {
			plan: 'Equipment leasing',
			tasks: ['Write the lease as a contract asset', 'Record the monthly income expected', 'Set an upkeep schedule']
		},
		table: {
			position: '$48,000 to buy the equipment outright',
			interests: ['time', 'certainty'],
			theirWalk: 3,
			yourWalk: 1,
			issues: [
				{
					id: 'deal',
					label: 'The deal',
					options: [
						{ label: 'Sell for $48,000', you: 0, them: 2, fx: { cash: 48000, sellAsset: 'equipment' } },
						{ label: 'Lease at $1,100 a month', you: 2, them: 0, serves: 'time', fx: { inMonthly: 1100, sources: 1 } },
						{ label: 'Lease at $900 with an option to buy', you: 1, them: 2, serves: 'time', fx: { inMonthly: 900, sources: 1 } }
					]
				},
				{
					id: 'upkeep',
					label: 'Upkeep',
					options: [
						{ label: 'You keep the upkeep', you: -1, them: 1 },
						{ label: 'They take the upkeep', you: 1, them: -1 }
					]
				},
				{
					id: 'term',
					label: 'Term',
					options: [
						{ label: '6 months', you: 1, them: 0 },
						{ label: '12 months', you: 0, them: 1, serves: 'certainty' }
					]
				}
			]
		},
		choices: [
			{ label: 'Sell it', cost: 'The asset leaves', effects: { cash: 48000, sellAsset: 'equipment', note: 'Sold. Cash up, worth down, and the work it did is gone.' } },
			{ label: 'Lease it to them instead', cost: 'They get use rights', path: 'strong', effects: { inMonthly: 1100, sources: 1, trust: 1, counts: { kept: 1 }, note: 'You stay Owner. $1,100 a month in lease income.' } },
			{ label: 'Share it: you own, they manage for a fee', cost: 'Upkeep shifts to them', effects: { inMonthly: 600, counts: { aligned: 1 }, flag: 'outsideManager', note: 'Both benefit. Upkeep is theirs.' } },
			{ label: 'Sit down and negotiate', cost: 'Prepare, then make an offer', negotiate: true }
		]
	},

	/* ── Inside your Sphere ─────────────────────────────────────────── */
	{
		id: 'stalled',
		title: 'One of your organizations has stalled',
		kind: 'inside',
		force: 'Your own organization',
		severity: 2,
		needs: { stalled: true },
		setup: 'One of your organizations has not added capacity, a customer or a skill in six months. It is quietly pulling you down.',
		neutralizedBy: 'Attention. Becoming and overcoming are chosen, season by season.',
		lesson: 'If your organizations are not becoming and overcoming, neither are you.',
		real: {
			plan: 'Organization review',
			tasks: ['Write the organization’s role in your Sphere', 'Set one 90-day aim', 'Decide: keep, merge, or let go']
		},
		choices: [
			{ label: 'Reinvest with a clear aim', cost: '$1,500', path: 'strong', effects: { cash: -1500, becoming: 2, unstall: true, note: 'One clear aim, funded. It is moving again.' } },
			{ label: 'Appoint a Manager', cost: 'You stay Owner', effects: { manager: true, unstall: true, counts: { aligned: 1 }, note: 'Day-to-day handed to a Manager.' } },
			{ label: 'Merge it into a stronger organization', cost: 'Its assets move', effects: { mergeStalled: true, counts: { aligned: 1 }, note: 'Merged. Its assets now sit with the stronger organization.' } },
			{ label: 'Let it go', cost: 'No shame', effects: { closeStalled: true, note: 'Closed. Its assets passed to its Owner.' } }
		]
	},

	/* ── Seattle's twelve (opening portfolio) ────────────────────────── */
	{
		id: 'repair-service',
		title: 'A repair service of your own',
		kind: 'good',
		force: 'Opportunity',
		severity: 0,
		needs: { beforeSeason: 9 },
		counterpart: 'Tool owner',
		setup: 'Neighbors keep asking you to fix things. A retired machinist down the street has a full shop of tools he barely uses. You have the skill, and little cash to spare.',
		neutralizedBy: 'Not an enemy. A shared tool is worth more working than sitting.',
		lesson: 'Start with what you can borrow, and prove it before you buy.',
		real: {
			plan: 'Repair service pilot',
			tasks: [
				'List the tools you need and who has them',
				'Write a shared-use agreement: days, upkeep, and what happens if something breaks',
				'Agree a pilot with three customers and write down what each paid'
			]
		},
		table: {
			position: 'Use the shop any time for $300 a month',
			interests: ['relationship', 'recognition'],
			theirWalk: 2,
			yourWalk: 0,
			close: { sources: 1, becoming: 2, counts: { formed: 1 } },
			issues: [
				{
					id: 'fee',
					label: 'Use fee',
					options: [
						{ label: '$300 a month', you: -1, them: 2, fx: { inMonthly: 500 } },
						{ label: '$150 a month', you: 0, them: 1, fx: { inMonthly: 650 } },
						{ label: 'A tenth of each job', you: 1, them: 0, fx: { inMonthly: 700 } }
					]
				},
				{
					id: 'upkeep',
					label: 'Upkeep',
					options: [
						{ label: 'He keeps it all up', you: 1, them: -1 },
						{ label: 'You oil, sharpen and replace what you wear out', you: 0, them: 1, serves: 'relationship', fx: { counts: { kept: 1 } } }
					]
				},
				{
					id: 'his-part',
					label: 'His part',
					options: [
						{ label: 'Nothing more', you: 0, them: 0 },
						{ label: 'He teaches one Saturday a month, and the shop carries his name', you: 0, them: 2, serves: 'recognition', fx: { counts: { lifted: 1 } } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down with the tool owner', cost: 'Prepare, then make an offer', negotiate: true },
			{ label: 'Buy your own tools', cost: '$4,000', effects: { cash: -4000, sources: 1, inMonthly: 700, counts: { formed: 1 }, note: 'Your own tools, your own schedule. The reserve is thinner.' } },
			{ label: 'Pilot with one customer first', cost: 'A month of evenings', path: 'strong', effects: { inMonthly: 250, proof: 5, note: 'One paying customer, written down. Now you know what the work is worth.' } },
			{ label: 'Not now', cost: 'Nothing', effects: { note: 'Not now. The neighbors will ask again.' } }
		]
	},
	{
		id: 'breakdown',
		title: 'The truck will not start',
		kind: 'natural',
		force: 'Breakdown',
		severity: 2,
		needs: { assetKind: 'vehicle', afterSeason: 2 },
		counterpart: 'Delivery partner',
		setup: 'The transmission fails in a busy month. Repair: $3,200 and two weeks. Three jobs are booked this week.',
		neutralizedBy: 'A maintenance reserve, and someone you can call.',
		lesson: 'Every vehicle is a future repair bill. Save for it before it arrives.',
		real: {
			plan: 'Vehicle contingency',
			tasks: ['Set a monthly maintenance reserve for each vehicle', 'Name a rental or a partner to call when one is down', 'Record service dates on the asset']
		},
		choices: [
			{
				label: 'Repair it from the reserve',
				cost: '$3,200; works with three months of runway',
				path: 'strong',
				if: { runway: 3 },
				then: { cash: -3200, slow: { pct: 5, seasons: 1 }, note: 'The reserve paid for it. Two quiet weeks.' },
				else: { owed: { name: 'Repair on credit', balance: 3200, payment: 180 }, slow: { pct: 5, seasons: 1 }, note: 'No reserve: the repair went on credit.' }
			},
			{ label: 'Rent a truck while it is fixed', cost: '$3,200 repair and $900 rental', effects: { cash: -4100, note: 'No job missed. It cost more.' } },
			{
				label: 'Ask a delivery partner to carry the jobs',
				cost: 'They keep the margin on three jobs; needs some trust',
				if: { trust: 0 },
				then: { cash: -3200, trust: 1, allies: 1, counts: { lifted: 1 }, note: 'Your partner carried the jobs. Both of you came out ahead.' },
				else: { cash: -3200, slow: { pct: 15, seasons: 1 }, note: 'They did not know you well enough. The jobs waited.' }
			},
			{ label: 'Push the jobs back', cost: 'Customers wait two weeks', effects: { cash: -3200, slow: { pct: 15, seasons: 1 }, reputation: -1, note: 'Fixed, but customers waited and one went elsewhere.' } }
		]
	},
	{
		id: 'late-payment',
		title: 'The customer has not paid',
		kind: 'natural',
		force: 'Late payment',
		severity: 2,
		needs: { afterSeason: 1 },
		counterpart: 'Customer',
		setup: 'Your biggest customer owes $6,000, now 60 days late. They say money is tight and they will pay soon. Your own bills are due.',
		neutralizedBy: 'A reserve, written terms, and a relationship that can talk about it.',
		lesson: 'Promised money is not received money. Plan on what is in hand.',
		real: {
			plan: 'Collections and reserve',
			tasks: ['Write payment terms on every invoice', 'Set a reserve target of three months of costs', 'Agree a plan with any customer more than 30 days late']
		},
		table: {
			position: 'Full payment soon, no date given',
			interests: ['cash', 'relationship'],
			theirWalk: 1,
			yourWalk: 0,
			issues: [
				{
					id: 'schedule',
					label: 'Schedule',
					options: [
						{ label: 'All of it this month', you: 2, them: -2 },
						{ label: 'Half now, half in 60 days', you: 1, them: 1, serves: 'cash', fx: { cash: -300 } },
						{ label: 'Four monthly payments', you: 0, them: 2, serves: 'cash', fx: { cash: -600 } }
					]
				},
				{
					id: 'future',
					label: 'Future work',
					options: [
						{ label: 'Stop work until paid', you: 1, them: -1 },
						{ label: 'Keep working, with a deposit on new jobs', you: 1, them: 1, serves: 'relationship', fx: { flag: 'deposits' } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down with the customer', cost: 'Prepare, then make an offer', negotiate: true },
			{
				label: 'Carry it on your reserve',
				cost: 'Works with three months of runway',
				path: 'strong',
				if: { runway: 3 },
				then: { note: 'The reserve covered the gap. They paid in month four.' },
				else: { cash: -1200, note: 'The reserve was thin: late fees and a short loan of your own.' }
			},
			{ label: 'Sell the invoice to a factor', cost: 'Cash now at 85%', effects: { cash: -900, note: 'Cash now, at a cost.' } },
			{ label: 'Threaten collections', cost: 'Pressure', path: 'pressure', effects: { trust: -2, reputation: -1, inMonthly: -0.08, note: 'They paid, and took their next jobs elsewhere.' } }
		]
	},
	{
		id: 'flood',
		title: 'Water in the storage unit',
		kind: 'natural',
		force: 'Flood',
		severity: 3,
		needs: { afterSeason: 3 },
		counterpart: 'Neighbor business',
		setup: 'A burst water main floods your storage unit. About $7,000 of stock and tools are soaked, and two customers’ items in your care are damaged.',
		neutralizedBy: 'Coverage, proof of what was there, and neighbors who will lend a corner.',
		lesson: 'What you hold for others is your responsibility too. Record it and insure it.',
		real: {
			plan: 'Storage and custody review',
			tasks: ['List what is stored and whose it is', 'Photograph stored items and attach them as claims', 'Check that coverage includes customers’ items in your care']
		},
		choices: [
			{
				label: 'File the claim with your inventory list',
				cost: 'Recovery depends on your proof',
				path: 'strong',
				if: { proof: 50 },
				then: { cash: -1000, slow: { pct: 10, seasons: 1 }, note: 'Your list matched the claim. Most of it was paid.' },
				else: { cash: -5000, slow: { pct: 15, seasons: 1 }, note: 'Without a list, the adjuster paid only for what you could prove.' }
			},
			{
				label: 'Share a neighbor’s space while it dries',
				cost: 'Needs some trust; you help them in return',
				if: { trust: 0 },
				then: { cash: -3000, trust: 1, allies: 1, counts: { lifted: 1 }, note: 'Their back room kept you open. You owe them a favor, gladly.' },
				else: { cash: -4000, slow: { pct: 20, seasons: 1 }, note: 'No space came through. A slow season.' }
			},
			{ label: 'Make the customers whole first', cost: '$2,500 to the customers, then restock', effects: { cash: -6000, reputation: 1, counts: { kept: 1 }, note: 'You paid the customers before anything else. They told others.' } },
			{ label: 'Restock and say nothing', cost: '$7,000', effects: { cash: -7000, reputation: -1, note: 'Back to work quickly. The customers found out later.' } }
		]
	},
	{
		id: 'partner-equipment',
		title: 'A partner offers equipment',
		kind: 'good',
		force: 'Partner organization',
		severity: 0,
		needs: { afterSeason: 2 },
		counterpart: 'Partner firm',
		setup: 'A partner firm offers their spare trailer and lift, worth about $22,000: “use it whenever.” Nobody has said who fixes it, who insures it, or what happens if they want it back.',
		neutralizedBy: 'Not an enemy. Write down rights before you rely on them.',
		lesson: 'Use without written rights is a favor, not an asset.',
		real: {
			plan: 'Shared equipment agreement',
			tasks: ['Write who may use it and when', 'Name who maintains it and who insures it', 'Write the exit: notice, and condition on return']
		},
		table: {
			position: 'Use it whenever, nothing written',
			interests: ['risk', 'relationship'],
			theirWalk: 2,
			yourWalk: 1,
			close: { asset: { name: 'Shared trailer and lift (use rights)', kind: 'equipment', worth: 0 }, inMonthly: 0.06, counts: { aligned: 1 } },
			issues: [
				{
					id: 'use',
					label: 'Use',
					options: [
						{ label: 'Any time', you: 2, them: -1 },
						{ label: 'Booked days on a shared calendar', you: 1, them: 1, serves: 'risk' }
					]
				},
				{
					id: 'upkeep',
					label: 'Upkeep and insurance',
					options: [
						{ label: 'They keep it all', you: 1, them: -1 },
						{ label: 'You maintain; they insure', you: 0, them: 1, serves: 'risk' },
						{ label: 'You maintain and insure', you: -1, them: 2, serves: 'risk', fx: { outMonthly: 60 } }
					]
				},
				{
					id: 'exit',
					label: 'If they want it back',
					options: [
						{ label: 'Nothing written', you: 0, them: 0 },
						{ label: '60 days’ notice, returned as received', you: 1, them: 1, serves: 'relationship', fx: { counts: { kept: 1 } } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down and write the terms', cost: 'Prepare, then make an offer', negotiate: true },
			{ label: 'Take it on a handshake', cost: 'Nothing written', effects: { inMonthly: 0.06, queue: { id: 'equipment-dispute', in: 3 }, note: 'More work, right away. Nobody wrote anything down.' } },
			{ label: 'Rent from a rental yard instead', cost: '$250 a month', effects: { outMonthly: 250, inMonthly: 0.05, note: 'Clear terms, and a bill each month.' } },
			{ label: 'Decline with thanks', cost: 'Nothing', effects: { note: 'Declined with thanks. The relationship is intact.' } }
		]
	},
	{
		id: 'equipment-dispute',
		title: 'The lift broke on your job',
		kind: 'inside',
		force: 'Unwritten terms',
		severity: 2,
		needs: { followup: true },
		counterpart: 'Partner firm',
		setup: 'The borrowed lift failed on your job. Your partner says you owe the $4,000 repair; you say it was worn out. Now they want it back next week.',
		neutralizedBy: 'Written rights, upkeep and exit terms.',
		lesson: 'The terms you skip at the start are the ones you argue about later.',
		real: { plan: 'Shared equipment agreement', tasks: ['Write upkeep and repair terms for anything shared', 'Agree notice before return'] },
		choices: [
			{ label: 'Split the repair and write terms now', cost: '$2,000', path: 'strong', effects: { cash: -2000, trust: 1, counts: { aligned: 1, kept: 1 }, note: 'Repair split, terms written. You still have the lift, on paper this time.' } },
			{ label: 'Pay it all and give it back', cost: '$4,000 and the extra work', effects: { cash: -4000, inMonthly: -0.06, note: 'Paid and returned. The friendship held; the extra work did not.' } },
			{ label: 'Refuse to pay', cost: 'Pressure', path: 'pressure', effects: { trust: -2, reputation: -1, inMonthly: -0.06, note: 'They took it back and stopped returning calls.' } }
		]
	},
	{
		id: 'exclusive',
		title: 'A discount with a lock on it',
		kind: 'evil',
		force: 'Coercive terms',
		severity: 2,
		needs: { afterSeason: 2 },
		counterpart: 'Distributor',
		setup: 'A distributor offers 20% off everything if you buy only from them for three years. Leaving early costs $15,000. The rep wants a signature today.',
		neutralizedBy: 'Alternatives, pooled demand with others, and the patience to read before signing.',
		lesson: 'A deal you must sign today is built for their benefit, not yours.',
		real: {
			plan: 'Buying policy',
			tasks: ['Keep two suppliers for anything important', 'Never sign exclusive terms the same day', 'Ask neighboring businesses about buying together']
		},
		choices: [
			{
				label: 'Counter: one year, no exclusivity',
				cost: 'Stronger with records of what you buy',
				path: 'strong',
				if: { proof: 40 },
				then: { outMonthly: -0.04, note: 'Your purchase records showed your volume. One year at 10% off, no lock.' },
				else: { note: 'Without records of your volume, they passed. Nothing lost.' }
			},
			{ label: 'Pool orders with neighboring businesses', cost: 'An afternoon of calls', path: 'strong', effects: { outMonthly: -0.05, allies: 1, counts: { lifted: 1 }, note: 'Three businesses buying together got 12% off elsewhere, with no lock.' } },
			{ label: 'Sign today', cost: '20% off, locked for three years', effects: { outMonthly: -0.08, flag: 'lockedIn', queue: { id: 'locked-in', in: 4 }, note: 'Signed. The savings start now.' } },
			{ label: 'Walk away', cost: 'Nothing', effects: { note: 'You kept your options. Prices unchanged.' } }
		]
	},
	{
		id: 'locked-in',
		title: 'The lock closes',
		kind: 'evil',
		force: 'Coercive terms, coming due',
		severity: 3,
		needs: { followup: true },
		counterpart: 'Distributor',
		setup: 'A year in, the distributor raises prices 25%. Your contract says you cannot buy elsewhere until year three, or you pay $15,000.',
		neutralizedBy: 'Records, and advice before you act.',
		lesson: 'Read the exit before you sign the entry.',
		real: { plan: 'Contract review', tasks: ['Attach every supply contract as a claim', 'Note each exit clause and its date'] },
		choices: [
			{
				label: 'Take the contract and your records to a lawyer',
				cost: '$1,500',
				path: 'strong',
				if: { proof: 50 },
				then: { cash: -1500, note: 'The price clause did not allow it. The old price stands.' },
				else: { cash: -1500, outMonthly: 0.1, note: 'Your copy was missing pages. The increase stood.' }
			},
			{ label: 'Pay the exit fee', cost: '$15,000', effects: { cash: -15000, note: 'Free, at a price.' } },
			{ label: 'Live with it', cost: 'Cash Out up for two years', effects: { outMonthly: 0.12, note: 'You paid more every month until the lock ran out.' } }
		]
	},
	{
		id: 'overlap',
		title: 'Another good outfit in your lane',
		kind: 'good',
		force: 'Good organization',
		severity: 0,
		needs: { afterSeason: 3 },
		counterpart: 'Neighbor provider',
		setup: 'A well-run organization opens nearby offering much of what you offer. Customers ask whether you are competitors or partners.',
		neutralizedBy: 'Not an enemy. Their rise does not cost yours.',
		lesson: 'Two good organizations that refer to each other serve more people than two that undercut.',
		real: {
			plan: 'Alliance and referrals',
			tasks: ['Write what each of you does best', 'Agree how referrals pass and how they are thanked', 'Meet once a quarter']
		},
		table: {
			position: 'Each keeps to their own customers',
			interests: ['volume', 'recognition'],
			theirWalk: 2,
			yourWalk: 0,
			close: { allies: 1, counts: { aligned: 1 } },
			issues: [
				{
					id: 'split',
					label: 'Who does what',
					options: [
						{ label: 'Both of us, everything', you: 0, them: 0 },
						{ label: 'Each takes the work they do best', you: 1, them: 1, serves: 'volume', fx: { inMonthly: 0.06 } }
					]
				},
				{
					id: 'refer',
					label: 'Referrals',
					options: [
						{ label: 'None', you: 0, them: 0 },
						{ label: 'Overflow both ways', you: 1, them: 1, serves: 'volume', fx: { inMonthly: 0.04 } },
						{ label: 'A finder’s fee on each referral', you: 0, them: 1, fx: { inMonthly: 0.03 } }
					]
				},
				{
					id: 'name',
					label: 'In public',
					options: [
						{ label: 'Stay quiet', you: 0, them: 0 },
						{ label: 'Name each other as recommended partners', you: 0, them: 1, serves: 'recognition', fx: { reputation: 1 } }
					]
				}
			]
		},
		choices: [
			{ label: 'Meet and divide the work', cost: 'Prepare, then make an offer', negotiate: true },
			{ label: 'Cut prices to keep customers', cost: 'Cash In down, theirs too', effects: { inMonthly: -0.08, note: 'You kept most customers at thinner margins. So did they.' } },
			{ label: 'Refer what you do not do well', cost: 'A few jobs go to them', path: 'strong', effects: { inMonthly: 0.03, allies: 1, reputation: 1, counts: { lifted: 1 }, note: 'They began sending work back your way.' } },
			{ label: 'Carry on as before', cost: 'Nothing', effects: { inMonthly: -0.03, note: 'A few customers drifted. No harm done.' } }
		]
	},
	{
		id: 'growth-strain',
		title: 'More work than hands',
		kind: 'inside',
		force: 'Growth',
		severity: 2,
		needs: { afterSeason: 4, inOver: 6000 },
		setup: 'Orders are up 40%. You are working nights, two jobs went out late, and one came back with a complaint.',
		neutralizedBy: 'Training, delegation, and growing in stages.',
		lesson: 'Growth you cannot deliver is a promise you cannot keep.',
		real: {
			plan: 'Capacity and training',
			tasks: ['Write how each common job is done, step by step', 'Train one person on the most common job', 'Limit new work until deliveries are on time again']
		},
		choices: [
			{ label: 'Train someone and hand over a job type', cost: '$2,000 and a slow month', path: 'strong', effects: { cash: -2000, slow: { pct: 10, seasons: 1 }, becoming: 2, manager: true, counts: { aligned: 1 }, note: 'A trained hand runs the common jobs. You run the business.' } },
			{ label: 'Grow in stages, with a waiting list', cost: 'Some orders wait', path: 'strong', effects: { reputation: 1, counts: { kept: 1 }, note: 'Fewer promises, all kept. The waiting list became a selling point.' } },
			{ label: 'Hire fast', cost: '$900 a month more', effects: { outMonthly: 900, inMonthly: 0.15, slow: { pct: 10, seasons: 2 }, note: 'More hands, untrained. Two rough seasons, then better.' } },
			{ label: 'Push through yourself', cost: 'Nights and weekends', effects: { inMonthly: 0.1, reputation: -1, queue: { id: 'illness', in: 3 }, note: 'You delivered most of it. It wore on you.' } }
		]
	},
	{
		id: 'title-dispute',
		title: 'Whose land is it?',
		kind: 'natural',
		force: 'A rights dispute',
		severity: 3,
		needs: { assetKind: 'land' },
		counterpart: 'Neighbor',
		setup: 'A neighbor says the back 40 feet of your parcel is theirs, from an old fence line. Someone who wants to lease your land waits until it is settled.',
		neutralizedBy: 'Proof: the deed, a survey, and records kept as claims.',
		lesson: 'Your rights are only as strong as the papers behind them.',
		real: {
			plan: 'Title and rights review',
			tasks: ['Attach the deed and any survey as claims', 'Order a survey if the lines are unclear', 'Hold commitments on the land until it is settled']
		},
		choices: [
			{
				label: 'Show the deed and propose a joint survey',
				cost: '$1,200 for the survey',
				path: 'strong',
				if: { proof: 50 },
				then: { cash: -1200, trust: 1, note: 'The survey matched your deed. The neighbor accepted it.' },
				else: { cash: -1200, worthPct: -5, note: 'Your papers were thin. You settled on a new line, a little smaller.' }
			},
			{ label: 'Ask a neutral mediator', cost: '$800 and a season', effects: { cash: -800, slow: { pct: 5, seasons: 1 }, trust: 1, counts: { kept: 1 }, note: 'A mediator helped you both agree. The neighbor is still a neighbor.' } },
			{ label: 'Go to court', cost: '$9,000 and a year', effects: { cash: -9000, slow: { pct: 10, seasons: 4 }, trust: -1, note: 'You won the line and lost a year.' } },
			{ label: 'Build the fence where you think it goes', cost: 'Pressure', path: 'pressure', effects: { trust: -2, reputation: -1, note: 'The fence went up. So did the tension.' } }
		]
	},
	{
		id: 'big-contract',
		title: 'A contract bigger than you',
		kind: 'good',
		force: 'Customer',
		severity: 0,
		needs: { reputation: 3, afterSeason: 4 },
		counterpart: 'Big customer',
		setup: 'A regional company offers a $90,000 contract over a year. It is three times your usual work, and they want it delivered on their schedule.',
		neutralizedBy: 'Not an enemy. Grow by what you can deliver.',
		lesson: 'Promise in phases what you can deliver in phases.',
		real: {
			plan: 'Capacity-based growth',
			tasks: ['Write what you can deliver each month now', 'Name a subcontractor or partner for the rest', 'Propose phases with a review after each']
		},
		table: {
			position: 'All of it, on our schedule, from next month',
			interests: ['certainty', 'time'],
			theirWalk: 2,
			yourWalk: 1,
			close: { sources: 1, becoming: 2 },
			issues: [
				{
					id: 'scope',
					label: 'Scope',
					options: [
						{ label: 'All of it at once', you: -1, them: 2, fx: { inMonthly: 3000, queue: { id: 'missed-deadline', in: 2 } } },
						{ label: 'Phase one, then a review', you: 1, them: 1, serves: 'certainty', fx: { inMonthly: 1500, counts: { kept: 1 } } }
					]
				},
				{
					id: 'help',
					label: 'Who delivers',
					options: [
						{ label: 'You alone', you: 0, them: 0 },
						{ label: 'You, with a named subcontractor', you: 0, them: 1, serves: 'time', fx: { inMonthly: 800, counts: { lifted: 1 } } }
					]
				},
				{
					id: 'pay',
					label: 'Payment',
					options: [
						{ label: 'In 60 days', you: -1, them: 1 },
						{ label: 'Monthly, on delivery', you: 1, them: 0 },
						{ label: 'A deposit, then monthly', you: 2, them: -1, fx: { cash: 5000 } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down and shape the contract', cost: 'Prepare, then make an offer', negotiate: true },
			{
				label: 'Take it all',
				cost: 'Works if someone besides you manages',
				if: { manager: true },
				then: { inMonthly: 2500, sources: 1, becoming: 2, counts: { kept: 1 }, note: 'Your Manager ran the extra work. Delivered.' },
				else: { inMonthly: 3000, sources: 1, queue: { id: 'missed-deadline', in: 2 }, note: 'Signed. The work begins.' }
			},
			{ label: 'Subcontract part to a good organization', cost: 'They keep a third', path: 'strong', effects: { inMonthly: 2000, sources: 1, allies: 1, counts: { lifted: 1, kept: 1 }, note: 'Two organizations delivered what neither could alone.' } },
			{ label: 'Decline politely', cost: 'Nothing', effects: { note: 'Declined. They may come back when you are bigger.' } }
		]
	},
	{
		id: 'missed-deadline',
		title: 'Behind on the big contract',
		kind: 'inside',
		force: 'More promised than delivered',
		severity: 3,
		needs: { followup: true },
		counterpart: 'Big customer',
		setup: 'Two months in, you are behind. The customer invokes a $6,000 penalty and wants a recovery plan by Friday.',
		neutralizedBy: 'Honest numbers, help brought in early, and a plan in writing.',
		lesson: 'Tell the customer early. Late news costs more than bad news.',
		real: { plan: 'Recovery plan', tasks: ['Write what you can deliver each week from here', 'Bring in help for the rest', 'Send the customer the plan'] },
		choices: [
			{ label: 'Bring in help and send a written recovery plan', cost: '$3,000', path: 'strong', effects: { cash: -3000, counts: { kept: 1 }, note: 'The plan was honest and the help was real. They waived the penalty.' } },
			{ label: 'Pay the penalty and keep going', cost: '$6,000', effects: { cash: -6000, note: 'Paid. The schedule is still tight.' } },
			{ label: 'Blame the schedule they set', cost: 'Pressure', path: 'pressure', effects: { trust: -2, reputation: -1, inMonthly: -0.2, note: 'They ended the contract.' } }
		]
	},
	{
		id: 'family-time',
		title: 'Family needs you home',
		kind: 'inside',
		force: 'Competing commitments',
		severity: 2,
		needs: { afterSeason: 2 },
		setup: 'A parent needs care for the next few months, and your children need you more at home. You will have about half your usual hours.',
		neutralizedBy: 'Depth: a Manager, written ways of working, and a reserve.',
		lesson: 'Your family is a Sphere too. Build your work so it can run when you are needed at home.',
		real: {
			plan: 'Workload and continuity',
			tasks: ['Write which work only you can do, and hand off the rest', 'Name who decides when you are away', 'Set a reduced schedule and tell customers early']
		},
		choices: [
			{ label: 'Put family first and reduce scope', cost: 'Cash In down for two seasons', path: 'strong', effects: { slow: { pct: 25, seasons: 2 }, counts: { kept: 1 }, note: 'Fewer jobs, and every promise kept, at home and at work.' } },
			{
				label: 'Lean on a named Manager',
				cost: 'Only works if someone besides you manages',
				path: 'strong',
				if: { manager: true },
				then: { slow: { pct: 10, seasons: 2 }, counts: { kept: 1 }, note: 'Your Manager ran the day to day. You were home.' },
				else: { slow: { pct: 40, seasons: 2 }, note: 'No one else was named. Much of the work stopped.' }
			},
			{ label: 'Bring in a temporary hand', cost: '$700 a month for two seasons', effects: { cash: -4200, slow: { pct: 10, seasons: 2 }, note: 'Help came in, and the work kept moving.' } },
			{ label: 'Try to do both at full pace', cost: 'Wears you down', effects: { queue: { id: 'illness', in: 2 }, note: 'You kept both going, barely.' } }
		]
	},
	{
		id: 'gift',
		title: 'A gift with conditions',
		kind: 'good',
		force: 'Family',
		severity: 0,
		needs: { afterSeason: 5 },
		counterpart: 'Family',
		setup: 'An aunt leaves you her workshop and tools, worth about $30,000, on condition that they stay in the family and are used to teach the trade.',
		neutralizedBy: 'Not an enemy. A gift with conditions is a stewardship.',
		lesson: 'Read the conditions before you accept. Stewardship begins with knowing what you agreed to.',
		real: {
			plan: 'Acceptance and stewardship',
			tasks: ['Write down every condition, and who checks it', 'Decide which organization holds the gift', 'Set an upkeep and teaching schedule']
		},
		choices: [
			{
				label: 'Write the conditions down, then accept into a family organization',
				cost: 'An afternoon with the family and $300 in fees',
				path: 'strong',
				effects: { cash: -300, asset: { name: 'Inherited workshop and tools', kind: 'equipment', worth: 30000, org: 'Family' }, proof: 10, trust: 1, counts: { kept: 1, aligned: 1 }, note: 'Accepted, with the conditions written. A family organization holds it.' }
			},
			{ label: 'Accept it as it is', cost: 'Conditions not written down', effects: { asset: { name: 'Inherited workshop and tools', kind: 'equipment', worth: 30000 }, note: 'Accepted. Nobody wrote down who checks the conditions.' } },
			{ label: 'Accept, then sell it', cost: 'Breaks the condition; standing falls', effects: { cash: 24000, trust: -2, reputation: -2, note: 'Cash in hand. The family remembers.' } },
			{ label: 'Decline graciously', cost: 'Nothing', effects: { note: 'Declined graciously. The workshop went to a cousin who teaches.' } }
		]
	},
	/* ── Campaign: Build a dependable service (Seattle) ──────────────── */
	{
		id: 'c-buy-lease',
		title: 'Buy it, rent it, or hand it on',
		kind: 'inside',
		force: 'A choice of means',
		severity: 0,
		needs: { campaign: true },
		counterpart: 'Plumber friend',
		setup: 'A customer wants a drain line cleared: $400 of work. It needs a power auger you do not have. It is $1,800 to buy, $60 a day to rent, or a plumber friend would do it and pass you $150.',
		neutralizedBy: 'Compare the three before you spend.',
		lesson: 'Buy what you use every week. Rent what you use now and then. Hand on what others do better.',
		real: {
			plan: 'Buy, rent or subcontract',
			tasks: ['List the tools your jobs need, and how often', 'Price buying, renting and handing on for each', 'Decide by how often you use it, not by wanting it']
		},
		choices: [
			{ label: 'Buy the auger', cost: '$1,800', effects: { cash: -1400, asset: { name: 'Power auger', kind: 'equipment', worth: 1500, org: 'Operating' }, inMonthly: 250, sources: 1, note: 'Yours to keep, and $400 earned. It pays only if drain jobs keep coming.' } },
			{ label: 'Rent it for the day', cost: '$60', path: 'strong', effects: { cash: 340, counts: { kept: 1 }, note: '$400 in, $60 out, and the customer served. Now you know what a drain job takes.' } },
			{ label: 'Hand the job to your plumber friend', cost: 'You keep $150', path: 'strong', effects: { cash: 150, trust: 1, allies: 1, counts: { lifted: 1 }, note: 'The customer was served well, and your friend will send work back.' } },
			{ label: 'Turn it down', cost: 'Nothing', effects: { note: 'Turned down. The customer found someone else.' } }
		]
	},
	{
		id: 'c-first-job',
		title: 'Your first written agreement',
		kind: 'inside',
		force: 'Promised and received',
		severity: 0,
		needs: { campaign: true },
		counterpart: 'Landlord',
		setup: 'A landlord asks you to fix up a rental between tenants: $1,200 of work over two weeks, paid at the end. They own four more rentals.',
		neutralizedBy: 'Write down what is promised, then track what arrives.',
		lesson: 'A promise is not a receipt. Count money when it arrives, not when it is promised.',
		real: {
			plan: 'Agreements and receipts',
			tasks: ['Write a one-page agreement: the work, the price, the dates, the payment', 'Ask for a deposit on larger jobs', 'Record each payment when it arrives, apart from what is promised']
		},
		choices: [
			{
				label: 'Write it down, with half up front',
				cost: 'They may push back',
				path: 'strong',
				if: { trust: 0 },
				then: { cash: 1200, inMonthly: 300, proof: 10, trust: 1, counts: { kept: 1 }, flag: 'deposits', note: 'Signed: $600 up front, $600 on completion, and both arrived. The landlord wants you for the next rental.' },
				else: { cash: 600, note: 'They would only pay at the end. Half has arrived.' }
			},
			{ label: 'Shake hands, paid at the end', cost: 'Nothing written', effects: { cash: 600, note: 'The work is done. $600 has arrived; the other $600 is “coming”. Promised is not received.' } },
			{ label: 'Take only what you can finish this week', cost: 'A $400 piece of it', effects: { cash: 400, counts: { kept: 1 }, note: 'Small, finished and paid. The landlord noticed.' } }
		]
	},
	{
		id: 'c-late',
		title: 'Paid “next week”, again',
		kind: 'natural',
		force: 'Late payment',
		severity: 1,
		needs: { campaign: true },
		counterpart: 'Customer',
		setup: 'A customer still owes $650 from two weeks ago. You have supplies to buy for Monday and your own bills on Friday.',
		neutralizedBy: 'A reserve, written terms, and a calm conversation.',
		lesson: 'Promised money is not received money. Keep a reserve so a late payer cannot stop your work.',
		real: {
			plan: 'Collections and reserve',
			tasks: ['Write payment terms on every invoice', 'Set a reserve target of a month of costs', 'Agree a plan with any customer who is late']
		},
		table: {
			position: 'Paid next week, no date given',
			interests: ['cash', 'relationship'],
			theirWalk: 1,
			yourWalk: 0,
			close: { cash: 650 },
			issues: [
				{
					id: 'schedule',
					label: 'Schedule',
					options: [
						{ label: 'All of it by Friday', you: 2, them: -2 },
						{ label: 'Half now, half in two weeks', you: 1, them: 1, serves: 'cash' },
						{ label: 'Three weekly payments', you: 0, them: 2, serves: 'cash' }
					]
				},
				{
					id: 'future',
					label: 'Future work',
					options: [
						{ label: 'No more work until paid', you: 1, them: -1 },
						{ label: 'Keep working, with a deposit on new jobs', you: 1, them: 1, serves: 'relationship', fx: { flag: 'deposits', inMonthly: 150 } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down with the customer', cost: 'Prepare, then make an offer', negotiate: true },
			{
				label: 'Carry it on your reserve and wait',
				cost: 'Works with a month of runway',
				path: 'strong',
				if: { runway: 1 },
				then: { cash: 650, counts: { kept: 1 }, note: 'Your reserve carried you. They paid the next week.' },
				else: { cash: 400, note: 'Too thin to wait. You sold the bill to a friend for less.' }
			},
			{ label: 'Post about them online', cost: 'Pressure', path: 'pressure', effects: { cash: 650, trust: -2, reputation: -1, note: 'They paid. Others saw the post and wondered what you would say about them.' } }
		]
	},
	{
		id: 'c-breakdown',
		title: 'The borrowed saw quits mid-job',
		kind: 'natural',
		force: 'Breakdown',
		severity: 2,
		needs: { campaign: true },
		counterpart: 'Tool owner',
		setup: 'Halfway through a deck repair, the table saw you borrow burns out its motor. A new motor is $380. The customer wants the deck by Saturday.',
		neutralizedBy: 'A small upkeep reserve, a written upkeep agreement, and someone to call.',
		lesson: 'Whoever uses a tool should know who fixes it, before it breaks.',
		real: {
			plan: 'Upkeep and backup',
			tasks: ['Write who repairs shared tools and how the cost is split', 'Set a small monthly upkeep reserve', 'Name a rental shop for backup']
		},
		choices: [
			{ label: 'Replace the motor and tell the owner', cost: '$380', path: 'strong', effects: { cash: -380, trust: 1, counts: { kept: 1 }, note: 'The saw went back better than it came. The owner noticed.' } },
			{ label: 'Rent a saw and finish on time', cost: '$90; his saw stays broken', effects: { cash: -90, trust: -1, counts: { kept: 1 }, note: 'The deck was done Saturday. The owner found his saw broken.' } },
			{
				label: 'Ask the owner to split the repair',
				cost: 'Needs his trust',
				if: { trust: 1 },
				then: { cash: -190, trust: 1, note: 'He split it gladly: “You have been good to my tools.”' },
				else: { cash: -380, note: 'He did not know you well enough to split it. You paid it all.' }
			},
			{ label: 'Tell the customer it will be next week', cost: 'A promise missed', effects: { cash: -380, reputation: -1, inMonthly: -0.1, note: 'Fixed, but late. The customer will think twice.' } }
		]
	},
	{
		id: 'c-partnership',
		title: 'Two services, one stronger',
		kind: 'good',
		force: 'Partner organization',
		severity: 0,
		needs: { campaign: true },
		counterpart: 'Neighbor provider',
		setup: 'The provider across town has more calls than hands, and you have hands to spare on weekends. They propose working together.',
		neutralizedBy: 'Not an enemy. Their rise does not cost yours.',
		lesson: 'A partnership grows both organizations when each does what it does best and the terms are written.',
		real: {
			plan: 'Service partnership',
			tasks: ['Write what each side does, and on which days', 'Agree how jobs, money and complaints pass between you', 'Review it after a month']
		},
		table: {
			position: 'You take their overflow at their rates; they keep the customers',
			interests: ['volume', 'certainty'],
			theirWalk: 2,
			yourWalk: 1,
			close: { sources: 1, becoming: 2, flag: 'partnered', counts: { aligned: 1 } },
			issues: [
				{
					id: 'work',
					label: 'The work',
					options: [
						{ label: 'Their overflow, any day', you: -1, them: 2, serves: 'volume', fx: { inMonthly: 600 } },
						{ label: 'Their overflow on weekends, in your skills', you: 1, them: 1, serves: 'volume', fx: { inMonthly: 450 } }
					]
				},
				{
					id: 'customers',
					label: 'The customers',
					options: [
						{ label: 'They keep them all', you: -1, them: 1 },
						{ label: 'Whoever does the work keeps the customer', you: 1, them: -1, fx: { inMonthly: 150 } },
						{ label: 'A shared list; each refers what the other does best', you: 1, them: 1, serves: 'volume', fx: { inMonthly: 100, counts: { lifted: 1 } } }
					]
				},
				{
					id: 'terms',
					label: 'Terms',
					options: [
						{ label: 'A handshake', you: 0, them: 0 },
						{ label: 'One page, reviewed after a month', you: 1, them: 1, serves: 'certainty', fx: { proof: 5, counts: { kept: 1 } } }
					]
				}
			]
		},
		choices: [
			{ label: 'Sit down and shape the partnership', cost: 'Prepare, then make an offer', negotiate: true },
			{ label: 'Stay small and dependable', cost: 'No partnership', path: 'strong', effects: { counts: { kept: 1 }, note: 'You kept your size and every promise. That is a success too.' } },
			{ label: 'Hire a helper and take all their overflow', cost: '$600 a month for a helper', effects: { outMonthly: 600, inMonthly: 900, sources: 1, note: 'Bigger and busier, and stretched thin.' } }
		]
	}
];

/** @param {string} id */
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id) ?? null;
