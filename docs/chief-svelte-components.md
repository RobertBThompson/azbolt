# Chief Svelte component reference

A complete inventory of every Svelte component used by Chief, taken from the source in `C:\dev\azbolt_B` on 3 December 2026 (America/Denver). The tree was at commit `8e5ac7a` (`feature/chief-layers-audits`), which is the same content already merged to `main`.

This document describes **45 reusable components** (40 under `apps/chief/src/lib`, plus 5 route-local components) and, more briefly, **112 route files** (110 `+page.svelte`, one root `+layout.svelte`, one root `+error.svelte`). Chief does not import anything from `packages/ui`; those four shared components are listed at the end so they are not mistaken for part of the app.

Props, callbacks, bindable fields, and snippets are copied from each file's `$props()` and its JSDoc `@type`. Nothing here is invented. Where a file has no `$props()`, it has no props.

---

## Contents

1. [Conventions](#conventions)
2. [Layout and nav](#layout-and-nav)
3. [Forms and inputs](#forms-and-inputs)
4. [Records, people, and organizations](#records-people-and-organizations)
5. [Assets and money](#assets-and-money)
6. [Tasks and endeavors](#tasks-and-endeavors)
7. [Jots and spheres](#jots-and-spheres)
8. [Import](#import)
9. [Feedback and status](#feedback-and-status)
10. [Prototype and NotBuilt](#prototype-and-notbuilt)
11. [Route files](#route-files)
12. [Shared `packages/ui` (unused by Chief)](#shared-packagesui-unused-by-chief)
13. [Unused components and overlaps](#unused-components-and-overlaps)

---

## Conventions

Chief is SvelteKit 2 with **Svelte 5 runes**. Components declare inputs with `let { … } = $props()`, almost always preceded by a JSDoc `@type {{ … }}` so types stay visible without a TypeScript file. Local state is `$state`, computed values are `$derived`, and side effects are `$effect`. Two-way values use `$bindable(default)` (written `bind:value={…}` at the call site). The app does not use `export let` or `createEventDispatcher`. Events are ordinary callback props: `onclick`, `ondone`, `onpick`, `onconfirm`, `onseed`, `onunlink`.

Children are Svelte 5 **snippets**. A component that wraps content takes a `children` prop typed as `import('svelte').Snippet` and renders it with `{@render children()}`. There are no slots.

Styling is **scoped `<style>` in each component**, driven by CSS custom properties rather than a utility framework. Color is a *tone* — “what is this screen asking of you,” not “which section is this.” The keys are `neutral`, `cool`, `ai`, `warm`, `alert`, and `brand`, defined in `apps/chief/src/lib/kit/tone.js` and resolved against tokens in `packages/config/tokens.css`. Unknown tone keys fall back to `neutral`. Figures on `Stats` tiles are colored by meaning (`signTone` / `lossTone`: good, bad, or empty for neutral), never by the tile’s position. Layout tokens used everywhere include `--on-field`, `--ink`, `--tap-min` (minimum tap height), `--r-md` / `--r-sm` (radii), `--font-display`, `--font-label`, and the glass/smoke surfaces (`--glass`, `--smoke`).

Reusable UI lives in `apps/chief/src/lib/kit` and is re-exported from `apps/chief/src/lib/kit/index.js` as `$lib/kit`. The kit is **app-local** on purpose: the file notes that if a second app adopted it, the folder should move to `packages/ui` rather than be copied. `NotBuilt.svelte` sits in the kit folder but is **not** re-exported from the barrel; the root layout imports it by path. The chrome around every screen lives in `apps/chief/src/lib/shell`.

Record reads and writes go through `$lib/live.js` helpers (and the `work` / `status` / `shell` stores in `$lib/state.svelte.js`), not through ad-hoc PocketBase calls inside presentational kit pieces. Kit components are presentational. Forms that save (`SphereIt`, `TaskIt`, `Holdings`, `Effect`, `AssetHomeRow`, `ImportSection`) are the ones that talk to the backend.

In the lists below: **required** means the JSDoc marks the field as required and there is no default (the caller must pass it). A JSDoc-optional field with no default (for example `ondone?`) may be omitted and is then `undefined`. **Bindable** means the parent can `bind:` the prop. **Callback** means a function prop.

---

## Layout and nav

### Screen

- **Path:** `apps/chief/src/lib/shell/Screen.svelte`
- **Purpose:** The frame around almost every Chief screen: sunrise field, sphere bar, optional bottom nav, and a place for the page’s content.
- **Props:**
  - `search` (`boolean`, default `false`) — when true, the bar may show a search icon. The icon is still hidden on live records, because Search is a prototype.
  - `back` (`string | null`, default `null`) — if set, the bar shows a back control to this href.
  - `backLabel` (`string`, default `''`) — accessible name for the back control; falls back to “Back”.
  - `nav` (`boolean`, default `true`) — when false, the bottom nav is omitted (sign-in, NotBuilt, BackendProblem, and similar).
  - `horizon` (`boolean`, default `false`) — Home sets this so the masthead draws the sunrise ridges; other screens get the field and glow only.
  - `children` (snippet, required) — the page body.
- **Callbacks / events / bindable / snippets:** snippet `children` only. No callback props, nothing bindable.
- **Behavior:** Ensures every screen has exactly one `h1`. If the page doesn’t render one, it inserts a screen-reader-only heading taken from `document.title` (with “· Chief” stripped) and watches the main element with a `MutationObserver` so a late-arriving heading replaces it instead of doubling up. Renders `SphereBar` and, when `nav` is true, `BottomNav`.
- Used in **113 files** (routes throughout Chief, and 2 library file(s)). Also used by `apps/chief/src/lib/kit/NotBuilt.svelte`, `apps/chief/src/lib/shell/BackendProblem.svelte`.

### SphereBar

- **Path:** `apps/chief/src/lib/shell/SphereBar.svelte`
- **Purpose:** The top bar: colored sphere band, current sphere name (or “All spheres”), optional back and search, and the account menu.
- **Props:**
  - `search` (`boolean`, default `false`)
  - `back` (`string | null`, default `null`)
  - `backLabel` (`string`, default `''`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Reads `shell.sphere` and `status` from `$lib/state.svelte.js`. The name always shows the current sphere (`sphereOf`) or the “all” sphere’s name — it is never hidden. The colored band uses that sphere’s swatch. Search is offered only when `search` is true **and** `status.source !== 'live'`. The sphere name links to `/sphere/switch`; the avatar links to `/menu`.
- Used in: `apps/chief/src/lib/shell/Screen.svelte`.

### BottomNav

- **Path:** `apps/chief/src/lib/shell/BottomNav.svelte`
- **Purpose:** The curved primary navigation at the bottom of most screens.
- **Props:** none.
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Four primary tabs, hard-coded: Sphere (`/sphere`), Action (`/work`), People (`/people`), Asset (`/records`), plus a Home mark in the center (`/`). Notes (`/notes`) is always a shortcut. Documents (`/documents`) is added only when `status.source` is not `'live'`, because it is a prototype. Sphere stays current on `/notes` and `/documents` as well as `/sphere…`. Active state is derived from `$page.url.pathname`.
- Used in: `apps/chief/src/lib/shell/Screen.svelte`.

### LensSwitch

- **Path:** `apps/chief/src/lib/shell/LensSwitch.svelte`
- **Purpose:** A two-way (or short) lens switch at the top of a branch, built from real links rather than a toggle.
- **Props:**
  - `label` (`string`, required) — accessible name for the group.
  - `items` (`{ label: string, href: string, icon: string }[]`, required)
  - `at` (`string`, required) — the href of the current lens; that item gets `aria-current="page"`.
- **Callbacks / events / bindable / snippets:** none. Navigation is the `href` on each item.
- **Behavior:** No local state, so it cannot drift out of sync with the route. Middle-click works because each choice is an anchor. Icons come from `Icon`.
- Used in: `apps/chief/src/routes/documents/+page.svelte`; `apps/chief/src/routes/notes/+page.svelte`; `apps/chief/src/routes/organizations/+page.svelte`; `apps/chief/src/routes/people/+page.svelte`; `apps/chief/src/routes/records/money/liabilities/+page.svelte`; `apps/chief/src/routes/records/money/payments/+page.svelte`; `apps/chief/src/routes/work/+page.svelte`; `apps/chief/src/routes/work/endeavors/+page.svelte`; `apps/chief/src/routes/work/rules/+page.svelte`.

### PageHead

- **Path:** `apps/chief/src/lib/kit/PageHead.svelte`
- **Purpose:** The standard page title block: optional eyebrow, a real `h1`, and optional supporting line.
- **Props:**
  - `title` (`string`, required)
  - `eyebrow` (`string`, default `''`)
  - `meta` (`string`, default `''`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational. Because it renders an `h1`, `Screen` will not invent a second one.
- Used in **22 files** (routes throughout Chief).

### SectionHead

- **Path:** `apps/chief/src/lib/kit/SectionHead.svelte`
- **Purpose:** A section label, optionally with a count, in default or large size.
- **Props:**
  - `label` (`string`, required)
  - `count` (`number | null`, default `null`) — omitted when null.
  - `t` (`string`, default `'neutral'`) — tone key.
  - `size` (`'default' | 'large'`, default `'default'`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational.
- Used in **24 files** (routes throughout Chief, and 1 library file(s)). Also used by `apps/chief/src/lib/asset/AttributeFields.svelte`.

### Hero

- **Path:** `apps/chief/src/lib/kit/Hero.svelte`
- **Purpose:** A centred, large-type orientation block for screens that are “one idea, at most two controls.”
- **Props:**
  - `title` (`string`, required)
  - `meta` (`string`, default `''`)
  - `t` (`string`, default `'neutral'`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational. Overlaps in role with `PageHead`, but is centred and larger; used on a few landing/empty screens, not as the everyday title.
- Used in: `apps/chief/src/routes/jot/+page.svelte`; `apps/chief/src/routes/records/assets/+page.svelte`; `apps/chief/src/routes/work/endeavors/+page.svelte`.

---

## Forms and inputs

### Field

- **Path:** `apps/chief/src/lib/kit/Field.svelte`
- **Purpose:** A labelled text input (or textarea) used throughout Chief’s forms.
- **Props:**
  - `label` (`string`, required)
  - `placeholder` (`string`, default `''`)
  - `value` (`string`, default `''`, **bindable**)
  - `type` (`'text' | 'email' | 'password' | 'tel' | 'url' | 'date' | 'money' | 'percent'`, default `'text'`)
  - `autocomplete` (`AutoFill | null`, default `null`)
  - `required` (`boolean`, default `false`)
  - `disabled` (`boolean`, default `false`)
  - `lines` (`number`, default `1`) — when greater than 1, renders a textarea and ignores `type`.
  - `hint` (`string`, default `''`)
- **Callbacks / events / bindable / snippets:** `value` is bindable. No callback props, no snippet.
- **Behavior:** Each `type` is a separate branch because Svelte cannot bind `type` dynamically alongside `bind:value`. `money` and `percent` are text inputs with `inputmode="decimal"` and a visible unit. Password, email, and date use the matching native types; other listed types fall through to a generic `<input {type}>`.
- Used in **46 files** (routes throughout Chief, and 2 library file(s)). Also used by `apps/chief/src/lib/TaskIt.svelte`, `apps/chief/src/lib/asset/AttributeFields.svelte`.

### Select

- **Path:** `apps/chief/src/lib/kit/Select.svelte`
- **Purpose:** A labelled native `<select>` with a placeholder option.
- **Props:**
  - `label` (`string`, required)
  - `options` (`(string | { value: string, label: string })[]`, required) — a plain string is both value and label.
  - `value` (`string`, default `''`, **bindable**)
  - `placeholder` (`string`, default `'Choose'`)
  - `required` (`boolean`, default `false`)
- **Callbacks / events / bindable / snippets:** `value` is bindable.
- **Behavior:** Presentational wrapper around a native select.
- Used in **23 files** (routes throughout Chief, and 2 library file(s)). Also used by `apps/chief/src/lib/TaskIt.svelte`, `apps/chief/src/lib/asset/AttributeFields.svelte`.

### Btn

- **Path:** `apps/chief/src/lib/kit/Btn.svelte`
- **Purpose:** Chief’s standard button, or a button-styled link when `href` is set.
- **Props:**
  - `label` (`string`, required) — the visible words. There is no children snippet.
  - `primary` (`boolean`, default `true`)
  - `t` (`string`, default `'neutral'`) — tone key.
  - `href` (`string | null`, default `null`) — if set, the control is an `<a>`, not a `<button>`.
  - `onclick` (`(() => void) | null`, default `null`, callback) — used only on the button branches.
  - `type` (`'button' | 'submit'`, default `'button'`) — used only when there is no `href`.
  - `disabled` (`boolean`, default `false`) — used only when there is no `href`.
- **Callbacks / events / bindable / snippets:** `onclick` is a callback. Nothing bindable. When `href` is set, `onclick`, `type`, and `disabled` are ignored.
- **Behavior:** Presentational. Primary and tone only change the look.
- Used in **104 files** (routes throughout Chief, and 5 library file(s)). Also used by `apps/chief/src/lib/SphereIt.svelte`, `apps/chief/src/lib/TaskIt.svelte`, `apps/chief/src/lib/kit/ConfirmDelete.svelte`, `apps/chief/src/lib/kit/NotBuilt.svelte`, `apps/chief/src/lib/shell/BackendProblem.svelte`.

### Seg

- **Path:** `apps/chief/src/lib/kit/Seg.svelte`
- **Purpose:** Two mutually exclusive choices, both visible, as a compact segmented control.
- **Props:**
  - `a` (`string`, required) — label of the first choice (index 0).
  - `b` (`string`, required) — label of the second (index 1).
  - `active` (`number`, default `0`, **bindable**) — `0` or `1`.
  - `t` (`string`, default `'neutral'`)
  - `onpick` (`((i: number) => void) | null`, default `null`, callback) — also called when a side is picked.
- **Callbacks / events / bindable / snippets:** bindable `active`, optional `onpick`.
- **Behavior:** Clicking a side writes `active` and then calls `onpick` if provided. Role is `group`, not a tab list.
- Used in: `apps/chief/src/lib/asset/AttributeFields.svelte`; `apps/chief/src/routes/jot/+page.svelte`; `apps/chief/src/routes/onboarding/focus/+page.svelte`; `apps/chief/src/routes/organizations/[id]/Holdings.svelte`; `apps/chief/src/routes/records/assets/[id]/valuation/+page.svelte`; `apps/chief/src/routes/records/money/amount/+page.svelte`; `apps/chief/src/routes/signin/+page.svelte`; `apps/chief/src/routes/work/endeavors/+page.svelte`.

### StateSwitch

- **Path:** `apps/chief/src/lib/kit/StateSwitch.svelte`
- **Purpose:** A two-option, accessible tab-style switch (keyboard arrows, Home, End) used to flip a page between two states.
- **Props:**
  - `a` (`string`, required) — first label.
  - `b` (`string`, required) — second label.
  - `aIcon` (`string`, default `''`) — optional `Icon` name for the first side.
  - `bIcon` (`string`, default `''`)
  - `active` (`number`, default `0`, **bindable**)
  - `id` (`string`, required) — prefix for tab and (expected) panel ids: `{id}-tab-0`, `{id}-panel-0`, and the matching `1` ids.
  - `label` (`string`, default `'Page state'`) — `aria-label` on the tab list.
- **Callbacks / events / bindable / snippets:** bindable `active`. No `onpick`; the parent binds `active`.
- **Behavior:** `role="tablist"` / `tab`. Does not persist anything itself. Currently used only on Home.
- Used in: `apps/chief/src/routes/+page.svelte`.

### Filter

- **Path:** `apps/chief/src/lib/kit/Filter.svelte`
- **Purpose:** One choice from a short row of full-height filter pills that scroll sideways rather than wrap.
- **Props:**
  - `label` (`string`, required) — `aria-label` for the group.
  - `items` (`{ key: string, label: string, count?: number }[]`, required)
  - `active` (`string`, default `''`, **bindable**) — the selected item’s `key`.
  - `t` (`string`, default `'warm'`)
- **Callbacks / events / bindable / snippets:** bindable `active`. No callback; clicking a pill sets `active` to that item’s `key`.
- **Behavior:** Each pill is a real button at tap height. The file contrasts this with `Chips`, which are labels under the tap minimum and must not be treated as buttons. The row is allowed to run to the screen edge so a clipped pill reads as “more this way.”
- Used in: `apps/chief/src/routes/records/+page.svelte`; `apps/chief/src/routes/records/activity/+page.svelte`; `apps/chief/src/routes/sphere/+page.svelte`; `apps/chief/src/routes/work/endeavors/+page.svelte`.

### Tabs

- **Path:** `apps/chief/src/lib/kit/Tabs.svelte`
- **Purpose:** A row of text tabs for switching panels on a screen.
- **Props:**
  - `items` (`string[]`, default `[]`) — tab labels, in order.
  - `active` (`number`, default `0`) — **not bindable**. The parent must pass the current index and update it from `onpick`.
  - `onpick` (`((i: number) => void) | null`, default `null`, callback)
- **Callbacks / events / bindable / snippets:** `onpick` only. Unlike `Seg`, `Filter`, and `StateSwitch`, `active` is not `$bindable`.
- **Behavior:** Renders a `tablist`. Clicking a tab calls `onpick(i)` and does not write `active` itself.
- Used in **14 files** (routes throughout Chief).

### Chips

- **Path:** `apps/chief/src/lib/kit/Chips.svelte`
- **Purpose:** A row of small label chips. They are not controls.
- **Props:**
  - `items` (`string[]`, default `[]`)
  - `active` (`number`, default `0`) — which chip is visually emphasized; **not bindable**, and there is no click handler.
  - `t` (`string`, default `'neutral'`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Chips are about 30pt tall, under the 44pt tap minimum, so they read as labels. Use `Filter` when the user needs to pick one.
- Used in: `apps/chief/src/routes/jot/adjust/+page.svelte`; `apps/chief/src/routes/records/assets/[id]/+page.svelte`; `apps/chief/src/routes/search/+page.svelte`; `apps/chief/src/routes/work/tasks/[id]/+page.svelte`.

### Amt

- **Path:** `apps/chief/src/lib/kit/Amt.svelte`
- **Purpose:** Amount-first money entry: a large display, a system-keyboard field, and a numeric keypad.
- **Props:**
  - `value` (`string`, default `''`, **bindable**) — the raw typed amount, without a leading `$`.
  - `meta` (`string`, default `''`) — line under the display.
  - `t` (`string`, default `'warm'`)
- **Callbacks / events / bindable / snippets:** bindable `value`.
- **Behavior:** The keypad appends digits / a decimal, or deletes. The display shows `$` plus the value, or `$0.00` when empty. A labelled “Or type it” input (`inputmode="decimal"`) stays in the component so voice and switch control still have a real system field — the keypad alone would not. Used only on the money amount screen.
- Used in: `apps/chief/src/routes/records/money/amount/+page.svelte`.

### AttributeFields

- **Path:** `apps/chief/src/lib/asset/AttributeFields.svelte`
- **Purpose:** The optional technical attributes of an asset (rights, period, tangibility, liquidity, inventory, quantity, notes), shared by add and edit so those screens cannot ask for different things.
- **Props** (all bindable, all optional):
  - `rights` (`string`, default `''`, **bindable**)
  - `period` (`string`, default `''`, **bindable**)
  - `quantity` (`string`, default `'1'`, **bindable**)
  - `notes` (`string`, default `''`, **bindable**)
  - `tangible` (`number`, default `0`, **bindable**) — `0` or `1`.
  - `liquid` (`number`, default `1`, **bindable**)
  - `inventory` (`number`, default `1`, **bindable**)
- **Callbacks / events / bindable / snippets:** every prop is bindable. No callbacks, no snippet.
- **Behavior:** Presentational. The three either/or attributes are shown as both answers side by side (`Seg`), not as on/off switches, because “not liquid” is an answer. Uses `Field`, `Select`, `Seg`, and `SectionHead`. Does not write to PocketBase itself.
- Used in: `apps/chief/src/routes/records/assets/[id]/details/+page.svelte`; `apps/chief/src/routes/records/assets/new/attributes/+page.svelte`.

---

## Records, people, and organizations

### Row

- **Path:** `apps/chief/src/lib/kit/Row.svelte`
- **Purpose:** A 45pt list row. The whole row is the target, never a small tag inside it.
- **Props:**
  - `title` (`string`, required)
  - `meta` (`string`, default `''`)
  - `trailing` (`string`, default `''`)
  - `t` (`string`, default `'neutral'`)
  - `href` (`string | null`, default `null`) — if set, the row is an `<a>`.
  - `dot` (`boolean`, default `true`)
  - `icon` (`string`, default `''`) — optional `Icon` name.
  - `hue` (`string`, default `'wine'`)
  - `flag` (`string`, default `''`)
  - `aside` (`string`, default `''`)
- **Callbacks / events / bindable / snippets:** none. Navigation is `href` only; there is no `onclick`.
- **Behavior:** Renders as `<a>` or `<div>` via `svelte:element`. Presentational.
- Used in **59 files** (routes throughout Chief, and 1 library file(s)). Also used by `apps/chief/src/lib/ImportLink.svelte`.

### Facts

- **Path:** `apps/chief/src/lib/kit/Facts.svelte`
- **Purpose:** A compact definition list of labelled values, with optional links.
- **Props:**
  - `items` (`{ label: string, value: string, href?: string }[]`, required)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational. A value with `href` is a link.
- Used in: `apps/chief/src/routes/people/[id]/+page.svelte`; `apps/chief/src/routes/records/assets/[id]/+page.svelte`; `apps/chief/src/routes/records/money/accounts/[id]/+page.svelte`; `apps/chief/src/routes/records/money/liabilities/[id]/+page.svelte`; `apps/chief/src/routes/records/ownership/[id]/+page.svelte`; `apps/chief/src/routes/work/tasks/[id]/+page.svelte`.

### ContactActions

- **Path:** `apps/chief/src/lib/ContactActions.svelte`
- **Purpose:** Call, message, and email buttons for a person, shown only when that detail exists.
- **Props:**
  - `phone` (`string`, default `''`)
  - `email` (`string`, default `''`)
  - `name` (`string`, default `''`) — used in the composed `tel:`, `sms:`, and `mailto:` URLs.
- **Callbacks / events / bindable / snippets:** none. Each action is a real link (`tel:`, `sms:`, `mailto:`), so the device’s Phone, Messages, or mail app opens.
- **Behavior:** Uses helpers `telHref`, `smsHref`, and `mailHref`. Renders nothing useful when all three are empty (`has` is derived).
- Used in: `apps/chief/src/routes/people/+page.svelte`; `apps/chief/src/routes/people/[id]/+page.svelte`.

### TypeBadge

- **Path:** `apps/chief/src/lib/kit/TypeBadge.svelte`
- **Purpose:** An organization’s type code as a badge (C, B, CO, CC, DO, DB, P, DN, CN).
- **Props:**
  - `code` (`string`, required)
  - `showName` (`boolean`, default `true`) — when true, the type’s name follows the code.
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Looks up the code in `$lib/orgtypes.js`. The code leads, because those abbreviations are the vocabulary. Only type C is marked as controlling, “the only type that is itself an intelligence.”
- Used in: `apps/chief/src/routes/organizations/+page.svelte`; `apps/chief/src/routes/organizations/[id]/+page.svelte`; `apps/chief/src/routes/records/ownership/tree/+page.svelte`.

### Holdings

- **Path:** `apps/chief/src/routes/organizations/[id]/Holdings.svelte`
- **Purpose:** One organization’s Ownership or Control section: who owns or is owned, or who controls or is controlled.
- **Props:**
  - `id` (`string`, required) — the organization id.
  - `live` (`boolean`, required) — whether this is a live account (edit actions are offered).
  - `kind` (`'own' | 'control'`, required) — which section to render. Ownership and control are separate lists and are never mixed.
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Reads from `$lib/holdings.js` (`ownershipOf`, `controlOf`, share helpers) and the current asset book. On live accounts, adding a link calls `addOwnership` or `addControl` in `$lib/live.js`. Ownership shows a share (“1 of 6”); control has no share and can show a chain (“through B”). A link that would close a loop is refused (see `ownershipProblem` / `controlProblem`). Local form state for the add flow lives in the component.
- Used in: `apps/chief/src/routes/organizations/[id]/+page.svelte`.

### AssetHomeRow

- **Path:** `apps/chief/src/routes/records/AssetHomeRow.svelte`
- **Purpose:** One asset on the Assets home list: name, quiet organization and category, reach note, and a Now / Soon / Later / Done stage control.
- **Props:**
  - `id` (`string`, required) — asset id.
  - `book` (`import('$lib/assets.js').Book`, required) — the current asset book.
  - `busy` (`boolean`, default `false`) — disables the stage buttons.
  - `focus` (`string`, default `'all'`) — the sphere (or all) the list is being seen through, used for reach and share.
- **Callbacks / events / bindable / snippets:** none. Stage changes call `saveAssetStage` directly.
- **Behavior:** Looks up the asset and holder. Token (non-money) values can show a counted share when the sphere doesn’t own the whole thing. If the asset is unowned and the view is “all,” a “Needs an owner · Set one” link goes to `/records/ownership/add`. Changing stage calls `saveAssetStage(id, stage)` in `$lib/live.js`. Money categories link through to `/records/money`.
- Used in: `apps/chief/src/routes/records/+page.svelte`.

---

## Assets and money

The money keypad is `Amt` (Forms). Asset attributes are `AttributeFields` (Forms). The assets-home row is `AssetHomeRow` (Records). There is no additional money-specific kit component: account and liability screens compose `Field`, `Select`, `Btn`, `Row`, `Alert`, and `Screen` directly.

---

## Tasks and endeavors

### TaskIt

- **Path:** `apps/chief/src/lib/TaskIt.svelte`
- **Purpose:** The short “Task It” form: a title and Now / Soon / Later. Organization, people, assets, and sphere already chosen in Sphere It arrive as removable chips. Further detail is behind “More details.”
- **Props:**
  - `name` (`string`, default `''`) — initial title; bound internally to local state as `initialName`.
  - `jotId` (`string`, default `''`) — if set, the new task is linked to this jot via `taskJot`.
  - `org` (`string`, default `''`) — initial organization id.
  - `people` (`string[]`, default `[]`)
  - `assets` (`string[]`, default `[]`)
  - `sphere` (`string`, default `''`)
  - `endeavor` (`string`, default `''`)
  - `stay` (`boolean`, default `false`) — if true, do not navigate away after a successful save.
  - `ondone` (`(taskId: string) => void`, optional, callback) — called with the new task id on success. If this or `stay` is set, the component does not navigate itself.
- **Callbacks / events / bindable / snippets:** `ondone` is a callback. Initial values are seed props, not bindable; the form keeps its own `$state`.
- **Behavior:** Writes through `addTask` (and `taskJot` when `jotId` is set) in `$lib/live.js`. If no endeavor is picked, the organization’s default endeavor is created when the task is saved (wave 16). Repeat options come from `$lib/repeat.js`; a repeating task can name a miss effect on the tied token asset. A `$effect` reseeds local state when the seed key (the initial props) changes. Failed saves set `failed` and show `Alert` using `status.error`. If save succeeds, it calls `ondone` with the new id when that callback was passed. If `stay` is true or `ondone` was passed, it does not navigate; otherwise it `goto`s `/work/tasks/{id}`.
- Used in: `apps/chief/src/routes/+page.svelte`; `apps/chief/src/routes/work/tasks/new/+page.svelte`.

### Effect

- **Path:** `apps/chief/src/routes/work/tasks/[id]/Effect.svelte`
- **Purpose:** A task’s expected effect on its tied asset, in that asset’s own unit, and the confirm-or-edit step that writes it to the value log.
- **Props:**
  - `id` (`string`, required) — task id.
  - `task` (`import('$lib/tasks.js').Task`, required)
  - `live` (`boolean`, required)
  - `mode` (`'confirm' | 'edit'`, required)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Uses `parseEffect` / `pendingEffect` / `changeLabel` from `$lib/valuelog.js`. On a live account, confirming calls `recordEffect`; discarding calls `dropEffect`; editing the expected figure calls `saveTask` (`$lib/live.js`). The credit goes to the endeavor’s organization, with the contribution marked as the done-by organization. Nothing is written to the value log without that confirm tap.
- Used in: `apps/chief/src/routes/work/tasks/[id]/+page.svelte`.

### Prog

- **Path:** `apps/chief/src/lib/kit/Prog.svelte`
- **Purpose:** A labelled progress bar (title, 0–1 value, optional meta).
- **Props:**
  - `title` (`string`, required)
  - `value` (`number`, default `0`)
  - `meta` (`string`, default `''`)
  - `t` (`string`, default `'neutral'`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational. Used in multi-step asset/liability flows and on an endeavor.
- Used in: `apps/chief/src/routes/jot/split/+page.svelte`; `apps/chief/src/routes/records/assets/new/+page.svelte`; `apps/chief/src/routes/records/assets/new/attributes/+page.svelte`; `apps/chief/src/routes/records/money/liabilities/new/+page.svelte`; `apps/chief/src/routes/records/money/liabilities/new/paperwork/+page.svelte`; `apps/chief/src/routes/work/endeavors/[id]/+page.svelte`.

---

## Jots and spheres

### SphereIt

- **Path:** `apps/chief/src/lib/SphereIt.svelte`
- **Purpose:** The compact “Sphere It” form for grouping a jot: organization first, then that organization’s spheres, with people and assets behind “+ Add” until wanted.
- **Props:**
  - `id` (`string`, required) — jot id.
  - `jot` (`import('$lib/rows.js').Jot`, required)
  - `ondone` (`(next: 'home' | 'task') => void`, optional, callback) — called after a successful save with where to go next.
- **Callbacks / events / bindable / snippets:** `ondone` is a callback. Form fields are internal state, not bindable props.
- **Behavior:** Saves with `sphereJot` in `$lib/live.js`. Placement suggestions come from `suggestionsFor`; accepting or declining one is recorded with `noteDecision`. A single tied sphere is pre-selected. Search boxes filter orgs, people, and assets; new picks can be created from the form. Two `$effect`s keep offers and UI in sync. On failure, `Alert` shows `status.error` or “Try again.” Used both on Home and on the jot’s own Sphere It page so the two stay the same form.
- Used in: `apps/chief/src/routes/+page.svelte`; `apps/chief/src/routes/jot/[id]/sphere/+page.svelte`.

### SphereTags

- **Path:** `apps/chief/src/lib/kit/SphereTags.svelte`
- **Purpose:** A row of sphere name tags for a set of sphere keys.
- **Props:**
  - `keys` (`string[]`, required)
  - `size` (`'sm' | 'md'`, default `'md'`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational. Resolves names from `$lib/spheres.js`. Not clickable.
- Used in: `apps/chief/src/routes/organizations/+page.svelte`; `apps/chief/src/routes/organizations/[id]/+page.svelte`; `apps/chief/src/routes/people/+page.svelte`; `apps/chief/src/routes/records/assets/[id]/+page.svelte`; `apps/chief/src/routes/work/endeavors/[id]/+page.svelte`; `apps/chief/src/routes/work/endeavors/new/+page.svelte`; `apps/chief/src/routes/work/tasks/[id]/+page.svelte`.

### RuleForm

- **Path:** `apps/chief/src/routes/jot/rules/RuleForm.svelte`
- **Purpose:** The terms of one placement rule: the word or phrase to look for, and where a matching jot should go (organization, people, assets).
- **Props** (all bindable):
  - `keyword` (`string`, default `''`, **bindable**)
  - `org` (`string`, default `''`, **bindable**)
  - `people` (`string[]`, default `[]`, **bindable**)
  - `assets` (`string[]`, default `[]`, **bindable**)
- **Callbacks / events / bindable / snippets:** all four props are bindable. The parent page is responsible for saving.
- **Behavior:** Presentational form. Organization, people, and assets are picked from `work` and the current asset book as toggle chips (`aria-pressed`). Does not call PocketBase itself. Shared by new-rule and edit-rule pages.
- Used in: `apps/chief/src/routes/jot/rules/[id]/+page.svelte`; `apps/chief/src/routes/jot/rules/new/+page.svelte`.

### Appr

- **Path:** `apps/chief/src/lib/kit/Appr.svelte`
- **Purpose:** One proposed placement (or similar approval card) that can be included or excluded, with an optional confidence line.
- **Props:**
  - `title` (`string`, required)
  - `meta` (`string`, default `''`)
  - `confidence` (`string`, default `''`)
  - `index` (`number`, default `1`)
  - `total` (`number`, default `1`)
  - `included` (`boolean`, default `true`, **bindable**)
  - `t` (`string`, default `'ai'`)
- **Callbacks / events / bindable / snippets:** bindable `included`.
- **Behavior:** Presentational approval card. Used on the jot placement-review prototype screens (`/jot`, `/jot/review`, `/jot/clarify`, `/jot/fix`).
- Used in: `apps/chief/src/routes/jot/+page.svelte`; `apps/chief/src/routes/jot/clarify/+page.svelte`; `apps/chief/src/routes/jot/fix/+page.svelte`; `apps/chief/src/routes/jot/review/+page.svelte`.

### Wave

- **Path:** `apps/chief/src/lib/kit/Wave.svelte`
- **Purpose:** A “live transcript” card for the listening prototype: decorative bars plus the words so far.
- **Props:**
  - `text` (`string`, default `''`)
  - `t` (`string`, default `'ai'`)
- **Callbacks / events / bindable / snippets:** none. `text` is not bindable; the parent passes the current transcript.
- **Behavior:** The 22 bars are fixed decorative heights, not a real audio analyser. Used only on `/jot/listening`, which is a prototype route and is replaced by `NotBuilt` on live records.
- Used in: `apps/chief/src/routes/jot/listening/+page.svelte`.

---

## Import

### ImportLink

- **Path:** `apps/chief/src/lib/ImportLink.svelte`
- **Purpose:** The one Home-page link to bulk import. Marked temporary in the source.
- **Props:** none.
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Renders a `Row` to `/import` only when the in-file constant `SHOW_BULK_IMPORT` is `true` (it currently is). To hide the link without deleting the feature, set that constant to `false`. The file lists what to delete to remove the feature entirely: this file, `src/routes/import/`, `src/lib/bulk-import.js`, `src/lib/csv-import.js`, `csv-import.test.js`, and the `<ImportLink />` usage on Home.
- Used in: `apps/chief/src/routes/+page.svelte`.

### ImportSection

- **Path:** `apps/chief/src/routes/import/ImportSection.svelte`
- **Purpose:** One collection’s slice of bulk import: download a CSV template, upload a file, preview rows, and import.
- **Props:**
  - `spec` (`import('$lib/csv-import.js').Spec`, required) — which collection and columns.
  - `skipExisting` (`boolean`, required) — when this changes, a previous preview is cleared so it cannot be imported under the wrong rule.
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Template download uses `templateCsv` (UTF-8 BOM). Preview and import use `previewText` / `importText` / `readFileText` from `$lib/bulk-import.js`. Local state: `busy`, `problem`, `built`, `result`, file text, and filter flags. Does not talk to PocketBase except through those import helpers. Used only on `/import`.
- Used in: `apps/chief/src/routes/import/+page.svelte`.

---

## Feedback and status

### Alert

- **Path:** `apps/chief/src/lib/kit/Alert.svelte`
- **Purpose:** A problem or failed-save message. Rust-colored, never used as section decoration.
- **Props:**
  - `title` (`string`, required)
  - `meta` (`string`, default `''`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** `role="alert"` so a screen reader announces it when it appears. Presentational; the parent decides when to show it.
- Used in **65 files** (routes throughout Chief, and 4 library file(s)). Also used by `apps/chief/src/lib/SphereIt.svelte`, `apps/chief/src/lib/TaskIt.svelte`, `apps/chief/src/lib/kit/ConfirmDelete.svelte`, `apps/chief/src/lib/shell/BackendProblem.svelte`.

### Banner

- **Path:** `apps/chief/src/lib/kit/Banner.svelte`
- **Purpose:** A titled context or status banner, optionally a link, in a chosen tone.
- **Props:**
  - `title` (`string`, required)
  - `meta` (`string`, default `''`)
  - `t` (`string`, default `'neutral'`)
  - `href` (`string | null`, default `null`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Presentational. Unlike `Alert`, it is not `role="alert"` and is used for orientation and status, not only failures.
- Used in **68 files** (routes throughout Chief).

### Note

- **Path:** `apps/chief/src/lib/kit/Note.svelte`
- **Purpose:** A short supporting paragraph in quieter type.
- **Props:**
  - `children` (snippet, required)
- **Callbacks / events / bindable / snippets:** snippet `children` only.
- **Behavior:** Presentational wrapper. No tone prop.
- Used in **78 files** (routes throughout Chief, and 2 library file(s)). Also used by `apps/chief/src/lib/kit/NotBuilt.svelte`, `apps/chief/src/lib/shell/BackendProblem.svelte`.

### Blank

- **Path:** `apps/chief/src/lib/kit/Blank.svelte`
- **Purpose:** An empty-state message in the page’s field type.
- **Props:**
  - `children` (snippet, required) — the words to show.
  - `onCard` (`boolean`, default `false`) — when true (inside a light card such as Sphere It or Task It), the words are ink on the card, not white on the field.
- **Callbacks / events / bindable / snippets:** snippet `children`.
- **Behavior:** Presentational. The `onCard` flag exists so empty helper text stays readable on a light surface.
- Used in **19 files** (routes throughout Chief).

### EmptyLive

- **Path:** `apps/chief/src/lib/kit/EmptyLive.svelte`
- **Purpose:** What a signed-in account sees when a list is genuinely empty, with a way to write the sample directory as real records.
- **Props:**
  - `what` (`string`, required) — inserted into “No {what} yet”.
  - `onseed` (`() => Promise<void> | void`, required, callback) — the parent’s seed action.
- **Callbacks / events / bindable / snippets:** `onseed` is a callback.
- **Behavior:** Runs `onseed` on “Add sample directory,” with busy and error state. Does not call PocketBase itself. Currently used only on the People list, not on every empty live list (those often use `Blank`).
- Used in: `apps/chief/src/routes/people/+page.svelte`.

### SourceNote

- **Path:** `apps/chief/src/lib/kit/SourceNote.svelte`
- **Purpose:** A visible admission of where the records on screen came from, so design fixtures are never mistaken for the user’s own.
- **Props:**
  - `source` (`'live' | 'anon' | 'fixture'`, required)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Renders nothing when `source === 'live'`. For `fixture`: “Showing design placeholders — no backend connected.” For `anon`: the same, plus a sign-in link. Uses `role="status"`.
- Used in **25 files** (routes throughout Chief).

### Stats

- **Path:** `apps/chief/src/lib/kit/Stats.svelte`
- **Purpose:** A row of statistic tiles. Each tile is one accessibility element, announced as “Label: figure,” not the visual order.
- **Props:**
  - `items` (`([string, string] | [string, string, ('good' | 'bad' | '')?, string?])[]`, default `[]`) — `[label, figure]`, optional third part `'good' | 'bad' | ''` for color, optional fourth part is the full figure (read out when the tile shows a short one such as `$936K`).
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Color follows meaning, never tile position: neutral unless the parent passes `'good'` or `'bad'` (typically via `signTone` / `lossTone` in `tone.js`). `$0` owed stays neutral; a positive cash month can be good.
- Used in: `apps/chief/src/routes/+page.svelte`; `apps/chief/src/routes/organizations/[id]/+page.svelte`; `apps/chief/src/routes/records/assets/+page.svelte`; `apps/chief/src/routes/records/assets/[id]/valuation/+page.svelte`; `apps/chief/src/routes/records/money/liabilities/+page.svelte`; `apps/chief/src/routes/records/money/liabilities/[id]/+page.svelte`; `apps/chief/src/routes/records/ownership/+page.svelte`; `apps/chief/src/routes/records/ownership/[id]/+page.svelte`; `apps/chief/src/routes/work/endeavors/[id]/+page.svelte`.

### ConfirmDelete

- **Path:** `apps/chief/src/lib/kit/ConfirmDelete.svelte`
- **Purpose:** A Delete button that asks once, in-page, before it runs, and can show what still links to the record.
- **Props:**
  - `label` (`string`, default `'Delete'`) — the first-step button.
  - `title` (`string`, default `'Delete this?'`)
  - `meta` (`string`, default `'This cannot be undone.'`)
  - `confirmLabel` (`string`, default `'Yes, delete it'`)
  - `busy` (`boolean`, default `false`)
  - `disabled` (`boolean`, default `false`)
  - `error` (`string`, default `''`) — shown in an `Alert` after a failed attempt.
  - `blocked` (`import('../remove.js').UsageItem[]`, default `[]`) — records that still point here.
  - `onunlink` (`(() => void | Promise<void>) | null`, default `null`, callback) — offered when every blocker can be unlinked.
  - `unlinkLabel` (`string`, default `'Unlink and delete'`)
  - `onconfirm` (`() => void | Promise<void>`, required, callback)
- **Callbacks / events / bindable / snippets:** `onconfirm` (required) and optional `onunlink`. Nothing bindable. Internal `$state` `open` tracks the confirm step.
- **Behavior:** First tap opens an `Alert` and a confirm button; Cancel closes it. Confirm calls `onconfirm`. If `blocked` is set, the links are listed. `onunlink` is shown only when `allUnlinkable(blocked)` is true. This is not a `window.confirm`.
- Used in **16 files** (routes throughout Chief).

### BackendProblem

- **Path:** `apps/chief/src/lib/shell/BackendProblem.svelte`
- **Purpose:** Replaces every screen when a signed-in person cannot be shown their own records, instead of falling back to sample data.
- **Props:**
  - `problem` (`'unreachable' | 'expired'`, required)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Rendered by the root layout when `status.problem` is set (except on `/signin…`). `expired` offers “Sign in again.” `unreachable` offers “Try again” (`retryLoad` in `$lib/live.js`), listens for the browser `online` event, and allows sign-out via `session.signOut()`. Uses `Screen` with `nav={false}`.
- Used in: `apps/chief/src/routes/+layout.svelte`.

### Icon

- **Path:** `apps/chief/src/lib/kit/Icon.svelte`
- **Purpose:** Inline 24-grid stroke (or solid) icons, bundled in one file so they inherit `currentColor` and need no extra request.
- **Props:**
  - `name` (`string`, required) — one of the keys in `PATHS` (see below).
  - `size` (`number`, default `18`)
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** Names that end in `-solid` are filled and unstroked; others are stroked. The defined names are: `throw`, `sphere`, `task`, `today`, `globe`, `notes`, `doc`, `action`, `people`, `asset`, `user`, `search`, `mic`, `keyboard`, `spark`, `dash`, `cash`, `owed`, `user-solid`, `phone`, `message`, `mail`, `rule`.
- Used in: `apps/chief/src/lib/ContactActions.svelte`; `apps/chief/src/lib/kit/Expander.svelte`; `apps/chief/src/lib/kit/Row.svelte`; `apps/chief/src/lib/kit/StateSwitch.svelte`; `apps/chief/src/lib/shell/BottomNav.svelte`; `apps/chief/src/lib/shell/LensSwitch.svelte`; `apps/chief/src/lib/shell/SphereBar.svelte`; `apps/chief/src/routes/+page.svelte`; `apps/chief/src/routes/notes/+page.svelte`; `apps/chief/src/routes/people/[id]/+page.svelte`.

### Expander

- **Path:** `apps/chief/src/lib/kit/Expander.svelte`
- **Purpose:** A disclosure block: a labelled summary that opens a panel of child content.
- **Props:**
  - `label` (`string`, required)
  - `icon` (`string`, default `''`) — optional `Icon` name.
  - `count` (`number | null`, default `null`)
  - `t` (`string`, default `'neutral'`)
  - `open` (`boolean`, default `false`) — initial open state on the native `<details>` element. **Not bindable**; after the first render the open state is the browser’s.
  - `lede` (`string`, default `''`) — supporting line in the summary.
  - `lead` (`boolean`, default `false`) — a more prominent visual variant.
  - `children` (snippet, required)
- **Callbacks / events / bindable / snippets:** snippet `children`. `open` is not `$bindable`.
- **Behavior:** Built on `<details>` / `<summary>`.
- Used in: `apps/chief/src/routes/+page.svelte`; `apps/chief/src/routes/import/ImportSection.svelte`; `apps/chief/src/routes/organizations/[id]/Holdings.svelte`; `apps/chief/src/routes/people/add/+page.svelte`; `apps/chief/src/routes/records/+page.svelte`; `apps/chief/src/routes/records/assets/new/+page.svelte`; `apps/chief/src/routes/sphere/+page.svelte`.

---

## Prototype and NotBuilt

### NotBuilt

- **Path:** `apps/chief/src/lib/kit/NotBuilt.svelte`
- **Purpose:** Stands in for a prototype screen when someone is signed in to their own records, so made-up names and figures never sit next to real ones.
- **Props:** none.
- **Callbacks / events / bindable / snippets:** none.
- **Behavior:** A short “Not built yet” screen (`Screen` with `nav={false}`) and links back to Home and to “Your jots.” It is **not** exported from `$lib/kit/index.js`. The root layout renders it when `status.source === 'live'` and `isPrototypeRoute(path)` is true (`apps/chief/src/lib/prototype.js`). Those paths are:

  `/jot/listening`, `/jot/split`, `/jot/review`, `/jot/adjust`, `/jot/approved`, `/jot/unplaced`, `/jot/clarify`, `/jot/fix`, `/opportunities` (and anything under it), `/documents`, `/search`, `/work/calendar/open`, plus `/records/assets/[id]/movement` and `/records/assets/[id]/proof/record`.

  The unsigned-in sample still shows those screens, as placeholders. `Appr` and `Wave` exist mainly to serve that sample.
- Used in: `apps/chief/src/routes/+layout.svelte`.

---

## Route files

These are the SvelteKit entry files: 110 pages, the root layout, and the root error page. They are listed more briefly than the reusable components. Each page typically composes `Screen` plus kit pieces, and talks to stores / `$lib/live.js` itself. Paths are the URL routes, not the file names.

Prototype routes (replaced by `NotBuilt` when the account is live) are marked **[prototype]**.

### Root

- `/` — Home: throw a jot (text first, voice second), then Sphere It and Task It on the queued jots; a `StateSwitch` flips to the Dash (`?view=dash`) with `Stats` from the current records. `ImportLink` sits here when enabled. `horizon` is on.
- `+layout.svelte` — Root layout. Registers the service worker, removes the boot cover, and swaps the page for BackendProblem or NotBuilt when needed. Props are SvelteKit’s `children` (snippet) and `data` (includes `version`, used as a `{#key}` so screens redraw after a reload or sign-in). Imports `../app.css`.
- `+error.svelte` — What a screen shows when its record is not there. The detail screens used to put a different record in place of one they could not find, which is worse than any error: it looks right and is wrong. Now they stop here i…

### Jot

- `/jot` — Q1 Quick Jot. No category picker anywhere on this screen: classification is the machine's job, and the user's job is to say the thing before they forget it.
- `/jot/[id]/sphere` — Sphere It. The jot's own page for the same compact form used on Home: organization first, then the spheres tied to that organization, then people and assets as quick picks. Task It is a choice at the end, not a step.
- `/jot/adjust` **[prototype]** — Q11 Adjust placements. Only the selected proposal changes. The other three stay held with their original confidence and wording, so a correction never forces the user to review work they already accepted.
- `/jot/approved` **[prototype]** — Q5 Approved. Undo is stated with a duration. "Reversible" is only true if the user knows for how long.
- `/jot/clarify` **[prototype]** — Q6 Clarify one thing. One question, three answers, no form. Asked only when confidence splits between two records — never as a routine confirmation step.
- `/jot/fix` **[prototype]** — Q7 Wrong, fix it mid-flow. The other three approvals are held, not discarded. Correcting one proposal never re-runs the jot, and the correction becomes a rule offer rather than a silent learning.
- `/jot/history` — Q9 Placement history. Grouped by what happened to the proposal, not by date. "Changed" is the most useful tab because it is where the model's blind spots show up. Signed in, it is the account's own jots by what became…
- `/jot/listening` **[prototype]** — Q2 Listening. Transcript is visible while you speak and every word is correctable before analysis, so a mis-hear costs a tap rather than the whole jot.
- `/jot/review` **[prototype]** — Q4 Placement review. The strongest screen in the product and the one most at risk for screen readers. Every proposed write is visible and individually excludable, and the bulk button counts what is actually selected. …
- `/jot/rules` — Q10 Placement rules. Every rule here was made by the user. Nothing is learned silently, and the delete-all is one tap because trust requires an exit. Signed in, these are the account's own rules (decision 28): a word …
- `/jot/rules/[id]` — Q13 Placement rule. A rule is inspectable and removable as a record, not just an unexplained toggle. Its use history is what makes it auditable. Signed in, it is the account's own rule (decision 28): its word, where i…
- `/jot/rules/new` — a new placement rule. Rules are made, not learned: the user says which word sends a jot where, and Chief then suggests that placement whenever a jot says it (decision 28). A suggestion is still only a suggestion — acc…
- `/jot/split` **[prototype]** — Q3 AI split. The split is shown before the placements, so the user corrects the interpretation before arguing with the consequences.
- `/jot/unfiled` — Q12 Unfiled jots. Zero-confidence notes get a durable recovery queue rather than disappearing into history. Each row states the single missing fact, while leaving it unfiled remains a valid choice. Signed in, these ar…
- `/jot/unplaced` **[prototype]** — Q8 Nothing understood. Zero confidence produces a note, never an invented record. Your words are kept exactly as spoken — the failure mode Chief must never have is a confidently wrong entry you find three weeks later.

### Sphere, notes, documents

- `/documents` **[prototype]** — Sphere — Documents. Documents are not re-implemented here. The VPS already runs Nextcloud, and a file manager is a solved problem not worth rebuilding badly inside a capture app. The constraint worth understanding: Ne…
- `/notes` — Sphere — Notes. An outline, in the RemNote sense: one line per thought, nested by indent. Deliberately only the six operations that make an outliner an outliner — add, delete, move up, move down, indent, outdent — plu…
- `/sphere` — Sphere home, by UX level. "Spheres is mostly a planning area, a filter within the application, and a reporting and focus tool." 1. The Chief's spheres, as a tree: sub-spheres sit under their parent. Add one by name; p…
- `/sphere/delete` — Delete a sphere (decision 24). Says what uses it first. Unused, one tap confirms. Used, the counts are shown and confirming takes it off those people and organizations (they stay, in their other spheres or in none) an…
- `/sphere/plans` — Business plans: "my mind mapping out the sphere and its future". The plans in the sphere in focus (every plan under All spheres), and a way to start one in two points.
- `/sphere/plans/[id]` — One business plan, by UX level. 2. Two points: a title and a short purpose. 3. Build it out further: paragraphs, each under a usual section if wanted. Still in the plan, not yet work. 4. "Push that to an endeavor or c…
- `/sphere/switch` — SH1 Sphere switcher. The switcher states the consequence of switching, not just the list of options. This is the sheet every branch opens; no branch renders its own. The list is the Chief's own spheres. It is not a se…

### Work

- `/work` — Action — Now tasks grouped under their endeavor (goal). An endeavor belongs to an organization; a task that needs one gets a default on its organization (wave 16). Soon, Later and Done stay reachable but secondary.
- `/work/calendar` — Work — Calendar. Day, week and month views of the account's own dates: tasks, milestones, tied payments and income, uncovered liability schedules, and money accounts due for a balance update. Tapping a row opens that …
- `/work/calendar/[id]` — W8 Calendar item. A scheduled task and an external event share the calendar but keep their identity visible. Removing this block from time never deletes the task it came from.
- `/work/calendar/open` **[prototype]** — Open work blocks used to be a sample screen of invented openings. Finding free time and placing a task into it is not built yet.
- `/work/endeavors` — W1 Endeavors. Each row carries the next action, not just a percentage. A list of progress bars tells you nothing you can act on. Each endeavor belongs to one organization (decision 16), named on its row, and its open …
- `/work/endeavors/[id]` — W2 Endeavor. One record with four tabs, replacing v2's two screens. The outcome sentence is the headline because it is what the endeavor is for. It belongs to one organization (decision 16), which is where its spheres…
- `/work/endeavors/new` — W3 New endeavor. Three inputs, and where it belongs. The second is phrased as a question about the future because "description" produces a title restated. Dates, people and assets are deliberately absent: an endeavor …
- `/work/rules` — Action — Rules. Must-dos and must-not-dos, next to Endeavors and Tasks. Level 1 is just a name; ties come later on the rule itself.
- `/work/rules/[id]` — One Rule, built out by level: place it with organizations, create an endeavor to follow through, then add tasks under that endeavor.
- `/work/rules/new` — A new Rule, Level 1: a short must or must-not. No organization, endeavor, or task is asked for here.
- `/work/tasks/[id]` — W5 Task. Editing in place rather than opening an edit form. Every row is a 45pt target and opens a sheet, not a screen. The state is one of Now, Soon, Later, Done (decision 8). Waiting on… is set separately and leaves…
- `/work/tasks/new` — W7 New task. The same short Task It form used on Home: a title and Now / Soon / Later, with organization, people, assets and sphere carried over from Sphere It as chips. Further fields stay behind More details.

### People

- `/people` — D1 People. Filtered by sphere, not by a fixed set of labels. "All / Personal / Work" was a guess at how a life divides; the spheres are the Chief's own answer to that, and a person can be in several of them — Carmen i…
- `/people/[id]` — F1 Directory - D3 Person. Three parts, in the order they matter: spheres, relationship, contact. Signed in, the fields save to the person's own record and the person can be deleted (what still links to them is named i…
- `/people/add` — F1 Directory - D2 Add a person. A manual form that stores a real person on the signed-in account. Importing from the device address book is not built yet, and is not faked with sample names.

### Organizations

- `/organizations` — D4 Organizations. An Organization is the canonical actor: anything that can hold Asset Rights, exercise Action Stewardship, or be addressed as Me, You, Us or Them. People are Organizations too — type C — and live unde…
- `/organizations/[id]` — Organization. Laid out the way the Lexicon defines an Organization: a type, a charter, the life Spheres it operates in, its members, and — kept apart on purpose — its two capacities. Asset Rights and Action Stewardshi…
- `/organizations/new` — D8 Add organization. This creates the one Directory record every other branch links to. Entity type stays optional and explanatory; ownership, people and proof are added only after it exists. An organization is one of…
- `/organizations/structure` — R1 Team structure. Cool tone: arranging a diagram, reversible, low stakes. List is the default on mobile and the tree is the second tab, not the other way round. Each row reads as a sentence. Signed in, these are the …
- `/organizations/structure/[id]` — R6 Reporting relationship. Cool: reporting detail stays a reversible sentence assembled from two Directory records. Editing the role or manager changes the graph and the list together, because they are two views of th…
- `/organizations/structure/add` — R2 Add a link. Three fields that assemble into the sentence shown above them. The user never sees the words "node", "edge" or "relationship type". Signed in, it is stored as the account's own; otherwise it is kept for…

### Records, assets, money, ownership

- `/records` — The Asset home, by UX level. Level 1 is a calm list of names and a way to add one by name. Level 2 adds a small stage control on each row and a simple Now / Soon / Later / Done filter (Now first). Level 3 shows the or…
- `/records/activity` — Activity — what has happened to what you hold. One feed of asset events across every asset, newest first. An asset's own timeline is this same list narrowed to it; nothing is recorded in one that is missing from the o…
- `/records/assets` — Assets — first the total and a way in to every asset, then categories as a secondary group. Add asset sits at the top. Attention and missing values are quiet notes, not a second primary button (chief-ux-rules.md). The…
- `/records/assets/[id]` — Assets — one asset. The head answers the three things asked of anything owned: who holds it, what it is worth, and whether that can be shown. Under it the page is the record's five parts, in the order they are needed:…
- `/records/assets/[id]/details` — Assets — attributes. The technical fields, all optional, filled from what the record already holds. Add them when a decision or a proof needs them.
- `/records/assets/[id]/edit` — Assets — edit the record itself. Name, category, location and the short description. Location is where the asset is, and is stored on the record (the `storage` field). Ownership is not typed here: it is a link, added …
- `/records/assets/[id]/movement` **[prototype]** — E10 Movement authorisation. Movement changes physical custody, never ownership. That sentence is repeated at the decision point because conflating the two is the most consequential asset error this flow can create.
- `/records/assets/[id]/proof` — Assets — claims and files. What is on file to show the asset is what it is said to be, held where it is said to be, by whom. A tick is a claim that has been checked; a dash is one that has not, and says so.
- `/records/assets/[id]/proof/new` — Assets - add a claim. Stores the claim itself (kind and a short detail) on the asset. Attaching a file or URL is not built yet, and is not faked.
- `/records/assets/[id]/proof/record` **[prototype]** — E9 Evidence record. Verification is explainable at record level: source, checks, linked claim and history. A green word without those four things would be a trust badge, not evidence.
- `/records/assets/[id]/timeline` — Assets — timeline. Everything that has happened to this one asset, newest first. The same events, across every asset, are the Activity feed.
- `/records/assets/[id]/valuation` — Assets — valuation. Every asset carries a value, because net worth is worked out from them. This is where that number comes from and how old it is. A new valuation is a new dated row, never an edit of the old one, so …
- `/records/assets/categories/new` — Assets — a new category. The list of categories is the Chief's to edit, except Money, which is a fixed category and cannot be created, deleted or renamed.
- `/records/assets/in/[category]` — Assets — the list inside a category. "all" is every category at once. Search runs over what a person would actually type: the name, who holds it, a sphere, a kind of claim. Narrowing to assets that need attention, or …
- `/records/assets/in/[category]/delete` — Assets — delete a category. Money cannot be deleted. If assets still use the category, they have to be moved first. A built-in category is retired so it does not come back on reload; a category the Chief added is remo…
- `/records/assets/new` — Assets — add, step one. Create the useful record first: a name, a category, who holds it and what it is worth. Only the name is required to save. An asset with no owner or no value is still saved — it shows up flagged…
- `/records/assets/new/attributes` — Assets — add, step two. The draft already exists. These are the technical attributes, and every one can be left for later.
- `/records/money` — Money — the accounts first, then payments and liabilities. Each account card is the latest balance and how fresh it is (decision 33). Everyday transactions are not kept here. Period filters such as "this month" belong…
- `/records/money/accounts/[id]` — Money — one account. Balance at the top, then payments paid from here grouped by kind, then money coming in, each with a monthly total, and the net monthly flow (decision 33).
- `/records/money/accounts/[id]/edit` — Money — edit an account's name, kind, cadence and notes. The balance is not edited here: a new balance is a dated update.
- `/records/money/accounts/new` — Money — a new account. A Money asset: a name, a kind, who holds it, an opening balance and how often the Chief means to review it (decision 32).
- `/records/money/amount` — Money — add a payment, the amount. Amount first. Direction is the only other thing asked here, because it flips the sign. The rest — the tie to an asset or a liability, and the money account it is paid from — is on th…
- `/records/money/confirm` — Money — add a payment, the rest. Every payment answers three questions: which money account, what kind, and what it is for (decision 33). Income lands in an account and names its source. Cash type still separates mone…
- `/records/money/liabilities` — Money — liabilities. What is owed, what it costs a month, and what is due next. Each liability is debt against a particular asset, owed to a particular organization, and its row names both — a loan that is not tied to…
- `/records/money/liabilities/[id]` — Money — one liability. Who it is owed to and what it is secured on come first, as links to those records, because a debt is a relationship between an asset and an organization before it is a row of terms.
- `/records/money/liabilities/[id]/edit` — Money — edit a liability. Editing keeps the same knowledge boundary as creation instead of flattening everything into one dense form: what you know from memory, then what is on the paperwork. Changes are dated so prio…
- `/records/money/liabilities/new` — Money — add a liability, from memory. Step one is what you already know without looking anything up: what kind it is, who it is owed to and what it is secured on. There is no balance to type: it is worked out from the…
- `/records/money/liabilities/new/paperwork` — Money — add a liability, from the paperwork. Step two is the look-up step, and it is skippable. Nothing is stored until one of the save buttons is used. "I don't know yet" is an explicit answer on the rate rather than…
- `/records/money/payments` — Money — payments. Tied payments grouped by kind, and income coming in. Older untied cash entries stay read-only at the bottom (decision 33).
- `/records/ownership` — Ownership — who holds what. Net worth is the first glance, with space around it. Owns and Owned by are two large sections on the same page, so the connections are not hidden behind a small tab (chief-ux-rules.md). Eve…
- `/records/ownership/[id]` — Ownership — one link. Read as a sentence first, then as its terms: the role, the share, what it was worth when the link began and what it is worth now. The current value is never stored here. For an asset it is the as…
- `/records/ownership/[id]/edit` — Ownership — edit a link. The two ends are fixed; a different owner is a different link. What changes here is the terms between them. Current value is not a term. It is worked out from the share and the value of what i…
- `/records/ownership/add` — Ownership — add a link. A link joins two records that already exist. The owner may be an organization or an asset; what is owned may be an organization or an asset. Nothing is created here except the link. It reads ba…
- `/records/ownership/tree` — Ownership — the tree. The same links as the list, drawn as owner to owned. It is worked out from the links rather than kept as a picture of its own, so it cannot show a structure the records do not hold. Indentation c…

### Import

- `/import` — bulk import from Excel CSV files, for filling an account with test data. Remove with ImportLink.svelte (see the note there).

### Account, settings, sign-in, menu

- `/menu` — SH4 App menu. The overflow owns routing, not settings content. Context switching stays in SH1; account, help and legal destinations hand off to B8 so the shell never grows a second settings model.
- `/notifications` — SH3 Notifications inbox. Incoming notices are not built yet. This used to show sample placements, a failed calendar sync and a change by a fictional person; those are gone so the inbox does not look live.
- `/onboarding` — Onboarding start. New empty accounts can create real records or load the sample. This used to animate a fake "Preparing your sphere" progress bar; it no longer does. There is no automatic redirect from Today, so a sig…
- `/onboarding/connection` — Onboarding — first person. Saves a real person on this account, optionally tied to the organization created in the previous step. Skip leaves the person out and goes to Today; it does not invent a record.
- `/onboarding/focus` — Onboarding — what to focus on first. A preference for the next step only. It is not saved on the account. Personal pre-selects a Personal organization; Business pre-selects a Company.
- `/onboarding/sphere` — Onboarding — first organization. Creates starter spheres if this account has none, then a real organization marked as the Chief organization. The previous screen called this a "sphere"; the record that lands is an org…
- `/onboarding/welcome` — Onboarding — welcome. Apple and Google sign-in were never wired, so they are gone. Sign in uses the same account as the rest of Chief. Load sample is the same action as Settings → Your data.
- `/settings` — B8 System & Trust. Settings left the bottom nav: it sits in the app-bar context menu, one tap from every screen instead of two taps from one.
- `/settings/account` — account & legal. Profile and Your records use the signed-in account. Notifications, privacy, terms, export and account deletion are not built yet, so those rows say so instead of inventing a version or a status.
- `/settings/account/data` — G12 Data controls. Load and remove sample already write real records. Export and account deletion are listed honestly as not built yet.
- `/settings/account/data/delete` — delete this account. Account deletion is not built yet. The real account name is shown so this is clearly about the signed-in user, but nothing is removed.
- `/settings/account/data/delete/confirm` — confirm account deletion. The confirm button does not delete anything. Live deletion is deferred so a mis-tap cannot wipe an account that is in use.
- `/settings/account/data/export` — export a copy of this account. Preparing and downloading an archive is not built yet. This page used to claim an export was ready; it no longer does.
- `/settings/account/data/export/ready` — export ready (placeholder). Kept so old links do not break. There is no file to download.
- `/settings/account/data/sample` — Load sample data (decision 18). For testing on an account that already has records. It adds the sample beside them and never deletes or overwrites anything, so it asks once before it starts and then only runs once per…
- `/settings/account/data/sample/remove` — Remove sample data (decision 21). Takes back out only the rows Load sample data wrote. A sample row the Chief has changed since, or that one of their own records still points at, is kept: removing the sample never del…
- `/settings/account/notifications` — notification preferences. Decision 23 covers outgoing notifications later. Nothing here is saved yet, so the screen says so instead of showing fake toggles.
- `/settings/account/privacy` — privacy policy. There is no published policy to show or download yet.
- `/settings/account/profile` — account profile. Reads and saves the signed-in user's PocketBase record. Email is shown, not edited here. There is no timezone field on the account, so that is not offered. Sign out is the same session the rest of the…
- `/settings/account/records` — the spheres, organizations and people on this account. A directory of real records, not a second place to edit them. Each row opens the same screen the rest of the app already uses.
- `/settings/account/terms` — terms of use. There is no published terms document to show or download yet.
- `/settings/ai` — G2 AI & privacy. The product rule at the top is still true: AI never writes without you. The toggles below it are not saved yet. Placement activity and rules already have real screens.
- `/settings/help` — G3 Help. The Quick Jot article is real guidance. Search and the other articles are not built yet, so they are labelled that way and do not look like pages that exist.
- `/settings/help/contact` — contact support. Messaging support is not wired up yet, so there is no form and no Send button: a button that looks like it works and does not is worse than none.
- `/settings/help/quick-jot` — G6 Use Quick Jot. Help answers the intent in three steps and links to the real surface. It does not duplicate the feature or make the user translate their question into product vocabulary.
- `/settings/integrations` — integrations. No calendar, contacts or file storage is connected. This page used to show a fake last-synced time; it no longer does.
- `/settings/integrations/calendar` — calendar connection. Connecting a calendar and importing events is not built yet. Fake "synced" and import counts have been removed.
- `/signin` — sign in. Deliberately not a gate on every screen. Signing in is what turns People, Organizations, Money and the rest into this account's records. After sign-in, a `next` query can send you back to the screen that aske…

### Search and opportunities

- `/opportunities` **[prototype]** — T2 Opportunities. Suggestions with their evidence attached, never automations. Same approval posture as Quick Jot: Chief noticed, Chief did not act.
- `/opportunities/[id]` **[prototype]** — T4 Opportunity. The suggestion can be checked without trusting a summary. Evidence is read-only, and the only write is an explicit action the user chooses after seeing why Chief noticed it.
- `/search` **[prototype]** — SH2 Global search. Search is a shell affordance, not a tab. Results carry their branch, so a result never lands you somewhere unlabelled.

Route file count: **112**.

---

## Shared `packages/ui` (unused by Chief)

These four components are exported from `packages/ui/src/index.js` for other AZBOLT apps. **No file under `apps/chief` imports `@azbolt/ui`.** Chief’s chrome and buttons are `Screen` and `Btn`, not these. They are listed so they are not confused with the kit.

### AppShell

- **Path:** `packages/ui/src/AppShell.svelte`
- **Purpose:** A generic frame for an AZBOLT app: sticky header, scrolling body, optional bottom tab bar (390×844 baseline).
- **Props:** `title` (`string`, default `''`); `subtitle` (`string`, default `''`); `tabs` (`{ href: string, label: string, icon?: string }[]`, default `[]`); `active` (`string`, default `''`); `children` (snippet, optional).
- **Chief equivalent:** `Screen` + `BottomNav` + `SphereBar`.

### Button

- **Path:** `packages/ui/src/Button.svelte`
- **Purpose:** A full-width button with `ghost`, `solid`, or `accent` variants.
- **Props:** `variant` (`'ghost' | 'solid' | 'accent'`, default `'ghost'`); `type` (`'button' | 'submit' | 'reset'`, default `'button'`); `disabled` (`boolean`, default `false`); `onclick` (`(event: MouseEvent) => void`, optional, callback); `children` (snippet, optional).
- **Chief equivalent:** `Btn` (label prop instead of children; tone + primary instead of variant).

### Card

- **Path:** `packages/ui/src/Card.svelte`
- **Purpose:** A bordered white section with an optional uppercase label.
- **Props:** `label` (`string`, default `''`); `children` (snippet, optional).
- **Chief equivalent:** no one-for-one card; screens use field layout, `Row`, `Banner`, and section spacing instead.

### InstallPrompt

- **Path:** `packages/ui/src/InstallPrompt.svelte`
- **Purpose:** Captures Chrome/Android `beforeinstallprompt` and shows an install bar. Stays hidden on iOS Safari, where that event does not exist.
- **Props:** none.
- **Behavior:** Holds the deferred event in `$state`, offers Install / Dismiss, and clears on `appinstalled`. Chief does not use this; the root layout registers `/sw.js` itself and does not render an in-app install bar.

---

## Unused components and overlaps

### Unused by Chief

- All four `packages/ui` components (`AppShell`, `Button`, `Card`, `InstallPrompt`) — no Chief import of `@azbolt/ui`.
- Every component under `apps/chief/src/lib` and the five route-local components **is imported at least once**. None of them is dead code.
- A few kit pieces are used only once, but they are used: `Amt` (money amount), `EmptyLive` (People list), `Wave` (listening prototype), `StateSwitch` (Home), `NotBuilt` (root layout), `ImportLink` (Home), `BackendProblem` (root layout), `ImportSection` (`/import`), `Holdings` (organization page), `AssetHomeRow` (assets home), `Effect` (task page).
- `BottomNav` and `SphereBar` are only imported by `Screen`, which is how they reach every nav-bearing page.
- `NotBuilt` is the one kit component **not** re-exported from `$lib/kit/index.js`.

### Overlaps (similar jobs, not duplicates in the sense of unused copies)

- **Two-option choosers:** `Seg` (compact, bindable `active`, optional `onpick`), `StateSwitch` (larger accessible tab switch, bindable `active`, icons, used only on Home). Same idea, different presentation and keyboard behavior.
- **Multi-option choosers:** `Tabs` (`onpick`, `active` not bindable), `Filter` (keyed pills, bindable `active`, counts, scroll row), `LensSwitch` (navigates by `href`, no local state), `Chips` (labels only, not a control).
- **Titles:** `PageHead` is the everyday `h1` block; `Hero` is a centred, large orientation treatment used on three screens; `SectionHead` labels a section, not a page; `Banner` is a status/context strip, not a title.
- **Empty and missing states:** `Blank` (copy in the field or on a card), `EmptyLive` (signed-in empty list plus seed action; People only), `NotBuilt` (prototype blocked on live data), `BackendProblem` (cannot load live records). These do different jobs and should not be collapsed casually.
- **Notices:** `Alert` (`role="alert"`, failures), `Banner` (orientation/status, optional link), `Note` (quiet supporting text), `SourceNote` (fixture vs anonymous vs live — and silent when live).
- **Package vs kit:** `packages/ui` `Button` / `AppShell` / `Card` overlap `Btn` / `Screen` / list layout, but Chief standardized on the kit. Do not mix the two in Chief screens.

### Other notable findings

- `Tabs.active` is not `$bindable`, unlike `Seg`, `Filter`, and `StateSwitch`. Callers must pass `onpick` and feed the new index back in.
- `Btn` with `href` is an anchor and ignores `disabled`, `onclick`, and `type`.
- `SourceNote` is a no-op on live data, which is intentional.
- `EmptyLive` is wired only on People; other live empty lists generally use `Blank` and a specific “add” action instead of the sample-directory button.
- `Wave`’s bars are decorative, not driven by the microphone.
- `ImportLink` is explicitly temporary; `SHOW_BULK_IMPORT` is the hide switch. The user has asked to keep the Home link for now.
- Five components live next to the route that owns them (`ImportSection`, `RuleForm`, `Holdings`, `AssetHomeRow`, `Effect`) rather than in `src/lib`. They are still reusable components, just not in the kit barrel.
- No Chief component uses `localStorage` or `sessionStorage` directly. Sphere focus and session live in Svelte stores (`shell`, `session`, `status`, `work`).

---

*End of reference. Source of truth remains the `.svelte` files in `apps/chief`. If a prop changes in code, this document should be regenerated from the files, not edited from memory.*
