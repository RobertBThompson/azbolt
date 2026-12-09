# LIP — App Concept (Updated) — 2026-12-09

## What changed in this update

- **The product is now stated first, the machinery second.** The old concept led with evidence cards, confidence, coverage, quorum, challenges, attribution, and methodology. Those are supporting infrastructure, not the product. They are kept, but moved underneath the central experience.
- **The map is the primary interface.** The old wireframes demoted the political map to a small matrix inside profile cards and one screen among 28. It is now the visual centre of the whole app — in the same way TikTok's feed, Instagram's visual feed, and Google Maps' map are the centre of theirs.
- **Home is rebuilt around the large map**, with a state selector and latest activity below it (see "Home screen" below).
- **Expressed leaning, support footprint, and boycott pressure are now three separate things that must never be averaged into one dot** — including the GEICO example, which the old designs did not properly express.
- **The core loop is now spelled out as A–H**, with A–D (discover, map, quiz, report card) given the weight the old wireframes lacked; E–H (evidence, QC, attribution, act) are largely as the old wireframes already covered.
- **"Voice" is now a structuring idea**, not a slogan: people, media, candidates, institutions, money, and the community each speak in a different way, and the quadrant is where those voices become visible.
- What is unchanged: the 5×5 measurement system underneath, the −5 to +5 axes, the ontology, the object model (Object → Instance → Evidence → Measurement → QC → Attribution → Action), the apply-up attribution model, and the Measure–Verify–Act separation.

## Purpose, in plain language

**LIP is a social political map.**

Open the map. See where everything leans. Follow the evidence. See where the money goes. Let the community speak. Decide what to support or boycott.

That should be evident on the first screen. A first-time visitor should be able to say, within seconds: "This is the political app where I can see where everything leans — and what money I may want to boycott."

LIP places you, people, media, companies, money, opinions, bills, and other political activity on a fiscal/social spectrum — and shows the evidence behind every placement. The community speaks by reviewing the analysis, debating it, and deciding where to direct or withdraw its money.

### The three questions

Everything in LIP serves three questions:

1. **Where do I lean?**
2. **Where does everything else lean?**
3. **What should I support or boycott because of those leanings and financial relationships?**

Everything else supports those three ideas.

## The map: 25 cells underneath, four quadrants around a prominent centre

LIP uses two independent dimensions. Fiscal position runs left-to-right; social position runs top-to-bottom. Each axis contains five positions: Left, Center Left, Center, Center Right, Right. Together they form a 5×5 political position matrix — 25 possible cells — while the four larger quadrants remain an intuitive visual metaphor, organised around a prominent centre region.

Scores run from −5 to +5 on each axis. The 25-cell precision lives underneath the interface. It must not make the homepage feel like a spreadsheet. Visually, the map reads as four large political quadrants around a prominent centre; the precision is there when you drill in.

The map is not a chart attached to a measurement. It is the interface. Profiles, evidence, QC, debates, and boycotts are reached from it or return to it.

## What LIP measures

The ontology is broader than people. LIP can measure:

- **People:** candidates, politicians, commentators
- **Content:** shows, articles, videos
- **Organisations:** media organisations, companies, PACs / groups
- **Economic relationships:** advertisers, owners, investors, funding relationships

Everything ultimately resolves to evidence and individual measurements.

Example evidence chain: **CNN → The Whole Story → Episode → Issue / Statement / Treatment → AI observations → Evidence → Scored points → Community QC.**

LIP should explain *why* something receives a position rather than merely assign a label.

## Voice: how each thing speaks

The name LIP should influence the structure directly. Each kind of thing speaks in its own way, and the quadrant is where all those voices become visible:

- **People** speak through votes, arguments, challenges, and debates.
- **Media** speaks through programs, posts, transcripts, and editorial choices.
- **Candidates** speak through websites, speeches, records, and campaigns.
- **Institutions** speak through opinions, decisions, bills, and policies.
- **Money** speaks through advertising, ownership, investment, and funding.
- **The community** speaks by rating the evidence and deciding whether to act.

The old design treated LIP like an auditing platform with social features. The concept is closer to a living political world map with a serious evidence engine beneath it.

## The core loop (A–H)

The old wireframes largely covered steps E–H. They barely established A–D, which are the parts that make the app comprehensible and enjoyable. The loop, in order:

**A. Open the map.** The home screen shows the large fiscal/social map first. This is the entry point, not a destination buried in navigation.

**B. Choose what is speaking.** Use the state selector (see Home screen) to change what dataset or lens is plotted — your own position, the last 24 hours, the last 7 days, trending items, media, companies, candidates, bills, or boycott pressure. "State" here means what is currently being plotted, not the verification status of a measurement.

**C. Find your position.** Take the short quiz (6 questions in the mockup; Issue 1 of 6 is Taxation on the live site) and be placed on the map. Until you have taken it, you are **not** on the map — the app must not assume a lean for you. The live site got this wrong: it said "You're not on the map yet" while plotting a "You" dot and calling the visitor Center Right. The mockup fixes this: you appear only after taking the quiz.

**D. Open a report card.** Tap anything plotted on the map — a candidate, a company, a show, a bill — and open its profile. A profile is a report card, not a mystery score: position built upward from topic measurements, evidence, AI confidence, and community QC, with a mini map, an issue breakdown, and links to evidence, challenge, and methodology.

**E. Follow the evidence.** From a report card, open the evidence behind a measurement: the source, the statement or treatment, the AI observations, and the scored points. Every Evidence link must work. On the live site every Evidence link 404s ("Evidence · 38" on Northbay Foods, "Evidence · 44" on The Whole Story); in the mockup evidence opens in an in-place sheet. That is a requirement, not a polish item — the Method page's promise is "everything below is checkable."

**F. Verify with the community.** In the QC queue, agree, propose an adjustment, or flag evidence or methodology — at the measurement level, not only as a thumbs-up/down on a final conclusion. Quorum is checked per ideological bin (L, CL, C, CR, R); a measurement moves from PROPOSED toward LOCKED only when the defined quorum is met.

**G. Trace where the money goes.** Follow attribution from an instance up through a program, a network, an advertiser, an owner, and an investor — with weights, not flat copying. See the support footprint (below) as well as the expressed position.

**H. Decide what to support or boycott.** Act only when the defined conditions are met (see "Act" below). Inspecting a measurement or agreeing with a QC score must never automatically imply endorsement of a boycott. Measure, Verify, and Act stay visibly separate.

## Home screen

The home screen should immediately say, visually: "Here is the political landscape. Choose what you want to see speaking."

- **The primary viewport contains the large fiscal/social political map.** Square and readable on desktop as well as phone — not the short, very wide squashed strip the live site renders at desktop width, with overlapping labels. In the mockup, compass labels sit on white pills, fanned out so they never overlap, with readable contrast on the dark map.
- **Above or directly attached to the map, a state selector**, such as:
  - My LIP
  - Last 24 Hours
  - Last 7 Days
  - Trending
  - Media
  - Companies
  - Candidates
  - Bills
  - Boycott Pressure
- The map may initially open to My LIP, showing the user's own position (after onboarding / after the quiz). After that, the user changes the state to see what the news has been saying during the last 24 hours, where the most-discussed political issues fall, which companies are currently financing political media, where active congressional bills fall, which candidates occupy which areas, where boycott pressure is rising, and what the LIP community is rating and discussing.
- **Under the map, the latest activity**, for example:
  - An emerging boycott
  - A trending political measurement
  - A new AI analysis awaiting community review
  - A live or upcoming debate
  - A major movement on the map
  - A company whose advertising footprint changed

Navigation stays as the live site and mockup have it: a bottom tab bar — Home, Explore (Map), Debate, QC, Me — with Method in the header, and a link back to Thompson Naef / tn12.org, which the live site lacks.

## Profiles as report cards

A candidate, organisation, or content profile is reached by selecting something on the map. It is a report card:

- Name, type, and role — stated consistently everywhere. (Live-site fix: Jane Mercer is "Labor organizer" on Home but "Candidate · US Senate" on her own page. In the mockup she is "Candidate · U.S. Senate" everywhere.)
- Expressed position: fiscal and social scores on the −5 to +5 axes, e.g. Fiscal −1.4 Center Left, Social +0.6 Center Right, with a mini map.
- Issue breakdown: Taxes, Spending, Healthcare, Immigration, Abortion, Guns, Environment, and others, each with its own score — expandable, with each issue opening its own evidence chain. (Live-site fix: on the live site the issue rows in the breakdown dialog do nothing when clicked, despite saying "Every issue opens its own evidence chain." In the mockup they expand.)
- AI confidence and QC agreement, e.g. AI confidence 82%, QC agreement 76%.
- Evidence, Challenge, and Methodology links — all working.
- For organisations: relationships and the attribution chain (owns, funds, advertises, employs, produces, invests), with attribution weights and stale edges marked as such.
- For content: the parent attribution explicitly separated from the content's own score, so a show is not flatly given its network's score and a network is not flatly given an episode's score.

## Three things that must never be averaged into one dot

LIP must not reduce everything to one average ideological dot. There are at least three different results, plotted and shown separately:

### 1. Expressed political leaning

"What position does this person, opinion, show, bill, or organisation express?"

A Supreme Court opinion might land Social Center Right and Fiscal Center. A television episode might land Social Left and Fiscal Center Left. This is the single dot on the map for that expressed position.

### 2. Political support footprint — where the money went

"Where did this company's money go?"

That footprint **must not cancel itself out**. If GEICO advertises heavily on both far-left and far-right political programs:

- It has strong financial support on the left.
- It has strong financial support on the right.
- It does not become politically neutral.
- It can accumulate boycott exposure from both directions.

The interface should therefore show an advertiser's support footprint as multiple plotted areas or directional weights — not force it into one averaged centre dot.

| Measurement | Result |
|---|---|
| Expressed corporate position | Possibly unknown or Center |
| Left-media financial exposure | Very high |
| Right-media financial exposure | Very high |
| Left-directed boycott pressure | Based on right-side support |
| Right-directed boycott pressure | Based on left-side support |
| Overall political involvement | Very high |

That is a much more interesting system than ordinary "company bias ratings."

By contrast: a company advertising only on nonpolitical programming could show low political involvement, little or no ideological exposure, and no meaningful boycott pressure. A company advertising slightly right could accumulate a smaller left-originating boycott value for a shorter period.

### 3. Boycott pressure

A separate, computed pressure value (see "Act" below), shown as its own layer and its own map state — not folded into the leaning dot, and not folded into the footprint.

## Measure, Verify, Act — kept separate

The three activities remain visibly and functionally separate:

- **Measure** — AI proposes measurements; positions are built upward from evidence and scored points. The map, profiles, issue spectra, and measurement detail are the Measure surfaces.
- **Verify** — the community inspects evidence and challenges individual points. The QC queue, challenge submission, contested measurements, and methodology hub are the Verify surfaces. A measurement's state (PROPOSED, UNDER REVIEW, CONTESTED, LOCKED, REOPENED, WITHDRAWN) is always shown with its shape, colour, and text label — colour alone never carries meaning.
- **Act** — the community decides where to direct or withdraw money, only when the evidence clears the bar. Boycott detail, boycott status / remediation, and right of reply are the Act surfaces.

Inspecting or agreeing with an underlying measurement must not automatically imply endorsement of a boycott. The mode visual treatments from the old Path Forward are kept: MEASURE on warm paper (#FAF9F5), VERIFY on cool slate (#F0F4F8), ACT on stark white (#FFFFFF) with Tangerine #E85D04 reserved only for consequential ACT buttons.

## Evidence, QC, and attribution (the machinery, in its proper place)

These systems are the reason LIP's placements can be trusted. They are not the first thing a new user should meet.

- **Evidence chain:** Object → Instance → Evidence → Measurement. Every score can be traced down to specific AI observations, primary transcripts, and archived snapshots, with source type, publisher, date, and state shown on each evidence chip. Evidence Detail is an archival-looking screen with monospace metadata (e.g. CAPTURED Aug 12 · 14:32 UTC) and a "VIEW ARCHIVED SNAPSHOT" action.
- **QC at the measurement level:** a QC item shows the AI claim (e.g. Immigration, proposed score −2.4), the evidence, and an AI reasoning summary broken into contributing points (e.g. Position A −0.8 pts, Position B −0.9 pts, Position C −0.7 pts). The community can AGREE, ADJUST, or FLAG. The community result (e.g. −2.2) and confidence (e.g. 81%) are shown after resolution, and the effect on the user's personal accuracy weight is shown plainly (e.g. 1.04 → 1.06).
- **Quorum:** one QC task per ideological bin (L, CL, C, CR, R). A bin that spikes anomalously is flagged as a volume anomaly; brigading must be monitored, not assumed away.
- **Attribution (apply-up, not copy-up):** measurements propagate through relationships with an attribution weight. An instance scored −3.2 with 92% confidence may pass fully to the program, partially to the network according to editorial/control weight, partially to an advertiser according to sponsorship exposure, and only fractionally to an investor according to ownership amount. This preserves relationships without asserting that every connected party holds the same political position. Fresh edges (verified < 90 days) are solid; stale edges are dashed and labelled "AS OF [DATE]".
- **Uncertainty, shown honestly:** contested measurements show a range (e.g. −2.8 to −1.7) with a hashed error bar instead of a single dot; low-coverage objects (< 40%) are marked PROVISIONAL with striped coverage blocks. Do not force a misleading average during a genuine disagreement.

## Act: boycotts as an output of measured conditions

A boycott is an output of measured and verified conditions, not a petition. Its strength and duration are calculated from qualifying instances, severity, community confidence, recency, advertising exposure, investor weighting, and other defined factors.

Example (from the old concept, kept): Company XYZ — Boycott Strength 72 / 100 (HIGH); 14 qualifying instances; severity 68; community confidence 84%; advertising exposure $3.4M; investor weighting 61; recency 92; calculated duration 7 days; 12,481 participating.

Joining is gated by four trigger conditions, all of which must be MET before the JOIN button becomes active:

1. Severity
2. Verified instances
3. Attribution confidence
4. Cooling-off (e.g. 3 days)

There is no bypass. On the live site, the Act page has a "Toggle the cool-off condition" demo control that flips an unmet condition to met and makes the disabled "Join the boycott" button live. The mockup removes it, and the production app must not have one — not as a demo control, not hidden behind a flag a visitor can reach.

Boycott Status / Remediation splits the screen equally between escalation (strength trend) and remediation actions (policy correction, ad pause), with equal visual weight, so the screen does not read as outrage-bait. A subject's Right of Reply is a standard intake that shows the exact systemic impact of a rebuttal (the WOULD REOPEN preview) in a solid Slate Teal (#547C7C) box.

## Debate, polls, and rankings

These are social activity and gamification around the core — not a separate product:

- **Live debate / knockout:** live proposition, players and ratings, rounds, referee scores (evidence, relevance, accuracy), and community decision. Referee Console includes sliders for relevance and accuracy and a "REPORT KILL SWITCH" (ghost button, red text — the only use of red in the UI, reserved strictly for safety/moderation). On the live site Debate is a placeholder ("Live debate, knockout rounds and the referee console are not built yet"); the mockup has postable threads.
- **Rankings:** five separate metrics — Debater, Referee, QC Accuracy, Evidence, Expertise. Explicitly no total/composite score. Multiple reputation systems are better than a single follower count.
- **Polls:** LIP must explicitly distinguish **community sentiment**, **representative polling**, and **election forecasting**. While samples are small, self-selected, or demographically biased, the interface must not visually imply that LIP participation predicts an actual election. The "NOT AN ELECTION POLL" disclaimer is baked into the same surface card as the result bars, cannot be dismissed, and states the sample (e.g. Participants: 4,821) and known sample differences (age, geography, party, engagement), with a link to methodology.

## Methodology and trust infrastructure

- **Issue spectra:** every fiscal and social topic gets its own published spectrum, with the definitions of Left, Center Left, Center, Center Right, and Right as part of the measurement instrument itself — a typography-led screen, no truncated text, methodology linked in a dedicated footer.
- **Methodology Hub:** a directory list of the platform's ruleset, with strict version control (e.g. Scoring engine v1.4, Evidence chain v1.0). On the live site the six module rows on the Method page do nothing when clicked; in the mockup they expand. In production they must open.
- **Changelog:** a grouped feed with state badges as a timeline spine.
- **Right of reply, error, loading, and offline states:** necessary production support, designed as part of the app, not added afterwards.

## Underlying object model

If these objects are clean, candidates, media programs, episodes, advertisers, investors, debates, and boycotts can all share the same underlying architecture:

**Object → Instance → Evidence → Measurement → QC → Attribution → Action**

- **Object:** type; position (fiscal, social); topic measurements (issue, score, evidence, AI confidence, community confidence); relationships (owns, funds, advertises, employs, produces, invests); instances; attribution.
- **Instance:** a specific occurrence — an episode, a statement, a vote, a bill, an ad placement — that can be measured.
- **Evidence:** the source material behind a measurement, immutable once captured, with content hash, source type, publisher, and date.
- **Measurement:** a scored point on an axis (−5 to +5), with confidence, coverage, and a state badge.
- **QC:** the community verification task and its actions (AGREE / ADJUST / FLAG), per ideological bin, with quorum.
- **Attribution:** the weighted edge from an instance to a parent object, with weight, direction, freshness, and derivation.
- **Action:** the consequence — a boycott, a remediation, a right of reply — gated by its trigger conditions.

## What the old wireframes got right — and where they belong now

| Existing area | Proper role in LIP |
|---|---|
| Home, Map, Search | Main discovery experience — rebuilt around the large quadrant |
| Candidate, organisation, and content profiles | Report cards reached by selecting something on the map |
| Measurement and evidence screens | "Show your work" drill-down |
| QC queue and challenges | Community verification system |
| Relationship graph | Explains how influence and money move |
| Boycott screens | Consequence of the measurement system — no longer isolated |
| Polls, rankings, and debates | Social activity and gamification |
| Methodology and changelog | Trust infrastructure |
| Right of reply | Fairness and subject response |
| Error, loading, and offline states | Necessary production support |

Roughly: the old wireframes were about 20% main product, 60% measurement and trust infrastructure, and 20% operational and edge-state design. None of that foundation is discarded. It is reconnected underneath a top layer that is now unmistakable: open the map, see where everything leans, follow the evidence, see where the money goes, let the community speak, decide what to support or boycott.
