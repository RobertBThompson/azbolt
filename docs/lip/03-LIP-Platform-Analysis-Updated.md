# LIP — Platform Analysis (Updated) — 2026-12-09

## What changed in this update

- **A new strength is added: map-first clarity.** The old analysis praised the measurement architecture but did not name the central experience. The mockup proves the map-first top layer works, and that is now listed as a strength — with the evidence for it.
- **Friction points are updated with what the live site actually did on 2026-12-09.** The old friction list (cognitive load, brigading, attribution maintenance) is kept, but the live findings are added as concrete, observed failures: every Evidence link 404ing, the squashed desktop compass, the assumed Center-Right lean, dead controls, inconsistent naming, and a bypassable boycott gate. These are not hypothetical risks; they happened, and the credibility cost is assessed.
- **Recommendations are reordered around the fix order:** fix Evidence before making any credibility claim; then the map and the assumed lean; then the gate and the dead controls; then the rollout recommendations (progressive disclosure, community-vs-population labelling, friction on escalation) that the old analysis already made.
- **The stack note is corrected:** the frontend is Svelte / SvelteKit PWA only — no Flutter, no React. The old analysis did not name a stack; the old roadmap's Flutter/React recommendations are superseded and are not repeated here as options.
- What is unchanged: the four structural strengths from the old analysis (traceability, separation of concerns, apply-up attribution, uncertainty handling) and the three rollout recommendations, all kept and carried forward.

## 1. Structural strengths

### Radical traceability (the evidence chain)

Unlike conventional social feeds, where assertions float unmoored, LIP ties every data point, candidate score, and organisational rating to an immutable audit trail. A score is never a black box; users can tap from a high-level candidate metric down to specific AI observations, primary transcripts, and archived snapshots. This remains LIP's strongest claim to trust — **but only if the chain is actually reachable**. See friction point 4 below: on the live site, it is not.

### Separation of concerns (Measure vs. Verify vs. Act)

A critical safeguard is the strict visual and functional segregation of modes. Inspecting evidence or agreeing with a community QC score *never* auto-enrols a user in a boycott or political action. This prevents engagement-bait mechanics from hijacking objective political measurement. The mode treatments enforce it visually — warm paper for Measure, cool slate for Verify, stark white with Tangerine reserved for consequential Act buttons — and the mockup preserves that separation in every view.

### The apply-up attribution model

LIP solves a major analytical trap by avoiding flat organisational guilt-by-association. By using weighted attribution paths (ownership vs. editorial control vs. advertising exposure vs. investment), a parent company or advertiser is not assigned the exact ideological score of a fringe broadcast instance. The GEICO distinction — expressed position, support footprint, and boycott pressure as three separate results — is the sharpest version of this strength, and it is now a defining idea of the product rather than a detail of the attribution screen.

### Nuanced handling of uncertainty

Treating contested measurements with explicit ranges and error bars — rather than forcing a misleading mathematical average — protects data integrity during intense public disagreements. Marking low-coverage objects (< 40%) as **Provisional** guards against premature overconfidence in sparse data sets. The mockup keeps both: hashed contested error bars and striped provisional coverage blocks.

### Map-first clarity (new — proved by the mockup)

The mockup demonstrates what the old wireframes did not: the product is understandable in seconds when the large quadrant is the first thing on screen, with a state selector attached and latest activity below. The 25-cell precision underneath does not have to feel like a spreadsheet, and the three questions (Where do I lean? Where does everything else lean? What should I support or boycott?) are answerable from the home screen itself. This is a strength of the *revised* top layer, not of the old 28-screen ordering — and it is fragile: it depends on the compass staying square and readable, the labels staying unfanned-overlapping, and the "You" dot staying quiz-gated. Any of those regressing returns the app to an auditing platform with social features.

## 2. Friction points — updated with the live-site findings

### Cognitive load on boarding (kept, with a sharper remedy)

The platform demands high user literacy. Between 5×5 matrices, confidence metrics, coverage meters, quorum indicators, and attribution trees, casual users may experience cognitive fatigue before grasping the core value proposition. The remedy is now structural, not just tooltips: the map comes first, the machinery is progressive disclosure underneath it, and the quiz introduces one axis at a time (Fiscal first, no matrix yet) before revealing the full 5×5. If a first-time user cannot state the three questions after one minute on Home, the top layer has failed — that is the beta test in document 02, Phase 5.

### Vulnerability to coordinated QC brigading (kept)

While the Community QC queue relies on distributed participation bins (L, CL, C, CR, R) and quorum rules to force ideological balance, highly motivated partisan factions could attempt to starve or flood specific bins to trigger "Provisional" or "Contested" states artificially. The system must monitor for tactical quorum manipulation: the VOLUME ANOMALY flag on a spiking bin, quorum health in the QC queue, and a rule that a flooded bin cannot force a LOCKED state on its own. This needs a live test in beta (document 02, Phase 5), not just a design rule.

### Maintenance overhead for attribution graphs (kept)

Keeping corporate ownership, media production hierarchies, and advertising relationships continuously updated requires substantial data-pipeline integrity. Stale relationship edges could invalidate downstream attribution chains. The design mitigates this by marking stale edges (dashed, "AS OF [DATE]", faded nodes) rather than hiding them — but the pipeline that detects staleness still has to be built and owned. No owner or refresh cadence is named in this plan; that is an open operational decision.

### Broken evidence — the credibility failure (new, observed 2026-12-09)

On the live site, **every Evidence link 404s**: "Evidence · 38" on Northbay Foods and "Evidence · 44" on The Whole Story both lead to a bare "404 Not Found" page with no recovery link. The Method page's core promise is "everything below is checkable." A user who taps Evidence twice and gets two 404s has no reason to believe any score on the site, however good the scoring maths is. This is the single most damaging finding, because it breaks the one claim the whole platform rests on. The mockup fixes it with an in-place evidence sheet; the live site has not been fixed. **No credibility claim — in copy, in the Methodology Hub, or in launch messaging — should be made while Evidence 404s.**

### A squashed, unreadable map on desktop (new, observed 2026-12-09)

At desktop width the live compass renders as a short, very wide strip (about 200 px tall at 1920 px wide). Labels overlap ("Northbay Foods" and "Jane Mercer"), a label is half-hidden under its dot (GEICO), black labels sit on the dark map with poor contrast, and axis lines strike through text ("Arden Group"). In Explore's Density view the axis labels truncate ("Fiscal L…", "C…", "Fiscal R…") and the grid is mostly empty cells. If the map is the primary interface, an unreadable map is not a cosmetic bug — it is the product failing at its first job. The mockup's square compass with white-pill, fanned labels is the requirement; it must be re-verified on every view after the SvelteKit conversion, not only on Home.

### An assumed lean for a visitor who never took the quiz (new, observed 2026-12-09)

The live site says "You're not on the map yet" while plotting a "You" dot labelled "fiscal Center, social Center Right"; QC says "You are CR" and the feed says "you are Center Right". The app assumes a Center-Right lean for a visitor who has never answered a question. That is worse than a missing feature: it tells a new user the app has already decided something about them, and it makes the quiz feel like theatre. The mockup's rule — no dot until the quiz is taken — is a trust requirement, not a preference.

### Dead controls and inconsistent facts (new, observed 2026-12-09)

- On the Method page, the six module rows (Scoring engine v1.4, Evidence chain v1.0, etc.) do nothing when clicked.
- On an object page, the "Issue breakdown" dialog says "Every issue opens its own evidence chain," but clicking the Taxes / Healthcare / Climate / Immigration rows does nothing.
- Jane Mercer is a "Labor organizer" on Home and a "Candidate · US Senate" on her own page.
- On object pages the segmented CONFIDENCE bar starts immediately after — and visually overlaps — the "CONFIDENCE" label; the same pattern appears on the QC page.

Each of these is small alone. Together they teach a user that the interface cannot be trusted to do what it says — the same lesson as the Evidence 404, at smaller scale. The rule in document 02 is: dead controls are not shipped.

### A boycott gate that can be toggled away (new, observed 2026-12-09)

On the live Act page, a "Toggle the cool-off condition" demo control flips the unmet 3-day cool-off condition to met, turning the disabled "Join the boycott" button live. A gate that a visitor can bypass is not a gate, and a demo control that ships to visitors is not a demo — it is the product. The mockup removes it. The production app must not contain it in any form reachable by a visitor, including behind a flag.

### Thin and empty screens (new, observed 2026-12-09)

Me is only an empty state ("NO POSITION YET — Find your position") with no settings, history, or account. Debate is a placeholder ("Live debate, knockout rounds and the referee console are not built yet") with one demo attribution chain. The Components page is a developer showcase, not a user feature, yet it sits in the main header next to Method. And there is no link back to Thompson Naef / tn12.org anywhere in the navigation; "PART OF THOMPSON NAEF" appears only as text on the Welcome page. Empty screens are honest if labelled as such; a placeholder presented as a tab is a promise the app is not keeping. In the mockup, Me is a complete page (including "Your verification work"), Debate has postable threads, and tn12.org is linked in the header and footer.

## 3. Recommendations for rollout

### Fix Evidence before any credibility claim

Do not launch, demo to press, or publish methodology copy that says "everything is checkable" while Evidence 404s. The order is: Evidence works → then the map is readable → then the assumed lean is removed → then the gate and dead controls are fixed. The first three are the launch blockers; the rest are required before launch but do not block a private demo in the same way.

### Progressive disclosure — start with the map, peel back the machinery

Do not expose the full 5×5 matrix and attribution maths on day one. Let users start with the large quadrant and simple candidate spectrums, then peel back layers to AI confidence and QC weights. Use contextual tooltips for first-time users, and keep the onboarding sequence from document 02: Welcome → Fiscal axis only → full matrix with the private placement. The mockup's dismissible banner listing the fixes is a review aid, not a production pattern — it should not ship.

### Clear delimitation of community vs. population data

Maintain the strict boundary shown in the community polling wireframes. Social apps notoriously breed echo chambers; aggressively label metrics as *"Participating LIP Users — Not an Election Forecast"*. The "NOT AN ELECTION POLL" disclaimer stays baked into the same card as the result bars, cannot be dismissed, and states the sample size and known sample differences (age, geography, party, engagement), with a link to methodology. The same labelling discipline applies to the map: a "Trending" state is trending *among LIP users / in the plotted dataset*, and the label should say so.

### Friction, rightly placed, on escalation

Keep the design choice requiring multi-condition triggers (severity, verified instances, attribution confidence, cooling-off windows) before any boycott or remediation action can gain momentum — with no bypass, in any form. This elevates the platform from an outrage engine into a credible accountability infrastructure. The same principle applies to the support footprint: because a footprint can accumulate boycott pressure from both directions, the pressure shown must always be traceable to the side it came from (left-directed pressure from right-side support, and vice versa), so a user can see *why* they are being asked to act.

### Calibrate before claiming precision

Publish Methodology Hub v1.0 before launch, run the matrix stress test and the GEICO fixture, and run the brigading test — and treat a failed test as a launch blocker, not a known issue. A measurement instrument that has not been calibrated should not present scores with two decimal places and a LOCKED badge. Where the methodology is still undecided (scoring weights, quorum thresholds, accuracy-weight formula), say so in the Hub rather than presenting a placeholder as a rule.
