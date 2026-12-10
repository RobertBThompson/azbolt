# Chief: the path forward (10 Dec 2026)

This plan combines the ten reviewer answers in `ui_responses.txt` with your audit list (`audit-recommended-2026-12-09.md`). It is updated with your decisions from the morning of 10 Dec. Nothing here is built by this plan. Another worker is doing Phase 0.

## Decisions (10 Dec)

1. **Shape:** rings and sectors from the start. The flat three-zone table becomes an optional fallback.
2. **Phone:** opens on the table, with Throw docked.
3. **Bottom doors:** Sphere, Action, People and Asset stay, for drilling into files.
4. **Search:** Phase 4 includes a type-to-light find. You type, and matching pieces light up on the table. There is no results page.
5. **Name:** the dimmed outer area is called the **Rail**.
6. **Phase 0:** approved and under way with another worker.

**Still open** (from the earlier list, not answered yet):

- **5. Moving a subject out of Now while it still has Now tasks.** Ask whether to push those tasks out too (my pick), or never touch tasks?
- **6. Rail rules and size.** Approve the qualified rules in section 2 and a cap of 8 to 12 visible pieces, with counts for the rest.
- **8. The two "Your call" filing items** in your audit list: the asset total first, and dropping cents on large amounts. Phase 0 itself is approved.

**Reading note.** The responses file has no names, so I call the answers R1 to R10 in the order they appear. Key: R1 polar table (sphere = angle, stage = distance). R2 three zones: Front, Now, Bench. R3 subject plates plus one command line. R4 concentric rings plus reserve trays. R5 command table with a reserve rim. R6 tabletop plus staging rail. R7 "Situation Field". R8 radar plot table (rings = stages, sectors = spheres). R9 spatial cards plus an "Available ring". R10 two-axis table plus a bench.

---

## 1. Where the reviewers agree and disagree

**Nearly all ten agree on these:**
- It is a **situation table**: pieces on a surface, not a map, a 2x2 quadrant, a timeline or a dashboard.
- The **piece is a subject** (a person, organization or asset) with its tasks riding on it. This is what the Now panel already does.
- **Soon and Later stay on the table** as dimmed pieces at the edge, not hidden behind tabs. This is their answer to "the piece that could have won the war." (R9 differs: its Available ring stays empty until you select something.)
- **A plain search box on the front page is not the answer.** R3 comes closest, with one command line that captures and finds.
- A move means **one thing**: change stage, pin to Front, or link. Every move gets **undo**.
- **Lines only on selection**, or faint and rare. Always-on lines turn into spaghetti.
- **Phone = the same table, a different camera.** Tap to pick up, tap to drop. Drag is the extra, never the only way.
- **Opening a piece shows its filing-system record in a side panel or sheet.** The filing system stays as the backend.
- **Don't make it look like a game** (R2, R4, R6, R7, R8 say so). The Game already exists.

**Where they differ:**

| Question | Positions |
| --- | --- |
| Shape of the table | Rings and sectors: R1, R4, R8. Flat zones: R2, R5, R6, R7, R9. Two-axis zones: R10. R3 is freer, with plates on a canvas. **You chose rings and sectors.** |
| Search | Typing lights up pieces on the table (R1, R6, R8, R10). One command line (R3). A fallback Find (R5, R7). None (R2). **You chose type-to-light.** |
| Capture (Throw it) | A docked bar or button on the table (R3, R5, R7, R9, R10). |
| Dash | On demand (R1, R2, R3, R5, R9). An always-on thin strip (R6, R8, R9). |
| Dragging across spheres | R1 and R8 use wedge boundaries to change sphere (R8 asks to confirm). |
| Freeform placement | R4, R6, R7, R8 and R10 warn against position as data. |
| What "available" means | R7 and R10 warn that a person with no task is not necessarily free. Show qualified pieces, each with a "why it's here" line. |
| Extra ideas | R10: "dangling ends" (a task waiting on nobody, an asset with no owner). R8: "fog of war" (neglected pieces fade, a daily recon strip). |

---

## 2. Direction: the Ring and Sector Table

**The concept.** Home becomes a round table seen from above, like a radar scope on a map table. Two things you already store decide where every piece sits, so nothing has to be invented:
- **Rings = stage.** The inner ring is **Now**, the middle ring is **Soon**, the outer ring is **Later**. Done leaves the table ("Show done" still lives in the lists).
- **Sectors = spheres.** Each of your spheres is a wedge around the table, like slices of a pie. Sub-spheres are smaller slices inside their parent wedge. A piece that belongs to two spheres sits on the line between them (R8).
- **Pieces = subjects** (a person, organization or asset). Tasks ride on their subject as small flags. Shape says type: person round, organization square, asset diamond. Stage is shown by the ring, and by the same full / half / faint strength the cards use today.
- **The Rail** is the dimmed band around the outside, beyond Later. It holds pieces that are available but not in play.

**How a piece gets its ring.** A subject's ring is the most urgent of its own stage and its Now, Soon or Later tasks (R8). So new Now work pulls a piece inward on its own.
- **Exception for older records:** people and organizations with no stage stored count as "Now" in the code (`stages.js`). On the table, a subject with no stage set and no Now tasks does **not** go in the Now ring. It goes to the Rail as idle. Only subjects with Now tasks or a pin sit at the centre.

**Where Front sits.** At the **centre**, as the **Front circle**: your up to five pinned subjects. A pinned piece sits there once, whatever its ring would be, and carries a small stage mark (full, half or faint). It is not repeated in the rings, so every piece appears exactly once. The pins use the existing `now_marks` collection, so they are the same on phone and computer.

**Sphere focus = lighting, not a filter.** The existing sphere switcher at the top of every screen becomes the light:
- The focused wedge widens and is full bright.
- Overlapping spheres stay next to it at half bright.
- Unrelated wedges shrink to thin slivers but are still visible (R8).

This keeps your rule that focus weighs things and never hides them. A sliver with a count ("Hobby: 6") still tells you something is there.

**Large monitor.**
- The whole table is in view at once, with all sectors and all rings.
- Top strip: date, the one most pressing line, the sphere switcher, and three small figures (cash, runway, overdue).
- Front circle in the centre, the Now, Soon and Later rings around it, the Rail around the outside.
- Throw it: a docked bar at the bottom.
- Tap a piece: its links light up and a side panel opens with its record. Dash opens as a sheet.
- The four bottom doors stay, for drilling into files.

**Phone (opens on the table, with Throw docked).**
- **One sphere at a time.** It shows the focused sector as a fan opening upward from the Front circle at the bottom centre, like a radar slice. The Now ring is the band nearest Front, then Soon, then Later, then the Rail as a dimmed arc at the top.
- **Swipe left or right** to turn to the next sphere, with slivers of the neighbours at the edges.
- **Pinch out** for a small overview of the whole table showing only counts per sector.
- **Moving:** long-press a piece to pick it up, then tap the ring, the Front circle or another piece where it goes. A swipe up or down on a piece moves it one ring in or out. Drag is optional.
- **Throw** is docked just above the bottom bar. The four doors stay below it.

**How pieces move, and what changes in the data.** One gesture, one meaning, shown before you let go.

| Move | What changes |
| --- | --- |
| Across rings, inward or outward | The stage: Later ↔ Soon ↔ Now. For a task token, the task's stage (`tasks.state`). For a subject, its own stage (`stage` on assets, people and organizations). |
| Subject outward while it still has Now tasks | Asks first: "Push its 3 Now tasks to Soon too?" (R8, still open decision 5). |
| Into the Front circle, or out of it | Pins or unpins the subject (`now_marks`). |
| Onto another piece | Creates a link: a task to an asset, person or organization (`asset`, `organization`, who does it). A preview and confirm come first. |
| To Done (the outer edge) | Asks first. This is the only move that does. |
| Within the same ring and sector | Nothing. Position inside a band is automatic. |

Dragging across a sector boundary is **not** a change of sphere in this plan. A task's spheres come from its organization, and a subject's spheres are set on its record. It is easy to do by accident.

**How available but unused pieces surface.** Not a list and not a search box.
1. **The Rail is always drawn**, dimmed, split by sector. Pieces in it are ghost tokens or, when there are many, a count per sector ("Business: 14 people, 6 assets").
2. **Qualified, not raw.** Rail rules, worked out from existing records: Soon or Later tasks that are unassigned or ready; people, organizations and assets linked to something at Now but not active themselves; waiting-on and overdue items; assets flagged for attention. Each shows why it's there. "Not currently engaged" is never shown as "confirmed free" (R7, R10).
3. **Spotlight on touch.** Tap any piece and everything linked to it brightens, including its Rail pieces.
4. **Dangling ends** (R10): a task waiting on nobody, a Now task with no organization, an asset with no owner. These are marked in the Rail.
5. **Type-to-light find (Phase 4):** type a name and the piece pulses where it sits. If it is in the Rail or another sector, the table pans or turns to it.

**The risk of a busy layout, and how to handle it.** A round table can fill up fast: many spheres, many pieces, crossing labels.
- **Fixed places.** Each piece sits at a fixed spot inside its sector and ring, worked out from its record ID (R8). Pieces don't jump around between visits, so you learn where things are.
- **Labels only where they matter.** Front and Now show names. Soon shows short names. Later and the Rail show counts until you zoom in or tap the sector (R8, like map labels).
- **Cap per band.** A band that would crowd shows its top pieces plus "+7 more", which opens the sector zoomed in.
- **Slivers for unrelated spheres.** Many spheres don't mean many crowded wedges.
- **Crowded Now.** A soft limit on the Now ring. When it's full, the ring says "14 at Now: over capacity" instead of shrinking the text (R10).
- **Lines only on selection.**
- **Sectors that are too thin for the phone.** The phone never shows all sectors at once, only the focused fan.
- **Accessibility.** Every piece is a real button with a name a screen reader can read. A "List" toggle shows the same pieces as the existing ranked lists.

**Optional fallback: flat zones.** If the rings prove hard to read on real data, the fallback is the flat table from the first draft: a Front row, a Now field and the Rail along an edge, stacked top to bottom on the phone. It uses the same pieces, rules and moves, so switching does not touch data. The check comes at the end of Phase 1, tested against your real record counts.

**Honest caveats from the code.**
- **No drag code exists today**, and no drag library is installed. Phase 2 builds tap-to-move first, then pointer-based drag on desktop (browser drag-and-drop doesn't work on touch).
- **Ring drawing needs new layout code.** Placing pieces in a ring-and-sector grid is new. It can be plain SVG or HTML positioned with maths, with no map library.
- **Every save reloads all collections** today (about 56 refresh calls). A move has to update the screen at once, then save, or the table will feel slow.
- I couldn't check how many records your live account has. Test with real counts early in Phase 1.

---

## 3. Audit items against the direction

Numbers are from your `audit-recommended` list.

**Phase 0: approved, under way with another worker.**
- **2. Hide unfinished screens.** Testers and the signed-out sample hit them first.
- **3. Sign in button on locked pages.** A small fix on screens that stay.
- **4. Hide account delete.** A red button that doesn't work is a trust problem.
- **5. "Set on selected" greyed out.** A bulk screen that stays.
- **6. Bigger tap areas.** The done tick on task cards will be on every table token.
- **7. Accessibility scan.** A baseline now, and again after each phase.
- **8. Tighten the bulk history rule.** One tiny migration.
- **10. Legend on the ownership tree.** Small, and the tree stays in the filing system.
- **Your call: asset total first, and drop cents on large amounts.** Both are on filing screens. Still open (decision 8).

**Fold into the war-room work.**
- **1. Menu on detail screens.** Do it with the side panel in Phase 1.
- **9. Show a task's stage once.** Settle one stage look for the table and the lists together.
- **11. Wider desktop pages.** Decide the width when detail pages become the side panel.
- **14. Tidy fonts and colours.** The table needs a small scale (stage = ring and strength, type = shape, sphere = sector and hue).
- **15. Load less on each save.** Moves must feel instant, so this is a Phase 2 requirement.
- **16. Screen tests and cleanup.** Add a screen test for the table.
- **Your call: short hints for Throw it, KEY, Front and Endeavor.** Write them once the table is on screen. "Rail" is now settled.

**Made moot by it.** Nothing outright. None of your items sit on the Home screen the table replaces. The bottom doors stay, so nothing about them changes.

**Drop (for now).**
- **12. Labels on the level bars.** You said to wait for testers.
- **13. Onboarding steps and Forgot password.** Invite-only, and email isn't set up on the server.

---

## 4. Phased build path

Each phase ships on its own with your normal commit, push, merge and release flow. The old three-panel Home stays reachable until Phase 5.

| Phase | Delivers | Data or schema |
| --- | --- | --- |
| **0. Quick audit fixes** (approved, under way) | Items 2, 3, 4, 5, 6, 7, 8, 10 from section 3. | One small migration (wave 31): tighten the `bulk_ops` update rule. |
| **1. The ring and sector table, read-only** | Home as a round table: Front circle in the centre; Now, Soon and Later rings; sphere sectors that widen and dim with the focus; the dimmed Rail outside with pieces or counts. Phone: one sector as a fan, swipe between spheres, pinch out for counts, Throw docked. Tap a piece to light up its links and open its record in a side panel (phone: bottom sheet). A "List" toggle and a "Classic home" switch. Tested with real record counts. | None. New layout and rule logic reads existing records (`nowWork()`, stages, spheres). |
| **2. Move pieces: stage and pin** | Long-press or tap to pick up, then tap to drop, on phone and desktop. Then drag on desktop. Across rings = stage, into or out of Front = pin, confirm on Done, undo on all, instant on-screen updates. | None. Uses existing stage fields and `now_marks`. |
| **3. Link by dropping** | Drop a piece onto another piece with a preview and confirm. Dangling ends marked in the Rail. | None expected. I'll flag it first if one link type is missing. |
| **4. Find and Rail smarts** | Type-to-light find: type, the piece pulses, and the table pans or turns to its sector. A daily recon strip of neglected pieces, with snooze. | Optional: one date field on `now_marks` (`snoozed_until`), wave 32. |
| **5. Decide and retire** | Review the rings against the flat-zone fallback on real use. Retire the three-panel Home once you're happy. | None. |

---

## 5. Still open

5. **Moving a subject out of Now while it still has Now tasks.** Ask whether to push the tasks too (my pick), or never touch tasks?
6. **Rail rules and size.** Approve the qualified rules in section 2 and a cap of 8 to 12 visible pieces, with counts for the rest.
8. **The two "Your call" filing items:** asset total first, and dropping cents on large amounts.
