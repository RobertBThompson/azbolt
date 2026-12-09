/**
 * LIP seed data — carried over unchanged from the redesign mockup
 * (docs/lip/LIP-redesign-mockup.html, 2026-12-09). One source of truth,
 * used on every screen. Sample data until Phase 3 (Supabase + scoring).
 *
 * Scale: fiscal and social run -100..+100 in the mockup's units
 * (negative = Left, positive = Right; on the compass, negative social is
 * drawn at the top). Bins are a display convention over that continuum.
 */

/**
 * @typedef {'Company' | 'Candidate' | 'Bill' | 'Idea'} EntityType
 * @typedef {{ name: string, lean: number, note: string }} Issue
 * @typedef {{ src: string, title: string, text: string, pts: string }} EvidenceItem
 * @typedef {object} Entity
 * @property {string} id
 * @property {string} name
 * @property {EntityType} type
 * @property {string} sub
 * @property {string} color
 * @property {number} fiscal
 * @property {number} social
 * @property {number} confidence
 * @property {number} evidence        Total checked sources.
 * @property {string} updated
 * @property {string} summary
 * @property {Issue[]} issues
 * @property {EvidenceItem[]} evidenceItems
 * @property {{ left: number, right: number } | null} pressure
 *           Boycott pressure, two independent directions — never netted.
 * @property {number} [coverage]      0-100. Below 40 renders Provisional.
 * @property {[number, number]} [fiscalRange]  Present only when contested.
 * @property {[number, number]} [socialRange]  Present only when contested.
 *
 * @typedef {{ n: string, t: string, b: string }} Module
 * @typedef {{ q: string, opts: Array<[string, number, number]> }} Question
 *           Each option: [label, fiscal points, social points].
 * @typedef {{ entity: string, claim: string, detail: string, votes: string }} QcItem
 * @typedef {object} Thread
 * @property {string} entity
 * @property {string} title
 * @property {string} meta
 * @property {string} pinned
 * @property {Array<[string, string, string]>} comments  [name, role, text]
 * @typedef {object} Campaign
 * @property {string} entity
 * @property {string} title
 * @property {string} ask
 * @property {number} evidence
 * @property {number} evidenceBar
 * @property {number} joined
 * @property {number} joinBar
 * @property {boolean} open  Mockup flag, kept for reference only. The gate is
 *           always COMPUTED from the bars (see logic/gate.js); this flag is
 *           never read, so it cannot be used to bypass the gate.
 */

/** @type {Entity[]} */
export const ENTITIES = [
  { id:"northbay", name:"Northbay Foods", type:"Company", sub:"Groceries & food retail · 214 stores", color:"#178A77",
    fiscal:22, social:-8, confidence:87, evidence:38, updated:"Dec 6, 2026",
    summary:"A regional grocery chain whose record pulls both ways: it funds local food banks and keeps prices low in rural counties, while lobbying against labeling rules and minimum-wage measures.",
    issues:[
      {name:"Labor & wages", lean:-18, note:"Opposed two state minimum-wage bills (lobbying disclosures, 2024–25) but pays above the regional grocery average and publishes its pay bands."},
      {name:"Regulation & labeling", lean:34, note:"Funded the campaign against GMO and added-sugar labeling rules; trade-association filings are the main source."},
      {name:"Community & giving", lean:-26, note:"Runs a food-rescue program in 9 counties and donated 4.1M meals in 2025, verified in its audited community report."},
      {name:"Environment", lean:12, note:"Cut refrigerated-truck emissions 18% since 2022; still no public target date for full fleet conversion."}
    ],
    evidenceItems:[
      {src:"State lobbying disclosure · 2025", title:"Northbay's spend against the wage bills", text:"Quarterly filings show $182k spent lobbying against SB-214 and HB-88, both minimum-wage measures.", pts:"Fiscal +6 · Social 0"},
      {src:"Audited community report · 2025", title:"Food-rescue program, verified totals", text:"Independent audit confirms 4.1M meals redirected through 9 county food banks.", pts:"Fiscal −4 · Social −5"},
      {src:"Trade association filing · 2024", title:"Labeling-rule opposition campaign", text:"Northbay is listed as a top-three funder of the coalition opposing added-sugar labeling.", pts:"Fiscal +7 · Social +2"},
      {src:"Company sustainability update · 2026", title:"Fleet emissions down 18%", text:"Company-reported, spot-checked against state inspection records by two QC reviewers.", pts:"Fiscal +1 · Social −3"}
    ],
    pressure:{left:61, right:68} },
  { id:"whole-story", name:"The Whole Story", type:"Company", sub:"News & media · national outlet", color:"#2F5D8A",
    fiscal:-14, social:-31, confidence:82, evidence:44, updated:"Dec 5, 2026",
    summary:"A national news outlet. Its reporting budget and corrections record are strong; its opinion pages lean clearly left on social questions, which is what moves its social score.",
    issues:[
      {name:"Editorial line (opinion)", lean:-44, note:"A coded sample of 120 editorials over 12 months: 71% took the socially progressive position on the question at hand."},
      {name:"Newsroom standards", lean:-8, note:"Public corrections log, named sources in 86% of sampled stories, and a published standards editor."},
      {name:"Ownership & funding", lean:6, note:"Subscriber-funded with no single owner above 9%; advertising is 22% of revenue."}
    ],
    evidenceItems:[
      {src:"LIP coded sample · 2026", title:"120 editorials, coded by reviewers from both leans", text:"Coding sheet is public; inter-reviewer agreement was 89% before reconciliation.", pts:"Social −11"},
      {src:"Outlet corrections log · 2026", title:"41 corrections published this year", text:"Average time-to-correction 1.8 days, each linked from the original story.", pts:"Fiscal −1 · Social −2"},
      {src:"Annual report · 2025", title:"Revenue mix and ownership caps", text:"Filing confirms no shareholder above 9% and subscriptions at 71% of revenue.", pts:"Fiscal +2"}
    ],
    pressure:{left:22, right:57} },
  { id:"geico-style", name:"Harborline Insurance", type:"Company", sub:"Insurance · national carrier", color:"#7A5410",
    fiscal:38, social:4, confidence:79, evidence:29, updated:"Nov 28, 2026",
    summary:"A large insurer with a consistently market-first record: campaigns for tort limits and against rate regulation, and a socially neutral public posture.",
    issues:[
      {name:"Regulation", lean:47, note:"Top funder of the 2025 ballot measure capping insurance-rate review; supports interstate rate competition."},
      {name:"Consumer record", lean:18, note:"Complaint ratio slightly above the national median (NAIC data), improving for three straight years."},
      {name:"Social posture", lean:2, note:"No public positions found on contested social questions in the review window — scored as neutral, not unknown."}
    ],
    evidenceItems:[
      {src:"Ballot committee filing · 2025", title:"Largest funder of Measure 4 (rate-review cap)", text:"Campaign finance records show $2.3M contributed, 41% of the measure's total funding.", pts:"Fiscal +9"},
      {src:"NAIC complaint index · 2026", title:"Complaint ratio 1.12 vs. median 1.00", text:"Public regulator data, three-year trend improving from 1.31.", pts:"Fiscal +3"}
    ],
    pressure:{left:44, right:12} },
  { id:"jane-mercer", name:"Jane Mercer", type:"Candidate", sub:"Candidate · U.S. Senate", color:"#2F5D8A",
    fiscal:-32, social:-28, confidence:84, evidence:36, updated:"Dec 4, 2026",
    summary:"Candidate for U.S. Senate. A former city councilor whose voting record and platform both lean left: public-option healthcare, higher top-rate taxes, and expansive civil-liberties positions.",
    issues:[
      {name:"Taxes & spending", lean:-38, note:"Council votes raised the top local rate twice; platform proposes a federal surtax above $400k to fund childcare."},
      {name:"Healthcare", lean:-35, note:"Co-sponsored the state public-option bill; platform repeats the commitment at federal level."},
      {name:"Civil liberties", lean:-30, note:"Voted against expanded surveillance funding three times; supports federal voting-access legislation."},
      {name:"Trade & industry", lean:-12, note:"Backs targeted tariffs on steel while opposing broad tariff schedules — the most centrist plank in her record."}
    ],
    evidenceItems:[
      {src:"City council voting record · 2022–2026", title:"214 recorded votes, coded in full", text:"The complete coding sheet is published; taxes and healthcare votes drive most of the fiscal score.", pts:"Fiscal −9 · Social −4"},
      {src:"Campaign platform · 2026", title:"Published platform, 14 planks", text:"Each plank was matched to at least one prior vote or statement before it counted toward the score.", pts:"Fiscal −6 · Social −6"},
      {src:"Senate debate transcript · Oct 2026", title:"Steel tariffs: targeted yes, broad no", text:"Direct answer under questioning, consistent with her 2024 council statement.", pts:"Fiscal +2"}
    ],
    pressure:null },
  { id:"tom-hale", name:"Tom Hale", type:"Candidate", sub:"Candidate · U.S. House", color:"#B94A3A",
    fiscal:41, social:33, confidence:81, evidence:31, updated:"Dec 2, 2026",
    summary:"Candidate for U.S. House running on tax cuts, deregulation, and traditional social policy. His record in the state house matches his platform closely.",
    issues:[
      {name:"Taxes & spending", lean:48, note:"Authored the state flat-tax bill; votes against every spending increase in the sample window."},
      {name:"Family & education", lean:36, note:"Supports school-choice funding and parental curriculum review; opposed the state library-funding formula."},
      {name:"Regulation", lean:29, note:"Voted to pre-empt local zoning and short-term-rental rules in favor of state-level standards."}
    ],
    evidenceItems:[
      {src:"State house voting record · 2021–2026", title:"Flat-tax bill authorship and votes", text:"Legislative record confirms authorship and 96% party-line voting on fiscal bills.", pts:"Fiscal +10"},
      {src:"Campaign platform · 2026", title:"Education plank, stated plainly", text:"Platform text supports school-choice funding; matched to two prior floor speeches.", pts:"Social +7"}
    ],
    pressure:null },
  { id:"rent-bill", name:"SB-214 · Rent Stability Act", type:"Bill", sub:"Bill · State Senate", color:"#D95D26",
    fiscal:-46, social:-18, confidence:76, evidence:22, updated:"Nov 30, 2026",
    summary:"A bill capping annual rent increases at inflation + 2% for buildings over 15 years old, with a new-construction exemption. Scores are for the bill's text, not its supporters.",
    issues:[
      {name:"Housing market", lean:-52, note:"Direct price control on a large share of rentals; CBO-style state analysis projects slower new supply after year 6."},
      {name:"Tenant protection", lean:-24, note:"Adds just-cause eviction rules and a right-to-counsel pilot in eviction court."}
    ],
    evidenceItems:[
      {src:"Bill text · as introduced", title:"Cap formula and exemptions", text:"Section 3 sets the cap; Section 7 exempts buildings under 15 years old and owner-occupied duplexes.", pts:"Fiscal −12"},
      {src:"State fiscal analysis · 2026", title:"Projected supply effect after year 6", text:"Nonpartisan analysis projects a 3–5% reduction in new multifamily starts by year 8.", pts:"Fiscal −4"}
    ],
    pressure:null },
  { id:"school-choice", name:"School choice funding", type:"Idea", sub:"Idea · Education policy", color:"#C98A1B",
    fiscal:28, social:19, confidence:71, evidence:27, updated:"Nov 25, 2026",
    summary:"The idea that public education money should follow the student to any accredited school. LIP scores the idea itself from the research literature and the programs already running.",
    issues:[
      {name:"Market mechanism", lean:34, note:"Introduces competition for enrollment funding; effects on total public spending vary by program design."},
      {name:"Access & equity", lean:8, note:"Studies split: urban programs show gains for low-income participants, rural programs show transport barriers."}
    ],
    evidenceItems:[
      {src:"Peer-reviewed meta-analysis · 2024", title:"41 program evaluations, pooled effects", text:"Small positive test-score effects for participants; no consistent effect on non-participants.", pts:"Fiscal +4 · Social +2"},
      {src:"State program audit · 2025", title:"Rural transport gap documented", text:"Audit found 31% of eligible rural families had no participating school within 15 miles.", pts:"Social −3"}
    ],
    pressure:null }
];

/** @type {Module[]} */
export const MODULES = [
  {n:"01", t:"Evidence first", b:"Nothing is scored from vibes. Every placement starts from public material — voting records, regulatory filings, audited reports, published platforms, and transcripts. If a claim can't be tied to a source a stranger could check, it doesn't count."},
  {n:"02", t:"Two axes, not one team", b:"Fiscal and social are scored separately because real records split that way: a company can be market-first and socially quiet, a candidate can be a tax-cutter and a civil libertarian. One left–right line would hide exactly what LIP exists to show."},
  {n:"03", t:"Coded by opponents", b:"Each item is coded by at least two reviewers, and the pair is deliberately built from people who lean against each other on that axis. Where they disagree, a third reviewer reconciles — and the disagreement stays on the record in Debate."},
  {n:"04", t:"Confidence is shown, not hidden", b:"Every score carries a confidence number based on how much evidence exists and how well reviewers agreed. A score of 71% confidence on an idea is honest; pretending it's 100% would not be."},
  {n:"05", t:"Scores move when records do", b:"Placements are re-checked on a schedule and whenever major new evidence lands. When a score moves 10 points or more, everyone who saved that entity is notified and the old score stays visible in the history."},
  {n:"06", t:"The Act gate", b:"Boycotts are the sharp tool, so they're gated twice: at least 30 checked evidence sources, and at least 500 people joined. Both numbers are public on the campaign card, and there is no staff override."}
];

/** @type {Question[]} */
export const QUESTIONS = [
  {q:"The government should guarantee healthcare coverage for everyone, even if it means higher taxes.", opts:[["Strongly agree",-2,-1],["Somewhat agree",-1,0],["Somewhat disagree",1,0],["Strongly disagree",2,1]]},
  {q:"Businesses generally work better with less regulation, even if some people end up worse off.", opts:[["Strongly agree",2,0],["Somewhat agree",1,0],["Somewhat disagree",-1,0],["Strongly disagree",-2,0]]},
  {q:"Marriage and family law should reflect traditional definitions, even when individuals want something different.", opts:[["Strongly agree",0,2],["Somewhat agree",0,1],["Somewhat disagree",0,-1],["Strongly disagree",0,-2]]},
  {q:"Higher earners should pay a much larger share of their income in tax than they do now.", opts:[["Strongly agree",-2,0],["Somewhat agree",-1,0],["Somewhat disagree",1,0],["Strongly disagree",2,0]]},
  {q:"People should be free to live as they choose, even when their choices break with community traditions.", opts:[["Strongly agree",0,-2],["Somewhat agree",0,-1],["Somewhat disagree",0,1],["Strongly disagree",0,2]]},
  {q:"When jobs and environmental rules conflict, protecting jobs should usually come first.", opts:[["Strongly agree",2,1],["Somewhat agree",1,0],["Somewhat disagree",-1,0],["Strongly disagree",-2,-1]]}
];

/** @type {QcItem[]} */
export const QC_ITEMS = [
  {entity:"northbay", claim:"Northbay's labeling opposition is scored Fiscal +7", detail:"Source: trade-association filing, 2024. Two reviewers coded it +6 and +8; this check confirms the reconciliation.", votes:"3 of 5 checks done"},
  {entity:"jane-mercer", claim:"Jane Mercer's healthcare plank is scored Fiscal −35 on her issue breakdown", detail:"Source: co-sponsored public-option bill + 2026 platform. Needs one reviewer who leans right on fiscal to complete the pair.", votes:"2 of 5 checks done"},
  {entity:"whole-story", claim:"The Whole Story's editorial sample is 120 pieces, not 100", detail:"Source: published coding sheet. A counter in Debate says the sample double-counts syndicated editorials — check the sheet.", votes:"4 of 5 checks done"}
];

/** @type {Thread[]} */
export const THREADS = [
  {entity:"whole-story", title:"Is the editorial sample double-counting syndicated pieces?", meta:"The Whole Story · Social score · 14 replies", pinned:"Strongest counter: 6 of the 120 pieces are syndicated duplicates. Removing them moves the social score from −31 to −29 — inside the stated confidence range, so the placement stands and the sheet now notes the duplicates.",
   comments:[["Marta K.","Reviewer · leans right","If we count duplicates, we're weighting the wire service, not the outlet. The coding sheet should list them separately."],["Devon A.","Reviewer · leans left","Agreed on listing them — but run the numbers: it's a 2-point move. That's why we publish confidence instead of pretending to be exact."],["Priya S.","QC lead","Sheet updated today: duplicates flagged, score unchanged, note added. This is the system working."]]},
  {entity:"northbay", title:"Should community giving move a fiscal score at all?", meta:"Northbay Foods · Fiscal score · 9 replies", pinned:"Strongest counter: giving is a social good, not a fiscal position. Response: it counts only where it changes the company's public-money footprint — food-rescue replaces public spending, so it stays, weighted small.",
   comments:[["Jordan L.","Member","Donations are marketing. Score the lobbying, ignore the soup kitchen."],["Ana R.","Reviewer · leans right","The lobbying is scored — it's the biggest single item. The rescue program is 4 points of 38 sources. Proportion matters."]]}
];

/** @type {Campaign[]} */
export const CAMPAIGNS = [
  {entity:"northbay", title:"Northbay Foods — labeling transparency", ask:"Boycott until Northbay withdraws funding from the anti-labeling coalition and publishes its lobbying spend quarterly.", evidence:38, evidenceBar:30, joined:612, joinBar:500, open:true},
  {entity:"geico-style", title:"Harborline Insurance — rate-review cap", ask:"Boycott new policies until Harborline stops funding efforts to cap insurance-rate review.", evidence:29, evidenceBar:30, joined:341, joinBar:500, open:false}
];

/** The four QC verdicts a reviewer can record. */
export const VERDICTS = /** @type {const} */ (['Holds up', 'Too far', 'Not far enough', 'Needs a better source']);

/**
 * Hand-set label offsets (px from the dot) so the centre-clustered labels
 * fan out instead of piling up — the live site's overlap bug.
 * @type {Record<string, [number, number]>}
 */
export const LABEL_OFFSETS = {
	northbay: [10, -36],
	'whole-story': [76, -42],
	'geico-style': [22, 32],
	'jane-mercer': [-54, -38],
	'tom-hale': [28, 40],
	'rent-bill': [-48, 28],
	'school-choice': [-66, 38]
};

/** Default label offset for an entity with no hand-set position. */
export const DEFAULT_LABEL_OFFSET = /** @type {[number, number]} */ ([0, -32]);

/** Compass legend: type colours. */
export const LEGEND = [
	{ label: 'Companies', color: '#178A77' },
	{ label: 'Candidates', color: '#2F5D8A' },
	{ label: 'Bills', color: '#D95D26' },
	{ label: 'Ideas', color: '#C98A1B' }
];

/** @param {string} id */
export function entityById(id) {
	return ENTITIES.find((e) => e.id === id) ?? null;
}
