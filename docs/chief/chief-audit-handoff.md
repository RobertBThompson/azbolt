# Chief PWA audit and design handoff

The design priority is to make related rows read as a group and make individual rows easier to scan. Start with Action and Asset. The workspace already has shared group surfaces and tinted headers, so build on those changes.

## Action

In the signed-in desktop audit at 1440px, three task cards measured about 866 × 101–102px each. The task title and metadata were at the upper left while the stage picker was at the lower right. This left a large blank area inside each card.

- In [the Action route](../../apps/chief/src/routes/work/+page.svelte), use actual section headings for Now, Soon, Later, and the optional Done group. Keep the existing ordering, stage counts, waiting filter, and Show done toggle.
- In [StageCard](../../apps/chief/src/lib/kit/StageCard.svelte), bring the stage picker up beside the title on desktop, with metadata directly below the title. Use thin dividers within groups and more space between groups. Let text and expanded stage choices wrap on phones.
- Check keyboard focus, stage changes, and the expanded picker. StageCard is shared with Endeavors and Asset, so verify those callers before changing its defaults.

## Asset

The Money panel gave related accounts a clear boundary. At a 390px viewport, two text elements in the signed-in Asset list were clipped inside their rows.

- In [the Asset route](../../apps/chief/src/routes/records/+page.svelte), use the Money panel’s edge, tinted heading, and row dividers as the model for other named asset groups. Preserve Money’s green treatment and the current behavior for ungrouped assets.
- Give the value its own line or column. Keep owner and category readable through wrapping. Check long titles, long owner names, zero values, and assets without a value.
- Verify at 390px and 1440px with populated data. In the signed-in audit, none of the seven primary destinations showed page-wide horizontal overflow at 390px.

## Additional findings

- **People.** Repeated communication buttons and Add associate controls take up much of a phone screen. Group secondary actions behind one labeled control so the list is easier to scan.
- **Navigation.** Game has a primary navigation slot but leads to a signed-in “Not built yet” screen. Move it to Menu until the simulator is usable.
- **Live saves.** The audit task was created, renamed, and completed. Both the updated title and Done status survived reload. Create and edit took roughly 0.8 and 0.5 seconds in single observations. Many writes still trigger a [full refresh of 22 collections](../../apps/chief/src/lib/pb.js); measure with a larger dataset before prioritizing a change.
- **Build and PWA.** All 386 tests passed and Svelte reported zero errors or warnings. Two local production builds failed while opening `.svelte-kit/output/client/_app/version.json`. The deployed site loaded and exposed its manifest link. Installation, worker updates, cold offline launch, reconnect, and cross-account isolation remain unverified.

## Audit task

The record was titled **QA audit test — edited and verified** and was confirmed as Done after reload. Look under **Action → Tasks → Show done** using the same account and **All spheres**. Clear the waiting-only filter if active. The user reported that the record was not visible afterward, so its current visibility is unconfirmed.
