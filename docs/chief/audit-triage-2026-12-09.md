# Chief — triage of five outside audits against current code (9 Dec 2026)

Read-only review. No code was edited, nothing was committed, and the 7171 / 8091 servers were not touched.

**Current code checked:** C:\dev\azbolt on Workhorse, branch \`feature/chief-phase1\` at \`f4bb144\` (8 Dec 2026, 2:49 PM MT). There are uncommitted changes from the Notes work in progress: \`lib/notes.js\`, \`routes/notes/+page.svelte\`, \`lib/pb.js\` and \`pb_migrations/1794607900_chief_wave29.js\`. There are also uncommitted doc deletions. Both servers are listening (7171 and 8091).
Note: local \`main\` is still at \`a98b88c\` (13 Nov). The real working line is \`feature/chief-phase1\`. The complete audit cites a commit \`be3cd61\`, which is not in this repo. Its findings still match today's code, so it was probably the same tree under another name.

**Where the five files came from:** the five attachment paths named in the task were not on the box. I matched them by size to the five audit files in \`D:\sdd_docs\CROPS AND FLOCKS\AZBOLT\CHIEF\` on the PC and copied them to \`/workspace/chief-audit/t137/\`. The sizes match exactly: 537 KB, 24.7 MB, 18 KB, 8.3 MB and 18 KB (the "Complete" one).

## What each file is

| Tag | File | Date | Basis | What it covers |
| --- | --- | --- | --- | --- |
| **A1** | 120826_Chief_Audit.pdf (8.3 MB, 7 pp.) | 8 Dec | Live signed-out sample on the VPS plus source | Design audit: 6 High, 18 Medium, 5 Low, with a 17-step roadmap. Home, navigation and spheres, Action, People and Assets, type and colour system. |
| **A2** | 120826_Audit2.md (18 KB) | 8 Dec | 236 screenshots only, no code | 8 themes (4 P1, 3 P2, 1 P3): mobile floating-control collisions, first-use vocabulary, navigation rules, unfinished and trust states, long edit pages, desktop width, hierarchy and accessibility, visual semantics. |
| **A3** | 120826_Chief_Audit3.pdf (537 KB, 29 pp.) | 8 Dec | 118 screens, signed-out sample, localhost:7171 | Top 10 plus per-section findings, about 190 tagged items with repeats. Jot review, Sphere, Action, People, Assets, Money and Ownership, Settings, onboarding. |
| **A4** | 120826_Chief_Audit4.pdf (24.7 MB, 87 pp.) | Dec 2026 | Screenshots, reviewed by a vision model (Z.AI) | Nielsen 10-heuristic evaluation: 602 findings (93 "big bets"), with a phased roadmap. Repetitive and machine-generated. |
| **C** | 120926_Chief_Complete_Audit.md (18 KB) | 9 Dec | Running app and code, signed in as Tester | **The complete one.** Live UI, UX and tech audit with grades and a table that re-checks the four screenshot audits. 14 ordered fixes. |

The complete audit (C) is the most reliable. It re-checked the screenshot audits live and found that about half of their headline items do not hold up. Those were stitched full-page captures, prototype screens that signed-in users never see, or buttons nobody tapped.

## Deduplicated findings

Status values: **Still true** / **Partly true** / **Already fixed** / **Not applicable** (wrong, or a design choice the user made) / **In progress** (the Notes worker) / **Can't verify**.
Effort: S = under 2 h, M = about a day, L = several days.

### Do now

| # | Finding | Raised by | Status vs current code | Sev | Effort | Why now |
| --- | --- | --- | --- | --- | --- | --- |
| D1 | **Task page loses unsaved edits.** Separate "Save task", "Save due date", "Save effort, impact and asset" and "Save repeat" buttons. | A1 (A4), A2, A3, A4, C (High) | **Still true.** \`routes/work/tasks/[id]/+page.svelte\`: each save sends \`{...task, <one field>}\`, and a \`$effect\` then resets \`taskName\`, \`due\` and the rest from the stored task. So saving the date puts back the old name. | High | M | The only confirmed data-loss bug, and it hits a daily screen. Use one "Save changes" with a dirty marker, or autosave per field with "Saved". |
| D2 | **Ownership sub-headings unreadable** (OWNED BY / OWNS / CONTROLLED BY / CONTROLS) on organization pages. | C (High), A3 (Low, "small grey on purple") | **Still true.** \`routes/organizations/[id]/Holdings.svelte\` \`.sub\` sets no colour, so it inherits \`.screen { color: var(--ink) }\` (#1a1624) on the purple field (--field-3 #4a3563). That is about 1.5:1. | High | S | One CSS line: \`color: var(--on-field)\`. |
| D3 | **Server hardening.** The PocketBase admin \`/_/\` is public, no sign-in rate limit is set, 30-day auth tokens, and no CSP or HSTS headers. | C (Medium) | **Still true in the repo.** \`infra/caddy/chief.caddy\` proxies \`/api/* /_/*\` and sets only nosniff, Referrer-Policy and X-Frame-Options. \`1794605101_chief_users_invite_only.js\` sets a 30-day token "while testing", and no migration sets a rate limit. What is live on the VPS: can't verify from here. | Medium | S | Cheap, and it protects real records. The Caddy change needs a VPS deploy, which is the user's call. |
| D4 | **New task blocks before anything is typed.** "Where does it belong? Pick an organization under More details." | C (High), A3 (Medium) | **Partly true.** \`lib/TaskIt.svelte\` defaults \`org = chosen \|\| personOrg \|\| book.chief\`, and the alert shows whenever \`!home\`. \`chiefOf()\` in \`rows.js\` returns '' when no organization is marked Chief and there is more than one individual (C) organization. The user has many organizations, so the alert is likely to show. | High | S | Small fix: hide the hint until Create is pressed, or fall back to a default. Also check whether the user's account has a Chief organization marked. |
| D5 | **Category delete pre-selects where the assets go.** | A3 (Top 10 #4), C (Medium) | **Still true.** \`routes/records/assets/in/[category]/delete/+page.svelte\` has \`$effect(() => { if (!moveTo && destOpts[0]) moveTo = destOpts[0].value; })\`. The two-tap ConfirmDelete still applies, and assets are moved, not deleted. | Medium | S | Start on "Choose a category" and keep Delete off until one is picked. |
| D6 | **First Delete button looks like an ordinary button.** | A3 (Top 10 #4), C (Low) | **Still true.** \`lib/kit/ConfirmDelete.svelte\`: the first tap is \`<Btn primary={false}>\`, and only the second "Yes, delete it" is red. A second tap and a list of linked records already exist, so the audits' "no confirmation" claim is wrong. | Low | S | Cheap trust fix. Give the first button a red outline. |
| D7 | **Payment form defaults can mislead.** Kind starts as "Loan payment", Frequency as "Monthly". | C (Medium), A3 | **Still true.** \`routes/records/money/confirm/+page.svelte\`: \`kind = kindOpts[0]\` (loan) and \`frequency = 'Monthly'\`. The empty confirm screen that A3 called "Critical" is only the no-amount state. With an amount, the summary banner and Save payment appear. | Medium | S | Start Kind on "Choose" and Frequency on "Once", so a one-off payment doesn't repeat. |

### Later

| # | Finding | Raised by | Status | Sev | Effort | Note |
| --- | --- | --- | --- | --- | --- | --- |
| L1 | **Navigation disappears on detail screens** (no desktop sidebar, no phone bottom bar). | A2 (P1), A3 (Top 10 #3), C (Medium) | **Still true.** 105 of 118 pages set \`nav={false}\`. Only 13 keep the nav (Home, the section landings, Notes, Documents, jot, profile). | Medium | M | Keep at least the desktop sidebar. Decide the phone pattern with the user first. |
| L2 | **Unfinished screens reachable, legal pages not written.** 20 pages say "not built yet" (Privacy, Terms, Export, Delete account, Contact support, Integrations, Notifications…). The signed-out sample still shows prototype screens (Jot review chain, Opportunities, Search, Documents with a Caddy snippet). | All five | **Still true.** \`lib/prototype.js\` hides 12 prototype routes plus Movement and Evidence from signed-in users only. The sample still shows them. | Medium | S–M | Hide these menu entries and label the sample "preview" before outside testers. Privacy and Terms text is the user's to write. |
| L3 | **Invented words come first** (Throw it, KEY, Update it, Front, Sphere, Endeavor). | All five | **Partly true.** The KEY helper now says "Plain words are fine. KEY says what it is." and labels each code (A.a = Asset). The Home headings are still coined terms. | Medium | S–M | Light gloss only. The terms are the user's brand. |
| L4 | **Tap targets under 44 px.** | All five | **Partly true / already fixed in part.** The bottom-bar Notes/Game/Calendar beads are 26 px but have a 44 px hit area (\`::before inset -9px\`). The contact icons are 36 px with a 48 px hit area. The done tick (WorkCard, 24 px) and the remove-chip × (TaskIt, 24 px) have no enlarged hit area. | Medium | S | Enlarge the hit areas of the done tick and the ×. Don't fold the Home row icons into a menu without asking, since the user chose the Friend/Associate card layout. |
| L5 | **Form controls without an accessible name.** | C (Medium) | **Can't verify fully.** The kit \`Select\` wraps its control in a \`<label>\`, and \`Field\` labels its inputs. The gap is probably the extra "Type to narrow" filter input and some hand-built selects. Needs an axe run. | Medium | S | Run an axe crawl, then fix what it lists. |
| L6 | **No type or colour scale.** | A1 (Y1, Y2), C (Medium) | **Still true.** 27 distinct px font sizes in 412 \`font-size\` declarations. 194 distinct hex colours in 584 uses. | Low | M | Housekeeping. Do it opportunistically. |
| L7 | **Every page load and every save reloads all collections.** | C (Medium) | **Still true.** \`pb.loadAll()\` fetches every LIVE collection, and \`live.js\` has about 56 \`refresh()\` mentions. | Low | L | Fine at current data sizes. |
| L8 | **Onboarding: no progress indicator; "Set up Chief" and "Welcome" overlap; no Forgot password.** | A2, A3 (Critical), A4 | **Still true.** No stepper on the onboarding pages, and the sign-in page only says "This install is invite-only". | Medium | M | Invite-only testers are added by the user, so low urgency. |
| L9 | **Settings / Menu: two importers (\`/import\` and \`/settings/data/import\`), a "Moved" stub at \`/settings/account/data\`, three Export labels.** | A3 (Top 10 #9), A4 | **Still true.** \`lib/ImportLink.svelte\` still links \`/import\` ("The older importer… for test data"). | Low | S | Remove or hide the older importer once the bulk import is settled. |
| L10 | **Signed-out gates with no Sign in button** (Delete a sphere, Operation history). | A3, A4 | **Still true** for \`routes/sphere/delete\` and \`routes/settings/data/history\`. | Low | S | One shared "Sign in" button. |
| L11 | **Account-delete path shows a red "Continue" although deletion is not built.** | A3, A4 | **Still true.** \`settings/account/data/delete\`: a red Continue leads to a confirm page whose Delete is disabled. | Low | S | Hide until built (part of L2). |
| L12 | **Asset home does not lead with the total**; the totals sit behind the "Categories and totals" link. | A1 (S1, S2) | **Still true**, but the group-card Asset home was the user's own choice (4 Dec). | Low | S | Ask the user before changing. |
| L13 | **Stage shown more than once per task row.** | A1 (A1, A2) | **Partly true.** Tasks are now grouped under Now/Soon/Later heads. Soon and Later rows still repeat the stage in the meta line, and each card has its stage chip. | Low | S | The user chose "one ranked list with a small mark". Check with them. |
| L14 | **Ownership list shows every link twice** (Owns, then Owned by). **Ownership tree** has no badge legend. | A3 (Top 10 #10), A4 | **Still true as a layout**, but the page comment says the two sections are deliberate. No legend found. | Low | M | Add a small type-badge legend. Leave the two sections unless the user complains. |
| L15 | **Money shown at different precisions** ($195K vs $485,000.00). | A1 (H6), A3, A4 | **Still true, by design.** \`short()\` is for stat strips, and \`money()\` keeps cents on records (comment in \`assets.js\`). | Low | S | Acceptable. Optionally drop the cents on large list values. |
| L16 | **Grey bars on People cards look like loading.** | A1 (P1), A3 | **Partly true.** These are now the 1–10 Friendship and Associate levels (user's design), with an aria-label and the number when set. There is no visible text label. | Low | S | They are new, so let testers react first. |
| L17 | **Desktop pages without the nav are narrow** (max 44 rem ≈ 704 px). | A2 (P2), A3, A4 | **Still true.** \`Screen.svelte\`: \`.screen:not(.railed) main { max-width: 44rem }\`. | Low | S | Cosmetic. |
| L18 | **Game art in the offline precache** (2.1 MB of 2.4 MB static). | C (Low) | **Still true.** \`vite.config.js\` workbox \`globPatterns\` includes png. | Low | S | Saves about 2 MB per install. |
| L19 | **\`bulk_ops\` update rule doesn't stop a row being handed to another account.** | C (Low) | **Still true.** Wave 28: \`updateRule: OWNER_ONLY\`. Wave 29 (notes) uses the stricter UPDATE_OWN. | Low | S | Needs a migration. Bundle it with the next wave. |
| L20 | **Two hand-built filters.** | C (Low) | **Still true**, with quote stripping. Owner rules limit the damage. | Low | S | Switch to \`pb.filter()\`. |
| L21 | **Mixed date formats** (ISO 2026-12-09 in the payment banner vs "Dec 20, 2026"). | C (Low) | **Still true.** The confirm banner prints \`date\` (ISO) lower-cased. | Low | S | One format helper. |
| L22 | **Bulk edits: "Set on selected" looks enabled with nothing selected.** | A3 | **Partly true.** The button checks only that text was typed, but \`apply()\` refuses with "Select records first." | Low | S | Disable it when nothing is selected. |
| L23 | **Bulk grid: phone defaults to "One at a time", desktop to "Grid".** | A3 (High) | **Still true**, but it is a sensible per-screen default and the choice is remembered for the session. | Low | S | Skip unless testers complain. |
| L24 | **No screen-level or accessibility tests in CI; stale "azbolt_B" comments; unused sign-up path.** | C (Low) | **Still true.** CI runs build, check and test (42 unit files). No Playwright. \`SIGNUP_OPEN = false\`, but \`session.signUp\` remains. | Low | S–M | Add a route crawl later. |
| L25 | **Notes.** Stored per browser, keyboard hint shown on phones, row edit bar stays, no outline weights, long lines don't wrap. | A3 (Low), A4, C (Medium); the user today | **In progress / partly fixed in the working copy.** The uncommitted \`lib/notes.js\`, the notes page and wave 29 save notes per account with a line-by-line merge, add bold/semibold outline levels (\`.top\` 700, \`.second\` 600) and wrap long lines on wide screens (≥768 px). The tools close when a line is added or on a tap outside. | Medium | — | Leave it to the Notes worker. Wave 29 must be applied to each PocketBase before notes sync. |

### Skip

| # | Finding | Raised by | Status | Why skip |
| --- | --- | --- | --- | --- |
| S1 | **Throw button and bottom bar cover content on phone** (top item in every screenshot audit). | A1 (H5), A2 (P1), A3 (Top 10 #1), A4 | **Not applicable as reported.** The bottom bar is \`position: sticky\` and takes its own space at the end of the page. C measured 800 screens and found every control can be scrolled clear. The Throw button can pass over fields while scrolling. | Live testing disproved it. At most, hide Throw on long forms later. |
| S2 | **Cut the bottom bar to four tabs and move Notes, Game and Calendar to Menu.** | A1 (N1, N2), A2 | **Not applicable.** The user asked for the three circles (Notes, Game, Calendar) under the icon menu. | Goes against the user's direction. |
| S3 | **Lead Spheres with the sphere list, not the empty plans card.** | A1 (N6) | **Not applicable.** The user said the plans are the focus of the Sphere home. The hub puts Perfection Plans first. | Goes against the user's direction. |
| S4 | **\`/sphere?hub=1\` is identical to \`/sphere\`.** | A3 (Top 10 #6) | **Already fixed.** The Sphere tab always opens the hub (\`?hub=1\`). A remembered focus still opens that sphere's page only on plain \`/sphere\`. | Fixed 4 Dec. |
| S5 | **Payment confirm screen empty / "Critical".** | A3 (Top 10 #7) | **Not applicable.** Only the no-amount state. With an amount it shows "−$125.50 · Loan payment · …" and Save payment. | Capture artefact. The real issue is D7. |
| S6 | **Two amount inputs with no single source of truth.** | A3 | **Not applicable.** \`Amt.svelte\`: the keypad and the "Or type it" field bind the same \`value\`. The text field is there for accessibility (README rule). | Not a defect. |
| S7 | **Deletes have no confirmation.** | A3, A4 | **Mostly wrong.** \`ConfirmDelete\` asks a second time and lists linked records. | Only D6 remains. |
| S8 | **Money transfers need extra friction above $1,000.** | A4 | **Not applicable.** Chief records payments and never moves money. | Wrong premise. |
| S9 | **Jot placement review contradicts itself** (checkboxes, "Approve 4", "Apply and continue with 4"). | A3 (Top 10 #2) | **Not applicable for signed-in users.** Those are prototype routes, and signed-in users see "Not built yet". | Only the signed-out sample shows them (covered by L2). |
| S10 | **"No backend connected / reachable" notes.** | All four | **Not applicable.** They appear only when PocketBase isn't running during capture. | Capture artefact. |
| S11 | **Person detail has no visible Save/Delete.** | A3 | **Already fixed.** \`routes/people/[id]\` has Save and ConfirmDelete "Delete person". | Done. |
| S12 | **Asset groups are orphaned.** | A3 | **Already fixed.** The Asset home is group cards, with "+ New group" when signed in. | Done 4 Dec. |
| S13 | **Bulk operations have no undo.** | A4 | **Already fixed.** Operation history has Undo for bulk edits. | Done 8 Dec. |
| S14 | **Duplicate search on People** (header icon plus field). | A1 (P3) | **Not applicable when signed in.** The header search icon shows only in the sample (\`SphereBar\`: \`search && status.source !== 'live'\`). | Sample only. |
| S15 | **"Structure" is undiscoverable.** | A3 | **Partly true.** An organization page has a "Structure — Leadership and reporting" row. | Reachable. Low value. |
| S16 | **Audit 4's 602 findings and phased roadmap.** | A4 | **Use as a checklist only.** The roadmap cites the wrong finding IDs, and many "big bets" are prototype or capture artefacts. | Noise. |
| S17 | **Valuation source / "as of" dates, legal vs beneficial owner, typed-name guards.** | A4 | **Can't verify / design question.** These belong to the asset-structure consulting, which the user asked to hold on 4 Dec. | Park until the user brings their list. |

## Counts

- **Deduplicated findings: 49.** Do now 7, Later 25 (one of them, L25, is the Notes work in progress), Skip 17.
- Status: Still true 24 · Partly true 7 · Already fixed 4 · Not applicable 11 · In progress 1 (Notes) · Can't verify 2.
  (Items with a combined status are counted under their first label.)
- Severity among Do now and Later: High 3 (D1, D2, D4) · Medium 10 · Low 19.

## Top items worth doing (in order)

1. D1 Task page: one save, no lost edits (M)
2. D2 Ownership sub-heading contrast (S)
3. D3 Server: restrict \`/_/\`, rate limit, CSP/HSTS, shorter tokens (S, needs VPS deploy approval)
4. D4 New task: no early "Where does it belong?" block (S)
5. D5 Category delete: no pre-selected destination (S)
6. D7 Payment defaults: Kind "Choose", Frequency "Once" (S)
7. D6 Red outline on the first Delete button (S)
8. L2 Hide unfinished screens and label prototype sample screens (S–M)
9. L1 Keep the desktop sidebar on detail screens (M)
10. L4 Enlarge the hit areas of the done tick and remove × (S)

## Notable ones to skip

- **Floating Throw button / bottom bar covering content** (S1). Every screenshot audit made this its top item. The live complete audit disproved it, and the bottom bar is sticky, not fixed.
- **Bottom-bar circles** (S2) and **plans-first Sphere hub** (S3): these go against choices the user made on 4–5 Dec.
- **Payment confirm "empty" / "Critical"** (S5), **two amount inputs** (S6), **"no backend" notes** (S10), **money-transfer friction** (S8): capture artefacts or wrong premises.
- **Jot review contradictions** (S9): prototype screens that signed-in users never see.
