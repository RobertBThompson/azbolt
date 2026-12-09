# Chief: recommended audit changes (for review)

Written 9 Dec 2026. These are the audit items I'd still recommend, in plain terms.
Delete, change or add anything. Nothing here has been built.

Already done today: the seven "do now" fixes, Notes, and your four picks
(older importer removed, one date format, game art out of the offline cache, safer filters).

---

## Worth doing soon

### 1. Keep the menu on detail screens
- **Screen:** any detail page on a computer, such as a person, an asset, a task or a settings page.
- **Today:** the left menu (and the phone bottom bar) disappears, so you need Back or Home to move around.
- **Change:** the left menu stays on wide screens. The phone stays as it is for now.

### 2. Hide unfinished screens
- **Screen:** Menu and Settings: Privacy, Terms, Export, Delete account, Contact support, Integrations, Notifications and about 13 others.
- **Today:** they open to "Not built yet". The signed-out sample also shows old prototype screens.
- **Change:** those menu entries are hidden until built, and the signed-out sample says "Preview" at the top.
- **Your part later:** the Privacy and Terms wording.

### 3. Sign in button on locked pages
- **Screen:** Delete a sphere, and Operation history, when signed out.
- **Today:** they say you need to sign in but give no button.
- **Change:** a Sign in button on those pages.

### 4. Hide account delete until it works
- **Screen:** Settings > Account > Delete account.
- **Today:** a red Continue leads to a Delete button that doesn't work.
- **Change:** the entry is hidden until deleting an account is built.

### 5. "Set on selected" in Bulk edits
- **Screen:** Bulk edits.
- **Today:** the button looks ready even when no rows are ticked, then says "Select records first."
- **Change:** the button is greyed out until at least one row is ticked.

### 6. Bigger tap areas
- **Screen:** task cards (the done tick) and the new-task form (the little x that removes a chip).
- **Today:** both are small (24 px) and easy to miss with a thumb.
- **Change:** they look the same but respond to a larger area around them.

### 7. Accessibility scan
- **Screen:** the whole app.
- **Today:** a few inputs (such as the "Type to narrow" search box) may have no name for screen readers.
- **Change:** run an automatic check and add the missing labels. No visible change.

### 8. Tighten the bulk history rule
- **Screen:** none (database rule behind Operation history).
- **Today:** a history row could in theory be handed to another account.
- **Change:** same strict rule Notes uses. One small migration, bundled with the next one.

---

## Later, when there's time

### 9. Show a task's stage once
- **Screen:** Action list, Soon and Later rows.
- **Today:** the stage shows in the heading, the small mark and again in the grey line under the name.
- **Change:** drop the repeat in the grey line.

### 10. Legend on the ownership tree
- **Screen:** an organization's Ownership tree.
- **Today:** small type badges with no key.
- **Change:** a one-line key explaining the badges.

### 11. Wider desktop pages
- **Screen:** detail pages on a computer.
- **Today:** they stop at about 700 px wide, leaving empty space.
- **Change:** they use more of the screen.

### 12. Labels on the level bars
- **Screen:** People cards (Friendship and Associate bars).
- **Today:** grey bars that can look like loading.
- **Change:** a small number or word next to each bar. I'd wait to see what testers say.

### 13. Onboarding steps and forgot password
- **Screen:** Set up Chief / Welcome, and Sign in.
- **Today:** no "step 1 of 3", and no Forgot password link (email isn't set up on the server).
- **Change:** a step indicator, and Forgot password once email sending is set up.

### 14. Tidy fonts and colours
- **Screen:** none directly.
- **Today:** 27 font sizes and 194 colours across the code.
- **Change:** a short shared scale. Little visible change; easier upkeep.

### 15. Load less on each save
- **Screen:** none directly.
- **Today:** every save reloads everything. Fine at today's size.
- **Change:** reload only what changed, once data grows.

### 16. Screen tests and cleanup
- **Screen:** none.
- **Change:** automatic tests that open each screen, and removal of old comments and the unused sign-up code.

---

## Your call (design choices you made)

- **Asset home total first:** put the overall total at the top of Asset home instead of behind "Categories and totals".
- **Short hints for your terms:** a one-line hint for Throw it, KEY, Front and Endeavor the first time they show.
- **Drop cents on large amounts in lists:** $485,000 instead of $485,000.00 in lists only.