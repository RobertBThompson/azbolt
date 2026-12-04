# Chief: plan after the first round of testing (LCB-19)

Plan only. No code was changed for this document. It is based on the current azbolt_B code (the box copy matches the PC, 279 files, same manifest), the five outside consulting papers on assets, and your notes from testing.

Each item has: what exists today, the proposed change, data and migration impact, effort (S = under a day, M = a few days, L = a week or more), and what it depends on.

---

## 1. Out-of-the-box setup

### What exists today

Two different things put records into a new account:

| Source | What it adds | Where |
|---|---|---|
| **Automatic sample** | A brand-new account with no records gets the **whole design sample** the first time it loads: 8 people (including Koa Fifita), 16 organizations (including Fifita Rugby Club), the **seven starter spheres** Family, Spouse, Children, Church, Career, Business, Hobby, **plus "Australian Rugby"** (from Koa and Fifita Rugby Club), endeavors, tasks, assets, liabilities, cash. It runs once per account (`users.chief_seeded`). | `lib/seed.js` `seedAccount`, called from `lib/live.js` `firstVisit` |
| **Foundations** | A "Main account" Money asset, if the account holds no Money asset. | `lib/live.js` `ensureFoundations`, hook `chief_foundations.pb.js` |
| **Onboarding** | If the account has no spheres, "the usual set (Family, Business, and the others)", which is the same seven. | `routes/onboarding/sphere/+page.svelte`, `addStarterSpheres` |
| **Built into the code** | The seven sphere names and colours in `lib/spheres.js` (used for colours and as the prototype stand-in), and the built-in asset categories in `lib/assets.js`. These are not records. | code |

"Load sample data" and "Remove sample data" (Settings → Your data) use the same sample. Remove takes out only rows the sample wrote and you have not changed since.

**"N/A connections":** there is no "N/A" text anywhere in the Chief app code. It is most likely the PocketBase admin showing a blank owner or relation, or a sample record. I could not confirm which without looking at the data.

### Is removing Australian Rugby and N/A on your side or ours?

- **Records already in your accounts** (Australian Rugby, Fifita, Koa, the rest of the sample): **on your side.** Remove sample data takes out the untouched sample rows. Anything you edited or that your own records point at is kept, and you delete those in the app.
- **What a new tester sees:** **on our side, code.** Every new empty account still gets the full sample automatically. Deleting records from your account does not change that, because the sample is written by code.

### Proposed change

1. Stop the automatic full sample on first load. A new account gets only:
   - the **three spheres FAMILY, CHURCH, BUSINESS**;
   - its own Chief organization (you) and a Main account;
   - optionally a few example people and organizations, if you want some (see open questions).
2. Keep the full sample behind **Load sample data**, so it is opt-in.
3. Starter spheres are stored in capitals (`FAMILY`), in line with section 4.
4. Onboarding stops adding the other four spheres.

### Data / migration

No migration needed. `users.chief_seeded` already records whether an account was seeded. A data step could trim the extra spheres (Spouse, Children, Career, Hobby, Australian Rugby) from existing accounts **only where nothing uses them**, with a dry-run list first. Otherwise you remove them in the app.

**Effort:** M. **Depends on:** your answer about example people and organizations.

---

## 2. Now / Soon / Later focus across People, Organizations, Assets, Tasks

### What exists today

- **Tasks:** `tasks.state` now/soon/later/done. The Action page (`routes/work/+page.svelte`) uses **tabs**, one per state, so only one state shows at a time. That is how Soon and Later get forgotten.
- **Assets:** `assets.stage` (wave 9). Asset home (`routes/records/+page.svelte`) has a **Stage filter** at the top, and **each row** also has a four-button Now/Soon/Later/Done control (`routes/records/AssetHomeRow.svelte`).
- **People and Organizations:** no stage field.
- **Sphere focus** (decision 10, `lib/focus.js`) already does "bring forward / set back": in a focused sphere, records in it are full size, close spheres are dimmer and smaller, unrelated ones are hidden. This is a different axis from Now/Soon/Later and stays as it is.

### Proposed change: one list, three sections, no view buttons

Keep the three levels, but show them **all on one screen, stacked**, so Soon and Later are never behind a tab.

**Option A: stacked sections with sticky headers (recommended)**
```
[ Search ........................ ]
NOW · 12
  ▸ card
  ▸ card
SOON · 31                         (dimmer, slightly smaller cards)
  ▸ card
LATER · 140                       (dimmest; shows first 5, "135 more")
```
- Now is always open at the top.
- Soon and Later are always visible as section headers with counts, so they are not forgotten. They can be collapsed, but they default to open with a "show more" after a few rows.
- Sphere focus still dims or hides by sphere inside each section.
- A sticky strip at the top with three small counts (Now 12 · Soon 31 · Later 140) jumps to a section. It is a jump, not a filter.

**Option B: one ranked list**
One list ordered Now → Soon → Later, each card with a small stage mark on its left edge (full colour, half, faint). No section headers. Saves space, but the boundary between stages is less clear.

Recommendation: **A** for People, Organizations, Assets and Tasks, so all four lists behave the same.

Moving a record between stages: one small stage chip on the card (or in a swipe / long-press menu on the phone) instead of four buttons on every row (see the "timing button" in section 7).

### Data / migration

- `people.stage` and `organizations.stage`: select now/soon/later (done/archived optional), default `now`. **One migration (wave 19).**
- Tasks and assets: no change.

**Effort:** M (shared sectioned list component plus two fields). **Depends on:** choosing A or B.

---

## 3. Home: three circle quick links; Documents

### What exists today

- Bottom bar `lib/shell/BottomNav.svelte`: centre logo = Home; tabs Sphere, Action, People, Asset.
- Under the logo there are **two blue circles** (`.quick`, 31 px): **Notes** and **Documents**. Documents is hidden for signed-in accounts:
  ```js
  ...(status.source === 'live' ? [] : [{ label: 'Documents', href: '/documents', icon: 'doc' }])
  ```
- `/documents` is a prototype (a Nextcloud files frame) in `lib/prototype.js` `PROTOTYPE_ROUTES`.

### Why Documents disappeared

In the nine pre-commit fixes (r17) we hid the prototype screens for signed-in accounts, so made-up content never sits next to real records. Documents was one of them, so its circle is removed for live accounts. It was not deleted; it is only hidden.

### Proposed change

Three circles in an arc under the Home logo:
- **Notes** (left), blue, **30 px** (1 px smaller than today).
- **Game** (middle, lowest), **red**, a placeholder. It opens a plain "Not built yet" page saying the simulator comes later.
- **Calendar** (right), blue, `/work/calendar`.

Documents is removed from the bar. It is reached from an asset's **Claims & files** (section 7).

Layout note: three circles need about 3 × 30 px plus gaps. On a 390 px phone the arc fits under the 60 px logo. Check it on the smallest phone width (320 px).

**Data / migration:** none. **Effort:** S. **Depends on:** nothing.

---

## 4. Spheres: home hub, Perfection Plans, capitals, rename

### 4a. The Sphere tab does not always open the Spheres home

**Cause.** The tab links to `/sphere`. `routes/sphere/+page.svelte` decides what to show from the **sphere focus** (`shell.sphere`):
```js
{#if focus === 'all' || !home}   … the tree of all spheres …
{:else}                          … that one sphere's page …
```
The focus is remembered per account in localStorage (`chief.sphere.<userId>`, r17). So if you last focused FAMILY, the Sphere tab opens FAMILY's page, not the hub.

**Proposed change.** The Sphere tab always opens the **hub** (the tree of all spheres with their plans). Tapping a sphere in the hub opens that sphere's page **and** sets the focus. Two ways:
- Keep one route: the tab links to `/sphere?hub=1`, and the hub ignores the focus. Tapping the tab while already on a sphere page goes to the hub.
- Or a separate `/sphere/home` route.

Either way the focus itself stays remembered for the other screens.

**Effort:** S.

### 4b. "Business Plans" → "Perfection Plans"

Labels only: the section head on the sphere page, `/sphere/plans` (title and h1), the plan page eyebrow, "All business plans", the sphere delete page note, and the bulk import section label (`lib/csv-import.js`). The collection stays `plans`. **Effort:** S. No migration.

### 4c. Plans beside the spheres on the hub

Plans already belong to a sphere (`plans.sphere`, wave 11). On the hub tree, list each sphere's plans **indented under it in a different colour** (for example warm/marigold, while spheres stay in their sphere colour), with a small plan glyph. Tapping a plan opens `/sphere/plans/{id}`. Spheres with no plan show a quiet "+ Perfection Plan".

**Effort:** S–M. No migration.

### 4d. Sphere names in capitals, and renameable

**Why "SBA" shows as "Sba":** two places change case:
1. **Saving:** `createSphere` in `lib/pb.js` stores `sphereName(name)`, which lower-cases then capitalises each word (`rows.js`: "australian rugby" → "Australian Rugby"). So "SBA" is stored as "Sba".
2. **Showing:** `displaySphereName` in `lib/foundations.js` turns all-caps names into title case ("FAMILY" → "Family"). The sphere page and plan pages use it.

**Proposed change.**
- Store the name exactly as typed, except trim spaces. Or store it uppercased, if you want every sphere in capitals regardless of what was typed (open question).
- Display keeps the stored case. Remove the title-casing in `displaySphereName` and stop using `sphereName` on save.
- Existing rows stored title-cased ("Sba") are not changed automatically; you rename them (next point). An optional one-off uppercasing migration could do it, but only if you want it.

**Rename.** There is no rename today (only add and delete). Add **Rename** on a sphere's page (an edit pencil by the name). Spheres are linked by record id everywhere (people, organizations, assets, jots, plans), so renaming changes only the name; no links break. Watch out: the app uses the lower-case name as its "key", so a rename changes the key too. The sphere focus in localStorage would need to follow, or fall back to All spheres.

**Effort:** S (capitals) + S (rename). No migration unless you choose the one-off uppercasing.

---

## 5. People and Organizations model

### What exists today

| Relation | Points to | Notes |
|---|---|---|
| `organizations.person` | people | Makes an organization a **Person Org**. Optional: on Add person there is a choice "Contact" or "Contact and Associate", and the person page has "make the associate side". |
| `org_links` (`from_org`, `to_org`) | organizations | Org to org, including Person Orgs. |
| `endeavors.organization` | organizations | Already org only. |
| `tasks.organization`, `tasks.endeavor`, `tasks.done_by` | organizations / endeavors | Org only. |
| `tasks.who` | **people** | A person on a task ("about"). Prefilled from the person page link `?who=`. |
| `jots.people` | **people** | Jots can name people. |
| `jot_rules.people` | **people** | Placement rules. |
| `reporting` (`who`, `reports_to`) | **people** | Reporting lines. |
| `liabilities.lender`, `cash_entries.payee_org` | organizations | Already organizations. |

So the main places a Person is attached to work are **tasks.who**, jots and reporting.

### 5a. Outside organizations (people-less), kept out of front views

**Today:** no flag. Lenders and payees are ordinary organizations and add to the long list.

**Proposed:** add `organizations.outside` (bool). 
- A **quick add** ("+ Outside organization", name only) inside the lender and payee pickers.
- Outside orgs are hidden from the Organizations list and from sphere views by default, behind a "Show outside organizations (n)" toggle.
- They never get a Person Org and never appear in People.

**Migration:** one bool field (wave 19). **Effort:** M.

### 5b. Every person automatically has a Person Org

**Proposed:**
- Remove the choice on Add person. Every new person gets a Person Org in the same save.
- A migration creates a Person Org for every existing person that has none (same name, code C, the person's spheres). It is reversible only by listing what it created.
- The Organizations list hides Person Orgs by default (they are reached through People), with "Show person organizations (n)". This closes down the 183-row list, together with 5a.

**Effort:** M. **Depends on:** 5a flag design (two flags: `outside`, and Person Org is already `organizations.person`).

### 5c. People attach only to their Person Org; orgs attach to orgs

- `organizations.person` is the one person ↔ org link. Keep it.
- **Tasks:** `tasks.who` (person) → move to the person's Person Org. Proposal: if the task has no organization, set `organization` to the Person Org; otherwise add it as **Done by** only if empty, else keep it in a migration log for you to review. Then remove the person chips from Task It and the `?who=` link from the person page. The person page shows the tasks of its Person Org instead.
- **Endeavors:** already org only. No change.
- **Jots** (`jots.people`) and **jot rules** (`jot_rules.people`): these are about who a thought concerns, not tasks. Proposal: keep them as a "mentions" link on the jot, shown on the person's Friend side, or move them to the Person Org. Open question.
- **Reporting** (`reporting.who`, `reports_to`): move to Person Orgs so reporting lines are org to org.

**Migration:** wave 20, with a log file of every moved link, tested up/down/up on a temporary PocketBase. **Effort:** M–L.

### 5d. Remove the second sort row in People

**Today:** the People page has the header sphere switcher (top of every screen) **and** its own sphere filter row ("All spheres" + sphere chips, `routes/people/+page.svelte`). The lens People / Organizations is separate.

**Proposed:** remove the page's own sphere filter row. The header sphere focus already weighs and filters the list. The freed space goes to card sorting: the Now / Soon / Later sections from section 2, plus a sort choice (A–Z, recently added).

**Effort:** S.

### 5e. Us / Them

**Today:** `perspective()` in `lib/orgtypes.js` returns Us only if `members` has `who === 'me'`. Live organizations have no members list, so every live organization shows Them.

**Proposed:** a **"This is me"** switch on a person. That person's Person Org, and organizations you mark as yours, show **Us**. Simplest storage: `organizations.is_me` (bool) on the Person Org, set from the person page. Existing `is_chief` marks your own org, so it could seed `is_me` for the Chief org.

**Migration:** one bool (can share wave 19). **Effort:** S–M.

---

## 6. People cards split in half: Friend | Associate

### What exists today

- People cards show the name, a meta line, two small chips "Contact" and "Associate ›" (`BRANCHES` in `lib/personorg.js`), sphere tags, and call / message / email icons (`ContactActions.svelte`) using the **one** `people.phone` and **one** `people.email`.
- `people.relationship` is free text ("Role or relationship").
- There is no work email, no friendship level, no associate level.

### Proposed change

Card split vertically into two halves:

| Friend (left, the Person) | Associate (right, the Person Org) |
|---|---|
| Phone icon | Work email icon |
| Personal email icon | Associate level (connection / trust) |
| Friendship level (connection / trust) | |

- Tapping the left half opens the person (Friend) page; tapping the right half opens the Person Org (Associate) page. The deeper pages follow the same split: the person page shows Friend details, the Person Org page shows Associate details, each with a link to the other side.

**Fields (migration, wave 19):**
- `people.email` stays as the personal email.
- `organizations.work_email` (email) on the Person Org.
- `people.friendship_level` and `organizations.associate_level`: a small scale you set, for example 1–5 or a short list. You choose the scale (open question).

**Effort:** M (card) + S (fields). **Depends on:** 5b (every person has a Person Org, so the right half is never empty).

---

## 7. Assets

### 7a. New "Group" field

**Today:** assets have a **category** (`assets.category`; built-in list in code plus `asset_categories` for custom and retired ones) and a **parent** asset (`assets.parent`, "part of", with `value_mode` whole/parts). There is no group.

**Proposed:** a new collection `asset_groups` (name, optional kind such as Book / Application / Property, owner) and `assets.group` (relation, one group per asset, optional).
- Group is for browsing and reporting only. It **adds no value** and **does not pass on ownership**.
- Example: group "The Heart of Joseph" holds HOJ Copyright, HOJ Manuscript, HOJ Goodwill, HOJ Publishing, HOJ Movie Rights. Group "Tokens" holds four crypto accounts. Money stays a category.
- Asset tab order (your order): **Money cards set apart** → **Groups** → **categories** → **what's in focus** (Now/Soon/Later sections from section 2).
- Group page: its members listed by category, with a total that says what it counts.

**Migration:** wave 19 (new collection + relation). **Effort:** M.

### 7b. "+" add button

Asset home (`/records`) already says "+ Add asset". The Assets list (`/records/assets`) and category pages say "Add asset". Make them all a compact **"+"** button (icon with an accessible label "Add asset"), placed at the top right of the list.

**Effort:** S.

### 7c. The "timing button" is awkward

Most likely the **four-button Now / Soon / Later / Done control on every asset row** (`AssetHomeRow.svelte`), repeated down the list, plus the Stage filter at the top of Asset home. The asset page also has Now/Soon/Later/Done tabs.

**Proposed:** remove the four buttons from each row. Show the stage as a small chip (for example "Soon") that opens a short menu to change it. On the list, use the stacked sections from section 2 instead of the Stage filter. The asset page keeps one compact stage control.

**Effort:** S–M. **Depends on:** section 2 choice.

### 7d. Claims need document attachment back

**Today:** `claims` has `storage_type` (file / url / token), `locator` and `content_hash`, but no stored file. The Add claim page says "Attaching a file or a link is not built yet." The Documents screen is a hidden prototype.

**Proposed:**
- First step (S): allow a **link** (`storage_type = url`, `locator`) on a claim: a file in your cloud, a Drive link. No server storage.
- Second step (M): an optional **PocketBase file field** on `claims` for uploading a photo or PDF, with a size limit. This stores files on the server (earlier we set aside storing files on the server; your call).
- The asset's Claims & files section becomes the way into Documents.

**Migration:** none for links; one field for uploads.

### 7e. Section spacing

**Today:** the screen lays out its children with `gap: 11px` (`lib/shell/Screen.svelte`), and section heads have no margin of their own. So the space between sections and within a section is about the same.

**Proposed:** on the asset page, wrap each section (head + its rows) in a block with **6 px** inside and **12 px** between blocks. Same rule for the person and organization pages later.

**Effort:** S.

### 7f. Editing a category name

**Today:** not possible in the app. There is delete/retire (`routes/records/assets/in/[category]/delete`), and the note says "Money cannot be deleted or renamed". No rename function exists.

**Proposed:** a **Rename** on the category page for **custom** categories (updates `asset_categories.name`). For **built-in** categories, renaming would need a per-user override row in `asset_categories` (add a `renamed_from` or store the new name against the built-in slug). Money stays fixed.

**Migration:** none for custom; possibly one field for built-in overrides. **Effort:** S (custom) / M (built-in).

### 7g. The outside consulting papers on assets

The five papers agree on most things. Where they fit the Chief model:

| Idea | Fit | Proposal |
|---|---|---|
| **Group** across categories, for browsing; adds no value; ownership not inherited | Matches your request | **Adopt** (7a). One group per asset. |
| **Parts** (`assets.parent`, valued whole or by parts) | Already in the records; the asset page already shows "Part of" and "Parts" | Keep. Add "Add a part" on the asset page (S). |
| **"Claim" means the proof** | Matches Chief | Keep. |
| Group kind (Book, Application…) | Nice, not needed now | Optional field, later. |
| **Steward** as a fourth role, or responsibility scopes (Govern, Manage, Care for, Protect) with mandates and accounts | You decided Ownership and Control are the two separate things | **Defer.** Revisit only if you want a third. |
| Licenses / agreements as records, shown on both sides | Useful for HOJ Publishing later | **Later**, after groups. |
| Legal vs beneficial owner, "Acts through" | Not asked for | **Defer.** |
| Backing / guaranty on a named obligation | Guarantor link exists | **Defer.** |
| Effective-dated history, assertion status (proposed/confirmed/disputed) | Heavy for a personal app | **Reject for now.** |
| Value drivers "information only" | Your token assets (Household Goodwill) are counted in tokens on purpose | **Reject** changing that. Tokens stay out of money totals, as decided. |
| Category "class" (Financial, Tangible, Created work…) | Categories already behave by kind (Money) | **Defer.** |

Where the papers disagree with each other: one says the copyright is the whole and holds the manuscript and goodwill as parts; another says the **group** "The Heart of Joseph" holds them all side by side and goodwill is information only. Your note uses the group. So: **Group for browsing; parts only where one asset is really made of another.** The two can coexist.

---

## 8. Testing: local drive or VPS?

Yes, keep using the local drive for building and testing. Changes are made and tested in `C:\dev\azbolt_B` on 7171 (with the box harness first), and migrations are tested on a temporary PocketBase. The VPS is where testers use the app. After the branch is merged, the VPS gets the new code and migrations through the deploy. Until then the two can differ, so test new changes locally first.

---

## Recommended phases

1. **Quick wins, no migration (S each):**
   - Sphere tab always opens the hub.
   - Perfection Plans rename.
   - Sphere names keep their capitals; Rename for spheres.
   - Three circles under Home (Notes, Game, Calendar).
   - "+" add asset.
   - Remove the second sphere filter row in People.
   - 12 / 6 spacing on the asset page.
   - Remove the four stage buttons from asset rows.
2. **Out-of-box setup (M):** stop the automatic full sample; three starter spheres; sample stays opt-in. Existing accounts trimmed only by you or by a reviewed dry run.
3. **Focus sections (M):** Now / Soon / Later as stacked sections on Tasks, Assets, People, Organizations; `people.stage`, `organizations.stage`.
4. **People / Organizations model (M–L):** automatic Person Org; outside organizations; Organizations list hides both by default; move `tasks.who` and reporting to Person Orgs; Us / Them ("This is me").
5. **Friend | Associate cards (M):** split cards and pages, work email, the two levels.
6. **Assets structure (M):** Groups; claims links (then optional uploads); category rename; plans in the sphere tree if not done in phase 1.

Migrations: wave 19 for new fields and collections (stages, outside, is_me, groups, levels, work email); wave 20 for moving person links. Each tested up/down/up on a temporary PocketBase, with a backup before any restart of 8091.

---

## Decisions (Robert, 4 Dec 2026)

The six open questions are answered. Where an answer changes a section above, the change is noted.

1. **New tester account:** include **a few example people and organizations**, alongside FAMILY, CHURCH, BUSINESS, your own Chief organization and a Main account. The full sample stays opt-in behind Load sample data. (Section 1.)
2. **Capitals:** Chief **uppercases every sphere name when it is saved**, whatever was typed, and shows it as stored. Existing title-cased names (for example "Sba") are uppercased too. (Section 4d: the optional one-off uppercasing is now in.)
3. **Focus layout:** **Option B, one ranked list** (Now → Soon → Later, each card with a stage mark on its left edge, no section headers), on Tasks, Assets, People and Organizations. Trial first; Option A stays the fallback. (Sections 2 and 7c.)
4. **Jots that name a person:** a jot always links **both sides**, the person (Friend) and their Person Org (Associate). It shows on both. (Section 5c.)
5. **Levels:** Friendship level and Associate level are **1 to 10**. (Section 6.)
6. **Claim files:** **links only for now** (`storage_type = url`, `locator`). No uploads to the server. (Section 7d: step two is set aside.)

Note: `C:\dev\azbolt_B` no longer exists. All work is now in `C:\dev\azbolt` (Chief on 7171, PocketBase on 8091, migrations in `C:\dev\azbolt\infra\pocketbase\pb_migrations`). Read section 8 and the phases with that in mind.
