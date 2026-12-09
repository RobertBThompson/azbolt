# LIP — design and spec reference

Source material for `apps/lip`. The implementation should track these, and
these should be updated in place rather than forked into new versions.

## Current plan (2026-12-09) — these win over everything below

| File | What it is |
| --- | --- |
| `00-LIP-Updated-App-Plan-README.md` | Index to the updated plan: what each document is, what the mockup is and is not. |
| `01-LIP-App-Concept-Updated.md` | The product in plain language: the three questions, the map as the primary interface, what LIP measures, the core loop, profiles as report cards, the object model. |
| `02-LIP-Path-Forward-Updated.md` | How to build it, in phases. **Phase 2 (convert the mockup to a SvelteKit PWA) is the current build spec.** Also: component library, mode treatments, tokens, ERD, live-site fixes as requirements. |
| `03-LIP-Platform-Analysis-Updated.md` | Strengths, risks, and what to do first — updated with the 2026-12-09 live-site review. |
| `LIP-redesign-mockup.html` | The interactive redesign mockup (single-file HTML/CSS/JS). The design and behaviour reference for Phase 2 — not production code. Open it directly in a browser. |

Stack (doc 02, final): Svelte / SvelteKit PWA only, Supabase / PostgreSQL backend.

## History — superseded, kept as the record

| File | What it is |
| --- | --- |
| `LIP_App_Concept.pdf` | Original concept: the two-axis spectrum, what LIP measures, the apply-up attribution model, boycott triggers, object model. |
| `LIP_Wireframes_v1.pdf` | 28-screen wireframe spec with per-screen states, components, and edge cases. |

When a detail in these conflicts with the current plan above, the current plan wins.

## Carry-forward rules the code must not quietly break

- Three outputs per object (Expressed Position, Support Footprint, Boycott
  Pressure) are never collapsed into one score or one dot. Only Expressed
  Position is plotted on the compass.
- Opposing support weights are never averaged into Center.
- Measure / Verify / Act are differentiated structurally, not by hue alone.
- Coverage below 40% renders Provisional; contested measurements render as
  a range, never a point.
- No assumed lean: nobody gets a "You" dot or a lean label before the quiz.
- The Act gate has no bypass of any kind: joining opens only when every
  gate condition is met.
