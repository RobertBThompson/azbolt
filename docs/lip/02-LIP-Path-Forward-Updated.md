# LIP — Path Forward (Updated) — 2026-12-09

## What changed in this update

- **The stack decision is now explicit and final: frontend is Svelte / SvelteKit PWA only. No Flutter, no React, no Next.js.** The old roadmap recommended "React (Next.js) or Flutter"; a later note in the old file then recommended Flutter with Supabase. **Both are superseded. They are not alternatives, fallbacks, or options to revisit in this plan.** If the stack is ever reconsidered, that is a new decision by Robert, not something left open here.
- **The roadmap is re-phased around what actually happened.** Phase 1 is now done: the live-site review and the interactive mockup. The old Phase 1 (Figma/Penpot prototyping, then React/Flutter) no longer describes the work.
- **The 28 screens are reordered.** The map/home core comes first and the screens are grouped under the core loop (A–H) from document 01, instead of being presented as 28 equally weighted screens. The component library, mode treatments, colour tokens, and type scale from the old Path Forward are kept.
- **The live-site fixes are now requirements**, not observations: working Evidence, no assumed lean, a square readable compass, no bypass on the Act gate, consistent naming, and a link back to tn12.org.
- **Backend is unchanged in direction:** Supabase / PostgreSQL, the ERD, and the data-flow from the old documents are kept where they still map cleanly. Anything still undecided is flagged as undecided in Phase 3, not filled in by invention.
- What is unchanged: the component library and screen specifications (reordered, not rewritten), the mode visual treatments, the colour/type tokens, the four boycott trigger conditions, and the phased discipline of proving the instrument before launching it.

## Stack — read this first

**Frontend: Svelte / SvelteKit, as a Progressive Web App (PWA). Only.**

- No Flutter. No React. No Next.js. Those recommendations in the old documents are superseded and are not presented here as alternatives.
- The PWA must have a real web app manifest (`manifest.webmanifest`: name, short_name, start_url, display `standalone`, theme and background colours, icons), a registered service worker caching the app shell for offline use, and self-hosted fonts (Lora / Public Sans in the mockup — see "Fonts" in Phase 2), so offline mode does not lose typography. The mockup's only external request is the Google Fonts stylesheet; that dependency must not survive into the PWA.
- SvelteKit is the frontend framework; the mockup's plain HTML/CSS/JS is the design reference to convert from, not the production code to ship.

**Backend: Supabase / PostgreSQL, as in the old documents.**

- PostgreSQL for the schema in the ERD below; Supabase Auth for users; Row Level Security (RLS) so public users can view aggregated maps and LOCKED scores while only authenticated users with the right accuracy weight can work the VERIFY queue; Supabase Realtime for QC and boycott updates; Edge Functions (TypeScript/Deno) and/or Postgres RPC for scoring math, triggered by database inserts — scoring must not be computed on the client.
- The old Python-scoring note is superseded in form, not in substance: the scoring algorithms still need defining (Phase 3), but they run as Edge Functions / RPC on Supabase, not as a standalone Python backend. No new backend decisions are made in this document beyond that.

**Still undecided — do not assume:** the hosting/deployment target for the SvelteKit PWA, the repository and CI setup, and the exact scoring weights (see Phase 3). Those are decisions for Robert, flagged where they arise.

## Phase 1 — Done: live-site review + interactive mockup (2026-12-09)

**What was done**

- The live site at lip.tn12.org was checked at desktop size (1920×1000). It loads fast. LIP's purpose was confirmed in its own words: it measures where companies, candidates, bills, and ideas lean on fiscal and social axes, built from public evidence and checked by people who disagree, with Measure / Verify / Act as its three steps.
- The problems found were recorded and are now requirements (see "Live-site fixes — now requirements" below).
- A full interactive redesign mockup was built (artifact slug `lip-redesign-mockup`) and verified by probing: the full 6-question quiz (Continue stays disabled until an answer is picked; the result is computed from the answers; the "You're on the map" state fires), evidence sheets, the Act join, QC verdicts, Debate replies, and expanding Method modules all worked in the mockup.
- Robert confirmed the mockup should be kept as a design mockup for now, and confirmed the stack: "Yes, Svelte PWA, no Flutter, no React."

**What the mockup proved**

- The map-first home works: a square, readable compass with labels on white pills, fanned out so they never overlap, at desktop and phone widths.
- The three-way separation works in the interface: expressed leaning, support footprint, and boycott pressure can be shown as separate layers without collapsing into one dot.
- The quiz-gated "You" dot works: no assumed lean before the quiz.
- Evidence can open in place; QC verdicts can be recorded and shown under "Your verification work" on Me; Debate threads can accept replies; the Act gate can hold without a bypass.
- The mockup covers the whole app: Home, Explore with search and type filters, full profiles for 7 entities (Northbay Foods, The Whole Story, Harborline Insurance, Jane Mercer, Tom Hale, SB-214, school-choice funding) with expandable issue breakdowns, the 6-question quiz, Method with six expanding modules, Debate, QC, Act with a two-bar boycott gate, and a complete Me page.

**Limits of Phase 1 — do not over-claim**

- The mockup is plain, single-file HTML/CSS/JS. It is **not** Svelte and **not** a PWA: no manifest, no service worker, no offline or install behaviour.
- Responsiveness was measured on the Home view only: 0 px horizontal overflow at 390 px phone width (and 0 px at tablet/landscape in the audit telemetry). Per-view overflow for Explore, quiz, entity detail, Debate, QC, Act, and Me at phone width was not separately reported and must be re-verified in Phase 2.
- The live site was checked at desktop size only; phone-size rendering of lip.tn12.org itself was not directly verified.
- No install prompt appeared and offline/PWA behaviour of the live site was not tested.
- The mockup's data is sample data. No scoring engine, no Supabase schema, and no real evidence pipeline exist yet.

## Phase 2 — Convert the mockup to a SvelteKit PWA

**Goal:** the same design, the same behaviour, in SvelteKit, installable and usable offline. No redesign in this phase; any design change is a separate decision.

- **Split the single file into Svelte components**, carrying the existing CSS breakpoints and the mockup's data and in-memory state logic over unchanged. Suggested component split (names are a starting point, not a mandate): TopBar, Hero, Compass, EntityCard, EvidenceSheet, Quiz, Method, Debate, QC, Act, Me. Preserve the mockup's data sets (ENTITIES, MODULES, QUESTIONS, QC items, THREADS, CAMPAIGNS) and state (user, saved, verdicts, joined, quiz answers) as the seed data for the Svelte stores.
- **Add the PWA layer:** a real `manifest.webmanifest` (name, short_name, start_url, display `standalone`, theme/background colours, icons); register a service worker that caches the app shell for offline use; add `theme-color` in the head.
- **Fonts:** self-host Lora and Public Sans (the mockup's typefaces), or explicitly cache them through the service worker. The Google Fonts stylesheet is the mockup's only external request and must not be a runtime dependency of the installed app.
- **Preserve the responsive system exactly:** viewport meta with `viewport-fit=cover`; breakpoints at 640 px / 700 px / 760 px; `clamp()` headings; max-width 1160 px container; flex-wrap chips and top links; safe-area bottom padding; compass max-width 680 px with aspect-ratio. These are requirements, not suggestions.
- **Re-verify, on every view, not just Home:** 390 px and 1440 px overflow checks on Home, Explore, quiz, entity detail, Debate, QC, Act, and Me; installability (manifest + service worker + icons); offline load of the app shell; and the fixed bottom nav (6 items) at phone width.
- **Exit criteria:** the SvelteKit PWA renders every mockup view, installs, loads its shell offline, and passes the 390 px / 1440 px overflow checks on every view. Design changes found during conversion are logged and decided separately — they do not silently become part of Phase 2.

## Phase 3 — Data and scoring engine + Supabase schema

**Goal:** the instrument underneath the map, so a placement is a computed, traceable result — not a hard-coded sample.

- **Schema:** implement the ERD below in Supabase (PostgreSQL). Tables: USERS (Supabase Auth: id UUID, email, role, accuracy_weight), ENTITIES (entity_id, name, type, created_at), EVIDENCE_ITEMS (evidence_id, entity_id, source_type, content_hash — immutable once captured), ENTITY_MEASUREMENTS (measurement_id, entity_id, axis_type, score −5 to +5, confidence_score, state_badge), QC_QUEUE (task_id, measurement_id, bin_assignment, status), QC_ACTIONS (action_id, task_id, user_id, action_type AGREE/ADJUST/FLAG, adjusted_value), BOYCOTT_ACTIONS (boycott_id, target_entity_id, severity_level, status, cooling_off_exp).
  - Relationships: ENTITIES 1:N ENTITY_MEASUREMENTS (snapshots over time); ENTITIES 1:N EVIDENCE_ITEMS; ENTITY_MEASUREMENTS 1:N QC_QUEUE (one task per ideological bin: L, CL, C, CR, R); QC_QUEUE 1:N QC_ACTIONS; USERS 1:N QC_ACTIONS.
- **RLS:** public users can view aggregated maps and LOCKED scores; only authenticated users with the required accuracy weight can interact with the VERIFY queue. Provisional data (< 40% coverage) visibility is an RLS decision — flag it, do not assume it.
- **Scoring:** define, in writing before coding, the exact maths for Confidence and Coverage, the weight of an AGREE / ADJUST / FLAG action, how those aggregate to move a state from PROPOSED to LOCKED, and how a score shifts to CONTESTED (variance / range instead of a forced average). Implement as Supabase Edge Functions (TypeScript/Deno) triggered by database inserts, and/or Postgres RPC — not on the client. **Undecided and not to be invented here:** the exact numeric weights, quorum thresholds, and the accuracy-weight formula. Those need a written methodology decision before Phase 3 is complete.
- **Attribution:** implement the apply-up weights (editorial/control, sponsorship exposure, ownership amount) as stored, versioned edges with freshness (verified < 90 days = solid; stale = dashed, "AS OF [DATE]"), so a stale relationship cannot silently invalidate a downstream chain.
- **Support footprint:** store financial support as directional, per-side exposure (left-media exposure, right-media exposure, etc.) — never as a single netted value. A footprint that is high on both sides must stay high on both sides in the data, not cancel to neutral.
- **Realtime:** Supabase Realtime subscriptions so a QC action or a boycott escalation updates the map and the Act screen without manual polling.
- **Exit criteria:** a measurement can be created from evidence, QC'd through quorum, and shown on the map with its confidence, coverage, and state — end to end, in the SvelteKit PWA, against Supabase. No screen in Phase 4 depends on hard-coded scores.

## Phase 4 — MVP loops: Measure, Verify, Act

Build the three loops, in this order, and nothing else first. The old Phase 3 (MVP) named the same three loops; the order and the scope below are the update.

1. **The Measure loop.** Issue Spectrum and Measurement Detail screens. A user can view an entity, see its precise score, drill down into itemised contributing points, open the evidence (archived snapshot included), and see the methodology for that issue. The full interactive map and the state selector (My LIP, Last 24 Hours, Last 7 Days, Trending, Media, Companies, Candidates, Bills, Boycott Pressure) are part of this loop, not a later addition.
2. **The Verify loop.** The QC Queue, with "Needs My Bin" prioritisation, quorum health (including the VOLUME ANOMALY flag), and the Accuracy Weight Effect shown on resolution (e.g. 1.04 → 1.06). Challenge submission as a 3-step wizard with a Preview Effect that shifts the axis meter from the user's counter-evidence.
3. **The Act loop.** Boycott Detail with the four un-skippable trigger-condition checkboxes (Severity, Verified Instances, Attribution Confidence, Cooling-off) — the Tangerine JOIN button becomes active only when all four are MET — plus Boycott Status / Remediation and Right of Reply.

Debate, polls, and rankings are **not** in the MVP. They are Phase 6 social features, built on the loops above.

## Phase 5 — Beta testing and calibration

An instrument is only as good as its calibration.

- **Matrix stress test:** load the 5×5 matrix with dummy data; check the sequential gray ramp (white to #1C1B1A) and the label-fanning when thousands of points cluster in a single cell, at 390 px and 1440 px.
- **Edge-case UI:** Contested state (hashed error bar, dissent distribution, unmet-quorum warning), Provisional coverage (< 40%, striped blocks, PROVISIONAL tag), and entities with conflicting data — all without breaking the instrument-grade aesthetic.
- **Support-footprint test:** the GEICO case as a test fixture — heavy left and heavy right advertising must render as high involvement both ways, with boycott exposure from both directions, and must never render as a neutral centre dot.
- **Quorum / brigading test:** attempt to starve and flood individual bins; confirm the volume-anomaly flag fires and that a flooded bin cannot force a LOCKED state on its own.
- **UAT:** a small group of users navigates the SvelteKit PWA. Observe whether the warm paper (MEASURE) → cool slate (VERIFY) → stark white (ACT) transition signals the shift in civic consequence, and whether a first-time user can state the three questions after one minute on Home. If they cannot, the top layer — not the machinery — is what needs changing.
- **Methodology Hub v1.0:** publish the first version of the platform's ruleset under strict version control, before launch, not after.

## Phase 6 — Launch and iteration

- **Launch:** deploy the SvelteKit PWA to production (hosting target still undecided — see "Stack"), with the custom domain routing to lip.tn12.org and the link back to tn12.org in place.
- **Continuous monitoring:** QC queue health, verification processing times, volume anomalies / brigading alerts, and attribution freshness — the same monitoring the old roadmap assigned to Power BI dashboards is kept as a requirement; the tooling choice is undecided and is not filled in here.
- **Iteration order after launch:** Debate, polls, and rankings first (social activity around the proven core), then deeper attribution-graph work, then any new map states. Do not add new screens before the core loop is unmistakable in use.

## Live-site fixes — now requirements

These were found on lip.tn12.org on 2026-12-09, fixed in the mockup only, and are requirements for the production build. The live site has **not** been fixed.

1. **Evidence must work.** Every Evidence link opens its evidence (in-place sheet in the mockup; equivalent in production). A bare 404 with no recovery link is not acceptable anywhere Evidence is promised, because the Method page's core claim is that everything is checkable.
2. **No assumed lean.** A visitor who has not taken the quiz has no dot, no "You are CR", and no "you are Center Right" in the feed. The quiz gates the "You" dot.
3. **Square, readable compass on desktop.** No squashed strip; labels on white pills, fanned out, readable contrast on the dark map; no axis line striking through a label; no truncated axis labels in Density view.
4. **No bypass on the Act gate.** No demo control, flag, or toggle — reachable by any visitor — that can flip an unmet trigger condition to met.
5. **Consistent naming everywhere.** One role per person, in every surface (Jane Mercer: "Candidate · U.S. Senate").
6. **Dead controls are not shipped.** Anything that looks clickable opens or does something. Method module rows expand; issue breakdown rows open their evidence chain.
7. **Me is a real page, Debate is a real surface, and tn12.org is linked** in the header and footer ("PART OF THOMPSON NAEF" as a link, not only as text).

## Component library (kept from the old Path Forward)

Every screen is composed of these components. They rely on shape, texture, and explicit text labelling, so colour alone never carries meaning.

### Measurement components

| Component | Visual specification & states |
|---|---|
| **Measurement Card** | Flat #FFFFFF, 1px solid #E5E5E5 border. No shadow. Score: 32px Lora (serif), tabular numerals, centred. Score top-centre; axis meter below; confidence/coverage inline below the meter; action links (Evidence, Challenge, Methodology) in a 13px uppercase row at the bottom, separated by centred dots (·). |
| **Axis Meter (Point)** | Track: 2px solid #E5E5E5, tick marks at −5, 0, +5. Indicator: 12px solid black (#1C1B1A) circle. Explicit "−5" and "+5" labels at the extremes. |
| **Axis Meter (Contested)** | Standard track. Indicator: horizontal error bar, 6px thick, 45-degree diagonal hash (Plum/Gray), vertical caps at the low and high estimates. Score replaced with a range (e.g. −2.8 to −1.7). |
| **5×5 Matrix** | 5 columns (Fiscal), 5 rows (Social), 1px #E5E5E5 borders. Mini 80×80px (profiles, no labels). Medium 240×240px (cards, axis labels outside grid). Full 390×390px (screen width, full density mapping). Density Map: sequential gray ramp (white to #1C1B1A) for clustering. No political colouring. |

### Metric & status components

| Component | Visual specification & states |
|---|---|
| **Confidence Indicator** | Solid horizontal progress bar (4px, #1C1B1A). Text: CONF [XX]% in 11px Helvetica Neue, Bold. |
| **Coverage Meter** | Segmented bar of 5 vertical blocks (depth). Text: COV [XX]%. Provisional (< 40%): blocks turn striped, and a prominent PROVISIONAL tag appears next to the score. |
| **State Badges** | Always a unique shape + colour + uppercase 11px text label. PROPOSED: circle outline, Slate Gray #6B7A88. UNDER REVIEW: half-filled circle, Ochre/Amber #C98A2C. CONTESTED: triangle warning, Muted Plum #84596B. LOCKED: solid hexagon, LIP Bronze #B68235. REOPENED: circular arrows, Slate Teal #547C7C. WITHDRAWN: strikethrough circle, Mid-Gray #8C8C8C. |
| **Quorum Indicator** | 5 square chips: L, CL, C, CR, R. Met: solid fill, light gray background, dark text. Unmet: hollow, 1px dashed border, muted text. Needs X: unmet bin highlighted with 1px solid border and active label. Quorum Health (brigading): anomalous spike gets a diagonal warning stripe, labelled VOLUME ANOMALY below the quorum row. |

### Action & data components

| Component | Visual specification & states |
|---|---|
| **Evidence Chip** | Horizontal pill, 1px border. Icon left, text right. Icons: Document (Article), Quotes (Transcript), Play (Video), Gavel (Official Record). Text: [TYPE] · [Publisher] · [Date] · [STATE]. |
| **QC Action Row** | Three equal-width ghost buttons: AGREE (check icon), ADJUST (slider icon), FLAG (flag icon). VERIFY mode's cool slate blue accent on hover/active. |
| **Attribution Edge** | Connecting line between objects. Fresh (verified < 90 days): solid #1C1B1A line, label with % weight and direction arrow. Stale (needs reverification): dashed line, #8C8C8C, label appends "AS OF [DATE]". |

## Screen specifications (390 × 844 mobile baseline) — reordered under the core loop

### Mode visual treatments (critical foundation)

- **MEASURE:** Background #FAF9F5 (warm off-white/paper). 1px subtle borders. Heavy use of Lora for editorial authority. Reads as a scientific instrument.
- **VERIFY:** Background #F0F4F8 (cool slate/clinical). Cards have a subtle white inset, like a task queue. Sans-serif dominant. Reads as active work.
- **ACT:** Background #FFFFFF (stark white). Heavy 2px black borders, stark contrast. Primary buttons #E85D04 (vibrant Tangerine — the only high-saturation colour in the app). Reads as consequential.

### A–D — Discover, map, quiz, report card (the core; build and test first)

1. **Welcome (onboarding):** introduces the three modes visually — screen split into three horizontal panels, each in its mode background (warm paper, cool slate, stark white). A single black "BEGIN" button.
2. **Position Instrument:** MEASURE mode. Fiscal axis first only; the 5 bins as stacked text cards. No 5×5 matrix yet. Flat, quiet UI.
3. **Result:** still MEASURE mode. Now reveals the full 5×5 matrix (Medium) with the user's private placement. LOCKED badge; confidence/coverage bars appear for the first time. Privacy settings explicitly labelled at the bottom.
4. **Home Feed:** top half MEASURE mode (warm paper) featuring the interactive political map — the large quadrant, with the state selector attached. Bottom half shifts to ACT mode (stark white, heavy borders) for the Active Boycott card. Boycott severity bar is stark black; "PARTICIPATE" is ghosted (requires a tap to enter Act mode). Latest activity sits under the map.
5. **Full Interactive Map:** edge-to-edge 5×5 matrix. Floating top pill toggles POINTS / DENSITY. Density uses the white-to-charcoal ramp. Tablet variant: 60% map (left), 40% Inspector Canvas (right) locked to the active cell.
6. **Search & Results:** clean, tabular layout. Results grouped with sticky headers (CANDIDATES, MEDIA, etc.). Each row: object name, mini axis meter at the right edge.
7. **Map Empty / Low Coverage:** empty state shows a wireframe of the grid. Low-coverage state features the segmented Coverage Meter and the PROVISIONAL badge next to any returned results.
8. **Candidate Profile:** MEASURE mode. Large editorial serif (Lora) for the name. LOCKED Bronze badge. Clean table for the Issue Breakdown; tabular numerals aligned in the right column.
9. **Organisation Profile:** candidate layout, plus a "Relationships" list and the Attribution Edge vertically (e.g. OWNS 68% → Network A). Stale relationships dashed and muted.
10. **Content Profile:** top breadcrumb uses > separators. Parent attribution explicitly separated from the content's own score.
11. **Changelog:** grouped feed, flat white background, state badges as a timeline spine down the left margin. Deep links in LIP Bronze.

### E–H — Evidence, QC, attribution, act (the machinery; largely as the old wireframes covered)

12. **Issue Spectrum:** pure typography. Large serif headlines per bin (L, CL, C, CR, R) with full sans-serif body definitions. No truncated text. Methodology linked in a dedicated grey footer.
13. **Measurement Detail:** the "show your work" screen. Top card: the score. Below: itemised "AI Contributing Points". QC Action Row at the bottom. MEASURE mode.
14. **Evidence Detail:** stark, archival-looking. Monospace metadata (CAPTURED Aug 12 · 14:32 UTC). Prominent "VIEW ARCHIVED SNAPSHOT" button. In the mockup this is an in-place sheet; in production it must be a real, working destination, not a 404.
15. **Challenge Submission:** bottom sheet (elevation signals modality). 3-step wizard. Step 3 (Preview Effect) dynamically shifts the axis meter from the user's counter-evidence.
16. **Contested Measurement:** the single score dot is replaced by the hashed Contested Error Bar. Below: a horizontal bar chart of Dissent Distribution across bins, and a warning box calling out the Unmet Quorum.
17. **QC Queue:** VERIFY mode (cool slate). Dense rows, touch targets min 44px. "Needs My Bin" prioritisation highlighted with a 2px left-border accent. Quorum Health flag here if a bin is being brigaded (hazard stripes).
18. **QC Result:** shows the resolution and the impact on the user's Accuracy Weight Effect as a bold maths translation (e.g. 1.04 → 1.06).
19. **Relationship Graph Explorer:** pan/zoom canvas. Mobile: vertical cascading tree. Tablet: full 2D node map. Stale nodes faded. Selecting an edge opens a modal bottom sheet explaining the mathematical derivation.
20. **Boycott Detail:** ACT mode. Stark white, 2px solid black borders. Four distinct, un-skippable checkboxes for the Trigger Conditions (Severity, Verified Instances, Attribution Confidence, Cooling-off). Only when all four are MET does the Tangerine #E85D04 JOIN button become active. No bypass control of any kind.
21. **Boycott Status / Remediation:** screen split equally — top: escalation (strength trend); bottom: remediation actions (policy correction, ad pause). Equal visual weight, avoiding outrage-bias.
22. **Right of Reply:** subject-facing intake, standard forms, with the WOULD REOPEN preview metric in a solid Slate Teal (#547C7C) box showing the exact systemic impact of a rebuttal.

### Social, debate, and Me (around the core; after the MVP loops)

23. **Community Poll:** the "NOT AN ELECTION POLL" disclaimer is baked into the same surface card as the result bars (1px border, distinct gray background). It cannot be dismissed.
24. **Rankings:** tabular. Five separate metrics (Debater, Referee, QC Accuracy, Evidence, Expertise). Explicitly no total/composite score.
25. **Live Debate:** splitscreen — video/audio region top; live proposition text and referee scores updating in real time below.
26. **Referee Console:** modal elevation. Sliders for Relevance and Accuracy. A highly visible "REPORT KILL SWITCH" top right, ghost button with red text (the only use of red in the UI, reserved strictly for safety/moderation).
27. **Profile (Me):** private dashboard. Drift over time as a faint trail of dots on a mini 5×5 matrix. "Your verification work" lists recorded QC verdicts. No assumed lean: a visitor who has not taken the quiz sees "NO POSITION YET — Find your position."
28. **Methodology Hub:** a directory list. Monospace numerals for version control (e.g. v1.4). All six module rows expand to their content.

## Global style guide (kept)

### Colour tokens

- Backgrounds: bg-measure #FAF9F5 (warm paper); bg-verify #F0F4F8 (cool slate); bg-act #FFFFFF (stark white).
- Surfaces & borders: surface-base #FFFFFF; border-subtle #E5E5E5; border-heavy #1C1B1A.
- Text & accents: text-primary #1C1B1A (near black); text-secondary #6B7A88 (slate); brand-locked #B68235 (LIP Bronze); act-primary #E85D04 (vibrant Tangerine — reserved only for consequential ACT buttons).
- State palette (colourblind-safe): Proposed #6B7A88; Under Review #C98A2C; Contested #84596B; Locked #B68235; Reopened #547C7C; Withdrawn #8C8C8C.

### Type scale

- Typeface pairing: Lora (serif — editorial, scores, authority) + Helvetica Neue (sans — UI, body, data). In the mockup, Public Sans stands in for Helvetica Neue; the pairing and roles are the same. All numerical data uses tabular lining figures.
- Display: 32px / 1.2 LH / Lora Regular. Headline: 24px / 1.3 LH / Lora Medium. Title: 18px / 1.4 LH / Helvetica Neue Medium. Body: 15px / 1.5 LH / Helvetica Neue Regular. Label: 13px / 1.2 LH / Helvetica Neue Medium (uppercase, 0.5px letter-spacing). Caption: 11px / 1.4 LH / Helvetica Neue Regular.

### Elevation & touch

- Elevation 0 (default): flat, 1px borders — 95% of the app, to maintain data objectivity.
- Elevation 1 (focus): 0px offset, 8px blur, rgba(0,0,0,0.08) — only for active VERIFY queue cards.
- Elevation 2 (modal): 0px offset, 24px blur, rgba(0,0,0,0.15) — reserved strictly for bottom sheets, Challenge Wizard, and Referee Console.
- Touch targets: absolute minimum 44×44px. In dense queue rows the entire row is the hit area; distinct ghost buttons keep 44px internal spacing.

## ERD and data flow (Supabase / PostgreSQL — kept from the old documents)

The schema below is the old ERD, unchanged in structure. Only the client in the data-flow descriptions changes: SvelteKit PWA, not Flutter. The old Flutter references (CustomPaint, Riverpod/BLoC, `supabase.from(...)` in Flutter) are superseded; the Supabase side (PostgREST, RLS, Realtime channels, Edge Functions / RPC) is kept.

```
+-------------------+       +-----------------------+       +-------------------+
|      USERS        |       |      ENTITIES         |       |  EVIDENCE_ITEMS   |
| (Supabase Auth)   |       | (Candidates, Orgs)    |       | (Immutable Data)  |
+-------------------+       +-----------------------+       +-------------------+
| PK id (UUID)      | 1   N | PK entity_id          | 1   N | PK evidence_id    |
|    email          |-------|    name               |-------| FK entity_id      |
|    role           |       |    type               |       |    source_type    |
|    accuracy_weight|       |    created_at         |       |    content_hash   |
+-------------------+       +-----------------------+       +-------------------+
          |                             |
          | 1                           | 1
          |                             |
          | N                           | N
+-------------------+       +-----------------------+       +-------------------+
|    QC_ACTIONS     |       | ENTITY_MEASUREMENTS   |       | BOYCOTT_ACTIONS   |
| (User QC Votes)   |       | (Scoring Snapshots)   |       | (Escalation Gates)|
+-------------------+       +-----------------------+       +-------------------+
| PK action_id      | N   1 | PK measurement_id     | N   1 | PK boycott_id     |
| FK task_id        |-------| FK entity_id          |-------| FK target_entity_id
| FK user_id        |       |    axis_type          |       |    severity_level |
|    action_type    |       |    score (-5 to +5)   |       |    status         |
|    adjusted_value |       |    confidence_score   |       |    cooling_off_exp|
+-------------------+       |    state_badge        |       +-------------------+
          |                 +-----------------------+
          |                             |
          | N                           | 1
          |                             |
+-------------------+                   |
|     QC_QUEUE      | N                 |
| (Verification)    |-------------------+
+-------------------+
| PK task_id        |
| FK measurement_id |
|    bin_assignment |
|    status         |
+-------------------+
```

**Relationships:** ENTITIES 1:N ENTITY_MEASUREMENTS (snapshots over time); ENTITIES 1:N EVIDENCE_ITEMS; ENTITY_MEASUREMENTS 1:N QC_QUEUE (one task per ideological bin); QC_QUEUE 1:N QC_ACTIONS; USERS 1:N QC_ACTIONS.

**Data flow (SvelteKit PWA ↔ Supabase)**

1. **Measure (read-heavy):** user opens the map or a profile in the SvelteKit PWA → the app requests data via the Supabase PostgREST API (`entity_measurements` select) → Supabase evaluates RLS (e.g. is this user allowed to see PROVISIONAL data?) → PostgreSQL returns the JSON array → the Svelte app maps score and confidence onto the 5×5 matrix.
2. **Verify (real-time & computation):** user submits AGREE or ADJUST in the QC Queue → the app inserts a record into `qc_actions` → a Postgres trigger / webhook / RPC fires → an Edge Function (Deno/TypeScript) calculates the new consensus, factoring in the user's accuracy_weight → it updates the parent `entity_measurements` row → Realtime pushes the change over WebSockets and the UI shifts the dot without a page refresh.
3. **Act (validation gates):** user attempts to tap JOIN BOYCOTT → the app queries `boycott_actions` for the target entity → it receives the four validation conditions (Severity, Verified Instances, Attribution Confidence, Cooling-off expiration) → Svelte state evaluates whether all four are true → only then does the Tangerine button unlock; on tap, participation is written back, incrementing the escalation count.

## Decisions still open

- Hosting / deployment target for the SvelteKit PWA, and repository / CI setup.
- Exact scoring weights, quorum thresholds, and the accuracy-weight formula (Phase 3 methodology decision).
- RLS visibility of PROVISIONAL data.
- Monitoring tooling for QC health and brigading alerts (the requirement is kept; the tool is not chosen here).
- Any reconsideration of the frontend stack — this plan does not leave that open. Frontend is Svelte / SvelteKit PWA only, per Robert's confirmation: "Yes, Svelte PWA, no Flutter, no React."
