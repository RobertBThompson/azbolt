# Chief — Step 0 decisions

Settled by Robert on 13 November 2026. Each item says what was decided, then
what it means for the schema. These decisions hold until Robert changes them.

1. **Jot is three actions: Throw it, Sphere it, Task it.** The 14 older AI-split
   screens are retired. Throw it files the jot as a note; nothing is ever discarded.
   - _Schema:_ a jot is a note record with an optional sphere and an optional task link. There is no "discarded" state.

2. **Net worth is per organization, from its Owner shares.** The Chief (the user)
   is an organization, so "my" net worth is the Chief's organization's figure.
   Nested ownership flows through (the Chief owns 50% of an LLC, so it counts 50% of
   the LLC's net worth), and nothing is counted twice. Everything tracked can show as
   a secondary, labelled figure.
   - _Schema:_ net worth is computed, never stored. It needs ownership links with an owner organization, an owned asset or organization, a role and a share.

3. **People never own anything directly.** Every person stands behind their own
   organization (individual type), and that organization is the owner, the way an
   SSN owes taxes rather than the person.
   - _Schema:_ the owner end of an ownership link is always an organization (or an asset holding an asset), never a person. A person has one individual organization.

4. **Value lives on the asset as dated valuations; the ownership link holds only the
   share.** Example: a $400k house owned 50% by Robert's organization counts $200k for
   it, and 50% by his wife's organization counts $200k for hers.
   - _Schema:_ a `valuations` table (asset, amount, date, source); the asset's current value is the latest valuation. Links carry `share_units`, never a value.

5. **Shares default to 10,000 units per asset** (basis points, 0.01% resolution),
   shown as percentages. Recorded shares may not exceed 10,000. When they add up to
   less, the remainder shows as unknown. The ownership form asks for the percent
   held; 100% is 10,000 units, and hundredths are allowed. A sample link still
   stored as 100 units is raised to 10,000 when the sample is reloaded. Other live
   links left at 100 units stay at 1% and are not rewritten.
   - _Schema:_ `share_units` is an integer from 0 to 10,000 on the link; a per-asset `total_units` defaults to 10,000. A validation stops the sum going over the total.

6. **Every asset has an optional parent plus a value setting.** The tree can go to
   any depth. The value setting is "whole" (the default) or "sum of parts", never
   both. A lease or contract is its own asset (Contract category), linked rather than
   a part. Leave room; don't overload. Built in the sample book (batch 4): a part
   with no holder of its own is held with its parent.
   - _Schema:_ two fields on the asset: `parent` (an optional self-reference) and `value_mode` ('whole' | 'parts', default 'whole').

7. **Unknown value is never zero and never a placeholder.** An unvalued asset shows a
   bright "Needs value" tag where the amount would go and is left out of totals.
   Totals show a tappable "N without a value" that lists them.
   - _Schema:_ an asset with no valuation rows has no value; there is no default amount. Totals return the known sum plus a count of unvalued items.

8. **Task states are Now, Soon, Later and Done,** plus a separate "Waiting on…" tag
   (who or what) that works with any state. Built on the Work screens (batch 4);
   marking a task Done takes the tag off.
   - _Schema:_ `state` is an enum (now, soon, later, done); `waiting_on` is optional text or a link to a person or organization. Due date and priority stay separate fields.

9. **An accrued expense is not cash out until it is paid.** Cash, owed and profit
   show separately.
   - _Schema:_ cash entries keep their type (Cash In, Actual Expense, Accrued, Payable and so on) plus a paid date. Cash totals count only moved types; owed and profit are separate computed figures.

10. **The sphere switch is a focus, not a filter.** The focused sphere has full
    weight (built in batch 4 on the switcher and People). The Chief sets each pair of spheres' overlap to 50%, 25% or none, and the
    pair works both ways. Records in overlapping spheres show dimmer and smaller
    (opacity follows the overlap) and after the focused ones. Spheres with no overlap
    are hidden in that focus, and All Life shows everything equally. The headline total
    is the focused sphere's, with overlapping spheres' figures shown smaller beside it,
    not blended in.
    - _Schema:_ a `sphere_overlaps` table (sphere_a, sphere_b, overlap: 50 | 25), stored once per pair; a missing pair means no overlap.

11. **Separate accounts now, with friends using Chief soon.** Every record carries an
    owner account and is walled off from other accounts. Sign-in stays relaxed (you
    stay signed in) while testing. Chief stays internal: anything shared with other
    parties is pushed to CHAIM, the social and committees app. Tasks for others are
    send-outs, and replies come back through an @chief inbox, never through direct
    access. Later, decentralized inheritance hands the whole account over to chosen
    heirs; it is a takeover, not shared access.
    - _Schema:_ every collection has an `owner` relation to the account, with list and view rules scoped to it. There are no sharing tables in Chief, only outbound send-outs and an inbox.

12. **Claims are not stored in Nextcloud.** For now the user self-hosts and
    self-transfers the files. A Claim stores a storage reference {type, locator}
    (self-hosted file now, an ERC-721-style token later) plus a content hash. Don't
    tie it to a provider.
    - _Schema:_ the claim has `storage_type`, `locator` and `content_hash` (for example sha256). No file blob or provider-specific column.

13. **Amounts are in USD for now,** stored in integer cents with a currency code,
    which leaves the door open to other currencies.
    - _Schema:_ every amount column is `amount_cents` (integer) plus `currency` (ISO 4217, default 'USD').

14. **Runway is figured separately for each organization.** A household is its own
    organization (like a joint account), owned by the spouses' organizations. It is
    not a special case.
    An organization's runway counts its share of liquid money wherever it is
    held: directly, inside assets it holds, and in organizations it owns part
    of, multiplied down the Owner shares the way net worth is (decisions 2, 4
    and 6), so nothing is counted twice. Spending is counted the same way: its
    own, plus its share of what those organizations spent. Each spouse's runway
    therefore includes half the household's money and half its spending.
    - _Schema:_ there is no household table. A household is an organization with Owner links from the spouses' organizations, and runway takes an organization.

15. **Schedules follow their start date,** and a payment due on the 31st falls on
    the last day of a shorter month. This was done in batch 1.
    - _Schema:_ a schedule needs a start date, a frequency and a due day. Due dates are computed (clamped to month-end), never stored.

16. **Only people and organizations are in spheres.** Everything else finds its
    sphere through an organization. A task goes up to an endeavor, an endeavor
    belongs to one organization, and the organization says which spheres it works
    in. An asset is in the spheres of the organizations that own it. An
    organization that names no spheres of its own is in those of the organizations
    that own or control it, one step up and no further, so a sphere is never more
    than two links from what it describes. "Sphere it" keeps its name, but what
    the Chief picks is the organization a jot belongs in, and the jot carries that
    organization into the task it becomes. A new account starts with the sample
    records as its own, once.
    - _Schema:_ `organizations.spheres` is a relation to `spheres`. There is a small
      `endeavors` table (name, organization (required and fixed once made), outcome,
      state). `tasks` has `organization` (required on new tasks; older ones may be
      empty) and an `endeavor` relation. When an endeavor is set, the API refuses
      any organization other than the endeavor's, and the two are always changed
      together. `tasks.sphere` and `assets.spheres` are gone. `jots.organization`
      is new; older jots keep their `spheres` as legacy, because no organization
      can be worked out from a sphere. `users.chief_seeded` marks that an account
      has been given the sample. Migration 1794605300.

17. **An endeavor can move to another organization, and its tasks go with it.**
    A task with an endeavor is always in that endeavor's organization (decision
    16), so moving the endeavor moves every one of its tasks in the same step.
    - _Schema:_ `endeavors.organization` may change, only to another of the
      account's own organizations, never to none. `pb_hooks/chief_endeavors.pb.js`
      moves the tasks in the same save when PocketBase runs with `--hooksDir`;
      the app also moves any it has not, and reads a task's organization through
      its endeavor, so the two never disagree on screen. The task rules still
      refuse a task whose organization is not its endeavor's. Migration 1794605400.

18. **"Load sample data" is for testing on an account that already has records.**
    It asks first, adds the sample beside what is there and never deletes or
    overwrites. An organization, person or sphere with a sample name is reused
    rather than doubled. The account's own organization stays its own, so there
    is still exactly one Chief organization. A reused organization with no
    spheres is given the sample's, which is the only thing filled in on an
    existing record. Organizations that are already linked are not linked again.
    It happens once per account, as does the automatic first-visit sample.
    - _Schema:_ `users.chief_seeded` is set either way, even if loading fails part
      way, so a retry can never double it. `users.chief_sample` (JSON) lists every
      row written by collection, plus the organizations whose spheres were filled.

19. **Jots have no spheres.** "Sphere it" picks the organization a jot belongs in
    (decision 16), plus who and what it is about. A jot is thrown (in All life,
    waiting in the Sphere it queue), sphered (it has an organization; it waits in
    Task it) or tasked (it became a task, and is kept with a link to it, so the
    words are never lost). An older jot marked sphered with no organization is
    back in the queue.
    - _Schema:_ `jots.spheres` is removed; `jots.people` and `jots.assets` are
      relations to the account's own records. The task a jot became is
      `result_type` = 'task' plus `result_id`.

20. **Progress is counted, not typed.** An endeavor's progress is its milestones
    done out of all of them, or, with no milestones, its tasks done out of all of
    them. Its next action is its first open task (Now before Soon before Later,
    high priority first), or else its first open milestone. The Structure screens
    are reporting links: someone reports to a person in the Directory, or to
    words such as "The board", as a role, since a date. Cash lines can repeat
    Monthly, Quarterly or Yearly, landing only in their own months.
    - _Schema:_ `milestones` (endeavor, deleted with it; title; done; due; sort)
      and `reporting` (who, fixed; reports_to or reports_to_text; as;
      organization; since; ended). Nobody can report to themselves.
      `cash_entries.frequency` is Once, Monthly, Quarterly or Yearly.

21. **"Remove sample data" takes back only what the sample wrote.** It asks
    first. It deletes rows listed in `users.chief_sample`, never one the Chief
    made or one that was there before the sample (a reused organization or
    person was not written by it, so it stays). Two kinds of sample row are kept
    and counted on the result screen, because removing them would take the
    Chief's work with them:
    - one the Chief has changed since the sample finished loading (its
      `updated` is later than the marker's `done`);
    - one still pointed at by a record that stays (the Chief's own task in a
      sample endeavor keeps that endeavor and its organization). A kept asset
      keeps its values, claims and holder links, and a kept endeavor keeps its
      milestones, so nothing kept is left half there.

    Kept rows are the Chief's from then on. Loading the sample again uses a
    kept row instead of writing a second one with the same name (in the same
    organization, for tasks, endeavors, cash and liabilities). A kept asset
    keeps its own values and links, and gets no second sample value. A reused
    row is never listed as written by the new load, so removing again never
    takes it. Spheres the sample filled in on the
    Chief's own organizations go back to none, unless they have been changed
    since. Afterwards the sample can be loaded again. The automatic first-visit
    sample does not come back. If the sample's own Chief organization is
    removed, the screens fall back as they do with no Chief organization.
    - _Schema:_ no change. `users.chief_seeded` goes back to false, and
      `users.chief_sample` keeps only `{ removed, kept }`, which is what lets
      Load run again but stops the first-visit sample. `kept` lists the kept
      row ids by collection, carried forward across loads and removals.

22. **The Dash is the account's own.** Signed in, every figure on the home
    screen's Dash comes from the account's records through the same rules the
    Records and Work screens use, so the two can never disagree:
    - known net worth beside everything tracked, and how many assets have no
      value (they are not counted);
    - cash in, out and net this month, what is owed, and the next payment due;
    - runway for each organization: the liquid assets it holds over its
      average spending across the last three whole months, shortest first;
    - tasks Now, Soon and waiting on someone;
    - jots waiting to be sphered.

    A sphere focus filters the tasks and the runway rows, and shows the assets
    in focus beside overlaps. Net worth is always the whole figure, because a
    net worth for part of a life is not a number. Signed out, the Dash shows the
    sample. Placement history and Unfiled jots list the account's own jots, and
    an endeavor's People and Assets tabs show who its tasks are with and what
    its organization holds. The Review and Rules screens stay as samples until
    the model's proposals have records of their own.

23. **Outgoing notifications: the choices are made; nothing is built yet.**
    The design is in [chief-notifications-plan.md](chief-notifications-plan.md).
    It follows decision 11: Chief stays internal, and replies come back through
    the @chief inbox.
    - **Channels:** email first. CHAIM comes once its API is ready, push later,
      and SMS last.
    - **Sending:** the Chief presses Send on every send-out. Nothing is sent
      automatically.
    - **Replies:** a reply comes into the @chief inbox as a jot linked to the
      send-out. The Chief confirms before a task is marked done.
    - **Reports:** they go out as snapshots only, never as live links into
      Chief.
    - **Timing:** messages to the same person within an hour are combined into
      one. Anything due between 8pm and 8am in the recipient's local time is held
      until morning.
    - _Schema:_ none yet. The plan sketches an `outbox` collection and an
      `opt_outs` collection, to be built in their own wave.

24. **Any sphere can be deleted, the usual seven included.** The switcher lists
    the Chief's spheres under "Delete a sphere". The delete screen first says
    what uses it: how many people and organizations are in it, and how many
    overlaps it has. An unused sphere goes after one confirm. For a used one,
    confirming takes it off those people and organizations, removes its
    overlaps, then deletes the sphere. The people and organizations stay, in
    their other spheres or in none. A focus on the deleted sphere goes back to
    All life.
    - _Schema:_ no change. Overlaps already cascade with their spheres. People
      and organizations list spheres in non-required relations, so PocketBase
      also drops the id itself if a sphere is deleted another way. Chief
      clears them first anyway, so it can count what changed.

25. **An asset's owners can't hold more than 100% between them, enforced by the
    database.** A pb_hooks hook checks every create and update of an asset's
    Owner link through the API. It refuses the save if the open Owner links on
    that asset would add up to more than 10,000 units, and says how much is
    left. A link with an `ended` date no longer counts, so a sale or transfer
    frees its share. Manager and Guarantor links hold no units. The app checks
    the same rule before saving (decision 5), so the hook is the backstop.
    - _Schema:_ no migration. The hook is
      `infra/pocketbase/pb_hooks/chief_shares.pb.js`. It runs when PocketBase is
      started with `--hooksDir`, and needs a restart to load. Shares between
      organizations (org_links) are not limited yet.

26. **The other apps' dev servers start from `scripts/dev-others.ps1`.** Chaim,
    LIP, Peace and Tithe (ports 7172–7175) each run in their own process,
    started through WMI so they don't belong to the window or tool that ran the
    script. Each logs to `%TEMP%\azb_b_dev_<app>.log`. Before this, they ran
    under one `turbo run dev` started from an automation shell. Its Windows job
    object kills every process in it when that shell closes, which is why they
    kept stopping with nothing in the log. Chief (7171) still runs from the
    Chief's own terminal with `pnpm dev:host`. The script also takes `-Status`,
    `-Stop` and `-Only <app>`.

27. **Ownership links save live: an organization's link to an asset.** Add
    ownership link, when signed in, records which organization owns, manages
    or guarantees which asset, the share as a percent (kept as units of
    10,000, Owners only), and optional start and end dates. Its edit screen
    changes the role, share and start date, and can end the link on a day
    (today if blank). An ended link stays in the database as history but is
    left out of the book: it holds nothing from then on, so its share is free
    for others, the same as the 100% hook counts it (decision 25). The app
    checks the 100% limit first; when the server refuses anyway, its own
    sentence is shown. Signed out, the screens are the sample and say so.
    - _Not live yet:_ links between two organizations (org_links) and an
      asset owned by an asset. Those choices only show signed out.
    - _Was a gap, fixed by decision 29:_ an ended link used to block a new
      one with the same organization, asset and role.
    - _Schema:_ no migration; asset_links already had `started` and `ended`.

28. **Chief suggests where a jot goes, from the user's own rules and the names
    on file. No AI.** A rule is "a jot that says <keyword> goes to <an
    organization>", and optionally these people and assets. The user makes
    it: on Placement rules, or from a jot on Sphere it ("Make a rule from this
    jot"). Chief also suggests any organization, person or asset whose name
    the jot says. A person's first name counts too, when no one else on file
    shares it. Matching is whole words in any case, so "Al" doesn't match
    "also". Rules come before names, and only one organization is offered,
    and none once the jot has one. Nothing is attached on its own. On Sphere
    it, Chief suggests shows first: "Add" puts the suggestion into the picks,
    saved with them, and "Not this" declines it. Placement review lists the
    suggestions for every jot not yet tasked, to accept or decline in bulk.
    What the user decided is kept, so a declined suggestion isn't offered
    again for that jot, and an accepted one from a rule counts as a use of
    that rule. Suggestions not decided yet aren't stored. They're worked out
    each time, so they follow the records as they change. Rules can be
    changed, turned off or deleted, one at a time or all at once. What was
    accepted from a rule stays on the jot either way.
    - _Schema:_ `1794605500_chief_wave5.js` adds `jot_rules` and
      `jot_suggestions` (see the PocketBase README). Every relation in them
      must be the owner's own. A user's rule keeps any sample record it points
      at when the sample is removed (decision 21). A decision goes with its jot.
    - _Signed out:_ the review and rules screens show the design
      placeholders, as before.

29. **Every ownership link has its own id, and an ended link doesn't block a
    new one.**
    - _Ids:_ a stored link (asset_links or org_links) is opened by its row id.
      A sample link is opened by its two ends, as before. When the same two
      ends are joined twice, for example as Owner and as Manager, the later
      one also carries its role in its id ("acme-till-manager"). Before
      this, both opened the first, and so did their edit screens.
    - _Ended links:_ asset_links is now unique on (organization, asset, role)
      among open links only (`ended` blank). After a link ends, the same
      organization can be given the same role on that asset again with a new
      link. The ended one stays beside it as history. Two open links with the
      same organization, asset and role are still refused ("That is already
      recorded."). This was chosen over reopening the ended link, because
      reopening would overwrite the dates and share of the earlier period.
    - _Schema:_ `1794605600_chief_wave6.js` changes only that index. Undoing
      it restores the old index and has to delete the older ended duplicates
      to do so. Of each set, it keeps the open link, or else the newest.

30. **Why the dev servers stop: Shut down signs you out.** On Workhorse,
    Windows Fast Startup is on, so Start → Shut down logs the session off
    before it hibernates. Every program started in that session is gone when
    you sign back in: Chief on 7171, PocketBase on 8091, and Chaim, LIP, Peace
    and Tithe on 7172–7175. That is what happened on 14 November at 6:40 PM.
    The servers started by `scripts/dev-others.ps1` were not dying on their
    own. They are no longer tied to the tool that started them (decision
    26). To start the four again automatically at sign-in, run the script
    once with `-InstallStartup`. That puts `azbolt_B dev servers.cmd` in
    your Startup folder, and `-RemoveStartup` takes it out. Nothing is
    installed until you run it. Chief and PocketBase are still started by
    hand, since you run them in your own terminals.
    - _Also fixed:_ the script ran `pnpm run dev -- --host`. pnpm passed the
      `--` on to vite, which then ignored `--host` and listened on `::1`
      only. The apps answered at `localhost` but not at `127.0.0.1` or from
      the network, which looked like they were down. The script now runs
      `pnpm run dev --host`.
    - _Later the same night_ they stopped again with no shutdown, sleep or
      error. The likely cause is their minimised console windows on the
      taskbar being closed. They now start with no window at all. When vite
      ends by itself, the last line of its log says so
      (`[dev-others] exited … code …`). A log that just stops means it was
      ended from outside. Use `-Stop` to stop them.

31. **Links between organizations save live, with the same 100% limit, and a
    future end date counts until that day.**
    - _Organization links:_ signed in, Add ownership link lets the owner (an
      organization) hold another organization as well as an asset. Its edit
      screen changes the role, share and dates, or ends it on a day, the same
      as an asset link (decision 27). The owners of one organization can't
      hold more than 100% between them. The app checks first, and the
      `chief_shares` hook refuses it on the server with its own sentence, as
      for assets (decision 25). An organization can't hold itself. A chain
      that comes back round (A holds B, B holds A, or longer) is refused
      (decision 35).
    - _End dates:_ a link counts while it has no end date or its end date is
      still to come. From that day on it is history and holds nothing. This
      applies to both kinds of link, in the app (the book and every figure
      built on it) and in the hook. Before this, any end date hid the link at
      once. The edit screen now shows and keeps the end date, so saving a
      link no longer clears one that was set.
    - _Uniqueness:_ the open-only index on asset_links (decision 29) treats
      a link with any end date as not open. An organization can therefore be
      given the same role on an asset while its old link is still running out.
      The 100% limit still counts both until the old one ends. org_links has
      no unique index.
    - _Schema:_ no migration. The hook is now `pb_hooks/chief_shares.pb.js`
      plus `pb_hooks/chief_shares_lib.js`, which holds the one check that
      both collections share. A restart with `--hooksDir` loads them.

32. **Money is a fixed asset category, and Chief is the budget side, not a
    ledger.** Bank accounts, savings, brokerage cash and crypto wallets are
    assets in a system category called Money. The category cannot be deleted
    or renamed. An optional kind (bank, savings, brokerage, crypto wallet,
    cash) and an optional review cadence (daily, weekly, monthly) sit on the
    asset. A money asset's value is its latest balance, entered as a dated
    valuation and labelled "Update balance" in the Money section. The
    freshness of that balance follows the cadence: "balance is N days old"
    or "due for update". Everyday transactions are not tracked here — that
    work belongs to banks, blockchains, and a future Chief Accounting app.
    What is tracked is a payment with a kind (loan payment, bill, insurance,
    upkeep, or income), the money account it is paid from or lands in, and
    what it is for (decision 33). Credit cards and loans stay liabilities. Cash
    entries keep older untied rows; the UI does not add new ones. Net worth
    uses the latest balances (valuations) and does not also add the payments.
    Runway uses those liquid money balances over the projected monthly net
    flow (tied income minus tied payments, plus liability schedules not
    already represented as a payment). If income covers the payments, runway
    is open (no month figure), and nothing is counted twice.
    - _Schema:_ wave 7 (`1794605700_chief_wave7.js`) adds `money_kind` and
      `review_cadence` on assets, and optional `asset` and `from_account`
      relations on `cash_entries`. Wave 8 (`1794605800_chief_wave8.js`) adds
      `payment_kind`, `payee_org`, `to_account` and `covered_asset` on
      `cash_entries`, Receipt on `claims.kind`, and the `asset_categories`
      collection. A restart of 8091 with `--migrationsDir` applies them.

33. **Every payment answers FROM, KIND and FOR, and income is first-class.**
    A payment is paid from a required money account (or, for income, lands in
    one). Its kind is Loan payment (tied to a liability), Bill (tied to a
    payee organization, optionally to an asset such as the house), Insurance
    (tied to a non-physical policy asset, optionally to what it covers),
    Upkeep (tied to a physical asset), or Coming in (income: a source
    organization, into a money account, amount and frequency). The account
    page shows the balance at the top, then "Paid from here" grouped into
    Loans, Bills, Insurance and Upkeep with monthly totals, then "Coming in"
    with a monthly total, then the net monthly flow. The Money main page lists
    every account with its balance, how fresh that balance is, and its net
    monthly flow. `org` on a cash entry stays the owning budget organization;
    the payee or source is `payee_org`. Outgoing uses `from_account`; income
    uses `to_account`.
    - _Schema:_ the wave 8 fields listed under decision 32.

34. **A receipt is a claim, and ownership on the asset and on its claim are
    the same thing.** The claim is the proof ("I have a receipt, so I'm the
    owner"). Receipt is a claim kind alongside title, agreement and the rest.
    Adding a receipt does not create a second, separate owner.
    - _Schema:_ wave 8 adds `Receipt` to `claims.kind`.

35. **An organization cannot close an ownership loop.** Only open Owner
    links form a chain, including a link whose end date is still to come
    (decision 31). From its end date on, a link is out of the chain. An
    organization holding itself is refused for any role. A loop of two or
    more (A holds B, B holds A, or a longer chain) is refused for Owner
    links, in the add and edit forms and in the `chief_shares` hook. The
    message names the organizations, for example "This would close a loop:
    Household → Acme → Household." Manager, Guarantor and Member links do
    not form a loop. Editing an existing open Owner link does not count
    that same link against itself, so saving it again is allowed. Changing
    a Manager to an Owner, or clearing a past end date, can create a loop
    and is refused the same way. The Work calendar is built from the
    account's own dates (tasks, milestones, tied payments and income,
    uncovered liability schedules, and money-account balance reviews), not
    from sample appointments. External calendar sync is not built.
    - _Schema:_ no migration. The hook in `chief_shares_lib.js` gained the
      loop check; a restart with `--hooksDir` loads it.

36. **Assets use the same Now / Soon / Later / Done stages as tasks.** Now
    assets are the focus. Soon assets are next. Later assets are on the back
    burner: they still exist, but they are out of focus. Done assets are no
    longer assets; they stay as a record of what was held. Totals, net worth
    and the usual lists use only assets that are still held (not Done, and
    not marked let-go). Existing assets default to Now. A let-go record is
    treated as Done. The sample book uses a mix of all four stages. The
    stage can be changed on the asset page and on its forms, with the same
    Now / Soon / Later / Done control as a task. Setting a stage records
    the day it changed, so the Asset board can show it as activity.
    - _Schema:_ wave 9 (`1794605900_chief_wave9.js`) adds `stage` and
      `stage_set` on assets.

37. **Creating a sphere also creates a "Build <Sphere>" endeavor.** The
    endeavor is the default goal for that sphere's work: when Sphere A is
    created, an endeavor named "Build A" is created with it. It is
    editable and deletable; Chief does not recreate it if the user has
    already deleted or renamed the one tied to that sphere. Endeavors
    belong to an organization (decision 16). The endeavor is attached to
    the Chief's own organization, or if none is marked yet, to the first
    organization the account has. If that organization does not yet include
    the new sphere, the sphere is added to it so Action can focus the work.
    If no organization exists when the sphere is created (for example the
    starter spheres during onboarding), the endeavors are created later,
    when the Chief organization is created or first marked. A `sphere`
    relation on the endeavor remembers which sphere it was created for,
    even if the name is later changed. The same thing is done from the
    app's create paths and from a PocketBase hook, so it still happens if
    another client creates the sphere. New accounts and the sample book
    get a Build endeavor for each of their spheres.
    - _Schema:_ wave 9 adds optional `sphere` on endeavors. The hook is
      `pb_hooks/chief_foundations.pb.js` (with `chief_foundations_lib.js`).
      A restart of 8091 with `--migrationsDir` and `--hooksDir` loads them.

38. **Every account keeps at least one Money account.** Money is already a
    fixed, undeletable category (decision 32). On top of that, every
    account has at least one Money asset that cannot be deleted or moved
    to Done while it is the last one still held. New accounts get a
    starter asset named "Main account" (category Money, stage Now),
    created with the Chief organization the same way the Build endeavors
    are. The sample book already has Money accounts, so it does not add
    another. Deleting the last remaining Money account, or marking it
    Done, is refused in the hook and in the UI with the message "You
    need to keep at least one Money account." Further Money accounts can
    be added and deleted as usual.
    - _Schema:_ no new field. The same `chief_foundations` hook enforces
      the last-account rule on delete and update.

39. **The Asset menu is a status-and-activity board, not four doors.**
    Opening Asset no longer shows the Assets / Money / Ownership /
    Activity tabs. Within the selected sphere, and with Now assets as
    the default, the page opens with the Value, Owed and Equity strip,
    then a focus switch for the questions the Chief is actually asking:
    What's changing (recent status events: valuations, balance updates,
    loans added or paid down, ownership changes, stage changes); What
    moved it (completed tasks and activity tied to those assets); What
    to work on (open tasks tied to the assets, ranked by impact and then
    by the asset's equity); Priorities (Now / Soon / Later, with their
    linked tasks; Done is reachable here as a record); Quick wins vs
    big wins (open asset tasks split into low-effort and high-impact);
    and The assets (the Now assets grouped by category, with ownership
    and organization ties, so the Chief can plan how to build them and
    the organizations attached). Soon, Later and Done can be selected as
    a secondary stage filter, the same shape as Action. Money, Ownership
    and the full activity list stay reachable from these views and from
    the asset detail pages, so nothing becomes a dead end.
    - _Schema:_ none beyond the wave 9 fields that feed the board.

40. **A task may have an optional effort, an optional impact, and an
    optional asset.** Effort and impact are low, medium or high, and
    default to blank. They are how Quick wins (low effort) and big wins
    (high impact) are split; a task with neither sits in an unrated
    group until the Chief fills them in. The optional asset is how a
    task is tied to a particular asset; tasks are also treated as tied
    when they belong to an endeavor the asset lists. "What to work on"
    ranks open tied tasks by impact (high first), then by the linked
    asset's equity, then by due date.
    - _Schema:_ wave 9 adds optional `effort`, `impact` and `asset` on
      tasks.

41. **Asset activity is derived from records Chief already keeps.** There
    is no separate event log. The board reads dated valuations (including
    money-account balance updates), cash entries tied to an asset or a
    liability, liabilities against an asset, ownership links (including
    ones that have ended), stage changes from `stage_set`, and the
    existing sample timeline events. Completed tasks tied to an asset
    (decision 40) are what "moved it."
    - _Schema:_ none beyond `stage_set` in wave 9.

## Future items

Not decided yet, and not built. Each needs its own design before any code.

- **Outgoing notifications** (choices made in decision 23, not built). Telling other people when something concerns
  them: a task assigned to someone else, or a report going out. How they are
  sent, to whom, and how often still need design. Replies coming back are
  already settled: they arrive through the @chief inbox (decision 11), never
  through direct access to Chief. A design proposal with the choices still to make is in
  [chief-notifications-plan.md](chief-notifications-plan.md).
