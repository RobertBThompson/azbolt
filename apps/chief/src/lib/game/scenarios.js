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
 *   (a Manager named) · unstall · mergeStalled · closeStalled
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
	}
];

/** @param {string} id */
export const scenarioById = (id) => SCENARIOS.find((s) => s.id === id) ?? null;
