# Chief — PocketBase

## Running locally with the migrations

The collections are defined as versioned JS migrations in `pb_migrations/`
(PocketBase 0.40 JSVM). PocketBase applies any it has not applied yet each
time it starts with `serve`, in a transaction, and records them in its
`_migrations` table, so restarting never applies one twice.

Point PocketBase at this folder instead of copying the files next to the
executable:

```powershell
cd C:\dev\pocketbase\chief7171
.\pocketbase.exe serve --http=0.0.0.0:8091 --migrationsDir C:\dev\azbolt\infra\pocketbase\pb_migrations --hooksDir C:\dev\azbolt_B\infra\pocketbase\pb_hooks
```

- `--http=0.0.0.0:8091` makes it reachable on the LAN; use `127.0.0.1:8091`
  to keep it on this machine. Chief's Vite dev server on 7171 proxies `/api`
  and `/_/` to 8091.
- Its data stays in `pb_data` next to the executable (or wherever `--dir`
  points).
- `--hooksDir` loads `pb_hooks/`, which has three hooks. Chief does the
  same work itself, so it still runs without them; with them the rule holds
  for every client and the work is one transaction:
  - `chief_endeavors.pb.js` moves an endeavor's tasks with it in the same
    save when the endeavor changes organization (decision 17).
  - `chief_shares.pb.js` refuses Owner shares of one asset, or of one
    organization, adding up to more than 100% (decisions 25 and 31). Links
    with an end date still to come count until that day. The check is in
    `chief_shares_lib.js`.
  - `chief_foundations.pb.js` keeps at least one Money account per account:
    deleting the last one or moving it to Done is refused, and a "Main
    account" is created with the Chief organization if none exists yet
    (decision 38). The work is in `chief_foundations_lib.js`.
  - Hooks load at start: restart PocketBase after a hook file changes
    (Windows does not reload them).
- Back up before a restart that brings new migrations:
  `scripts\backup-pocketbase.ps1` (see the script's header).
- To try the migrations without touching real data, copy `pocketbase.exe`
  to a scratch folder and add `--dir <scratch>\pb_data` with another port.

### What the migrations set up

- `1794605100_chief_wave1.js`: `people`, `organizations`, `org_links`,
  `spheres`, `sphere_overlaps` and `jots`. Every one has a required `owner`
  (the account), `created` and `updated`, and rules that let an account see
  and change only its own rows: it cannot hand a row to another account or
  point a relation at another account's rows. The header lists the waves
  still to come.
- `1794605101_chief_users_invite_only.js`: closes public sign-up (only a
  superuser creates users, from the Dashboard) and makes a session last 30
  days while testing.
- `1794605102_chief_wave1_fields.js`: the wave 1 fields added later (task
  and focus decisions 8 and 10, parents for decision 6).
- `1794605200_chief_wave2.js`: `assets`, `valuations`, `asset_links`,
  `claims`, `tasks`, `liabilities` and `cash_entries`, all owner-scoped the
  same way (an account cannot read, change or point at another account's
  rows; tried with two accounts). It also turns `people.spheres` from a
  JSON list of names into a relation to `spheres` records, creating any
  sphere a person named and reusing one with the same name in any case.
  Undoing it puts the names back as JSON and drops the wave 2 collections
  with their data.
- `1794605300_chief_wave3.js`: only people and organizations carry
  spheres (decision 16). Adds `organizations.spheres`, a small `endeavors`
  table, `tasks.organization` and a `tasks.endeavor` relation (the API
  keeps a task in its endeavor's organization), `jots.organization` and
  `users.chief_seeded`. It removes `tasks.sphere` and `assets.spheres`. An
  existing task's endeavor key becomes an endeavor record under the
  account's Chief organization (or its only one). Anything that can't be
  placed, and every old sphere link, is kept in the row's notes as a tag
  like `[sphere: Family]`, which undoing the migration reads back.
- `1794605400_chief_wave4.js`: the rest of the screens go live
  (decisions 17–20). An endeavor may move to another of the account's
  organizations. New `milestones` (an endeavor's steps) and `reporting`
  (who reports to whom, the Structure screens). `jots.spheres` is removed
  (Sphere it picks an organization) and `jots.people` / `jots.assets` hold
  what Sphere it attaches. `cash_entries.frequency` adds Quarterly and
  Yearly. `users.chief_sample` records what "Load sample data" wrote.
  Undoing it turns a Quarterly or Yearly cash line into Monthly with a
  `[frequency: Yearly]` tag in its notes, gives jots an empty `spheres`
  again (jots were sample-only before), and drops `milestones` and
  `reporting` with their rows.
- `1794605500_chief_wave5.js`: placement rules and suggestion decisions
  (decision 28). New `jot_rules` (a keyword, and the organization, people
  and assets a jot that says it is suggested to go to; on/off; how often it
  was accepted) and `jot_suggestions` (one accepted or declined suggestion
  for one jot: its kind, its one target, why, and its rule if any; unique
  per jot and target, deleted with its jot). Suggestions not yet decided
  are not stored. Every relation must be the owner's own. Undoing it drops
  both collections with their rows; nothing else changes.
- `1794605600_chief_wave6.js`: asset_links is unique on (organization,
  asset, role) among open links only, so an ended link no longer blocks a
  new one (decision 29). Undoing it restores the full index; where an
  organization has several links with the same role on one asset, it keeps
  the open one, or else the newest, and deletes the older ended ones.
- `1794605700_chief_wave7.js`: Money as a budget, not a ledger (decision
  32): `assets.money_kind` and `review_cadence`; a payment can be tied to an
  asset (`cash_entries.asset`) and paid from a Money asset (`from_account`).
- `1794605800_chief_wave8.js`: the account's own `asset_categories`,
  Receipt claims, and payment kinds (loan, bill, insurance, upkeep, income)
  with payee, landing account and covered asset (decisions 32–33).
- `1794605900_chief_wave9.js`: asset focus stages (now, soon, later, done),
  optional task effort, impact and asset (decisions 36–41).
- `1794606000_chief_wave10.js`: `rules`, the must-dos and must-not-dos
  (kept apart from the jot placement rules in `jot_rules`).
- `1794606100_chief_wave11.js`: sub-spheres (`spheres.parent`) and business
  `plans` for a sphere.
- `1794606200_chief_wave12.js`: endeavor stages become Now / Soon / Later /
  Done like tasks and assets (Next → Soon, Someday → Later).
- `1794606300_chief_wave13.js`: ownership and control as two kinds of link
  (Owner with units, Control with a note), done-by on tasks, and asset
  units.
- `1794606400_chief_wave14.js`: Manager links merge into Control, and the
  asset value log.
- `1794606500_chief_wave15.js`: `tasks.effect_skipped`, so "Leave it out"
  on a done task's effect only dismisses the offer.
- `1794606600_chief_wave16.js`: repeating tasks (`repeat`, `miss_cents`,
  `repeat_spawned`), `endeavors.is_default` (the General endeavor an
  organization gets when a task first needs one), and "Build <Sphere>"
  retired: each such endeavor moves onto an organization in its sphere.
- `1794606700_chief_wave17.js`: takes the Chief organization out of
  spheres it was added to automatically, keeping any membership something
  still depends on. What it removed is saved in
  `chief_wave17_removed.json` in the data folder so the way back restores it.
- `1794606800_chief_wave18.js`: `jots.sphere`, the sphere a jot was
  sphered to (it used to live only in the browser tab), and at most one
  default (General) endeavor per organization: a unique index on
  (owner, organization) where `is_default` is true. Duplicates already in
  the data do not stop it: the default with the most tasks (oldest on a
  tie) stays, and the others only lose the default mark (nothing is moved
  or deleted). They are listed in the PocketBase log and in
  `chief_wave18_undefaulted.json` in the data folder. Way back: the field
  and the index are removed and those endeavors are marked default again.
- `1794606900_chief_wave19.js`: `people.stage` and `organizations.stage`
  (now, soon, later, done), for the one ranked Now / Soon / Later list.
  No rows are written; an empty stage reads as now. Way back: the two
  fields are removed.
- `1794607000_chief_wave20.js`: the People / Organizations model.
  `organizations.outside` (a lender or payee from outside your world, kept
  out of the front views) and `organizations.is_me` ("This is me", shown
  as Us). Every person without a Person Org gets one (same name, type C,
  their spheres; " (Person)" added if the name is taken). A task's person
  moves to their Person Org: as its organization when it has neither an
  organization nor an endeavor, otherwise as Done by when that is empty,
  otherwise it stays on the person. Everything made or moved is listed in
  `chief_wave20.json` in the data folder, with counts in the log. Way
  back: moved tasks get their person back, the Person Orgs it made are
  deleted when nothing points at them, and the two fields are removed.
  Reporting lines move to organizations in wave 23.
- `1794607100_chief_wave21.js`: Friend | Associate. `people.friendship_level`
  and `organizations.associate_level` (1 to 10, empty until set) and
  `organizations.work_email` on the associate side. No rows are written.
  Way back: the three fields are removed.
- `1794607200_chief_wave22.js`: asset groups. New `asset_groups` (name,
  optional kind, notes; names unique per account) and `assets.group`, the
  one group an asset is in, checked to be the owner's own. A group adds no
  value and passes on no ownership. Way back: the field (and its rule
  check) is removed and the collection dropped.

- `1794607300_chief_wave23.js`: reporting lines run
  between organizations. New `reporting.from_org` (deleting it deletes the
  link, as deleting the person did) and `reporting.to_org`; `who` is no
  longer required, so a link can start at any organization. Existing links
  are filled from their people's Person Orgs; the person fields stay. Listed
  in `chief_wave23.json`. Way back: org-only links get their person back
  from their Person Org, any that cannot are deleted and listed in
  `chief_wave23_down.json`, the fields go and the rules are restored.
- `1794607400_chief_wave24.js`: licenses. `assets.licensed_from`
  (the asset a right is granted out of, the owner's own and not itself),
  `assets.license_terms` and `assets.license_ends`. No rows are written.
  Way back: the fields are removed and the rules restored from
  `chief_wave24.json`.

- `1794607500_chief_wave25.js`: `game_runs`, one row per
  Kingdom Trail run (owner, start, season, ended, and the run itself as
  JSON). Owner-only rules. Game figures only: nothing in it is or points at
  a real record. Way back: the collection is dropped.
- `1794607600_chief_wave26.js`: `now_marks`, Home's Front pins (owner,
  kind, record, front 0–5; rank and reason are kept but no longer used by
  Home; one row per owner, kind and record). Owner-only rules. Until it is
  applied, Home keeps the marks on the device and sends them up the first
  time the collection is there. Way back: the collection is dropped.
- `1794607700_chief_wave27.js`: `jot_runs`, one row per
  throw finished into a record, its id the jot's own id, so a second device
  finishing the same throw is refused and makes nothing (removed again when
  the throw is reopened); and `jots.status` gains `discarded`, kept for 30
  days in Throw history before Chief deletes it. Until it is applied a throw
  still finishes (without the guard) and Discard deletes at once, with
  Undo. Way back: `jot_runs` is dropped and discarded throws return to
  `thrown`.
- `1794607800_chief_wave28.js` (in `pending/`): `bulk_ops`, the operation
  history of Bulk Edits and Bulk Import (owner, kind edit/import,
  collection, summary, detail json with each record's old and new values or
  the records made, undone). Owner-only rules. Until it is applied Chief
  keeps the history on the device. Way back: the collection is dropped; the
  records the bulk changes made or changed are not touched.
- `1794607900_chief_wave29.js`: `notes`, one row per account holding its
  whole Notes outline (owner, `lines` json: a list of `{ id, text, depth }`).
  Owner-only rules, and a unique index so an account has one row. Chief keeps
  a copy on each device and joins a device's changes into the server's line
  by line. Until it is applied Notes stay on the device only (the page says
  so). Way back: the collection is dropped; devices keep their copies.

New waves can wait in `pending/` until they have been tried on a copy of
the data. To apply one, back up `pb_data`, move the file into
`pb_migrations/` and restart PocketBase.

On the VPS, until the GitHub deploy has its secrets, release with
`bash /srv/azbolt/infra/deploy/release-chief-on-vps.sh` (as root) after
each merge to main: it builds the site, sets aside any migration file that
is not in the repo, copies migrations and hooks, backs up `pb_data` and
restarts PocketBase.

### Spheres: one approach everywhere

A sphere is a `spheres` record. Only people and organizations hold a
relation to it, never a name (decision 16). Tasks reach a sphere through
their endeavor's or their own organization, and assets through the
organizations that own them. An organization with no spheres of its own
takes those of what owns or controls it, one step up only. The app speaks in
keys: a sphere's key is its name in lower case ("Australian Rugby" →
`australian rugby`), so the seven usual spheres keep their colours and an
invented one gets a stable colour. Renaming a sphere renames it everywhere;
two spheres whose names differ only in case are the same sphere. A
brand-new account is given the sample records (with the usual seven
spheres and the ones they use) the first time it signs in, once. An
account that already has records can load the sample from Settings →
Account → Data controls → Load sample data; it adds and never deletes,
reuses what has the same name, and also happens only once. Remove
sample data, beside it, takes back only the rows the sample wrote and has
not been changed or used since (decision 21); then it can be loaded again.

### Money and values

Amounts are whole cents with a three-letter currency (USD for now). An
asset's value is its latest valuation; a new value is a new dated row, so
the history stays. A part of an asset (`parent`) held by a different
organization (an Owner `asset_links` row with units out of 10,000) counts
for that organization, and its parent counts the rest. Asset-to-asset
links are not used: `parent` says what a thing is part of.

Undo the last one with
`.\pocketbase.exe migrate down 1 --migrationsDir C:\dev\azbolt\infra\pocketbase\pb_migrations`
(stop `serve` first, then start it again with the full command above).

On the VPS the deploy does the same: it syncs `pb_migrations` and
`pb_hooks` next to PocketBase, backs up `pb_data`, and restarts the
`azbolt-chief-pb` service, which starts PocketBase with `--migrationsDir`
and `--hooksDir` (see `infra/deploy/bootstrap-vps.md`).

`chief-collections.json` and `apply-collections.py` are the older one-off
setup. They are superseded by the migrations; don't run both on one
instance.

