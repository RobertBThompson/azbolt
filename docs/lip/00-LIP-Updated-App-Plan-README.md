# LIP — Updated App Plan — 2026-12-09

## What these documents are

Three updated plan documents for LIP, Robert's Thompson Naef app at lip.tn12.org. They replace the old concept, roadmap, and analysis as the working plan, while keeping the parts of those documents that are still correct.

- **01-LIP-App-Concept-Updated.md** — What LIP is, in plain language: the product, the three questions it answers, the map as the primary interface, what it measures, the core loop, the home screen, profiles as report cards, and the object model underneath.
- **02-LIP-Path-Forward-Updated.md** — How to build it, in phases: from the finished mockup, through a SvelteKit PWA conversion, the data and scoring engine, the MVP loops, beta and calibration, to launch.
- **03-LIP-Platform-Analysis-Updated.md** — What is strong in the design, where it can still go wrong, and what to do first — updated with what the live site actually showed on 2026-12-09.

Each document opens with a short "What changed in this update" note naming what was superseded. Figures, names, colours, and examples from the old documents are kept where they are still correct; nothing new has been invented beyond the mockup and the old documents.

## What the mockup is — and is not

The interactive redesign mockup built on 2026-12-09 (artifact slug `lip-redesign-mockup`) is a **design mockup, not the production app**.

- It is plain, single-file HTML/CSS/JS. It is **not** Svelte, and it is **not** a PWA: it has no app manifest, no service worker, and no offline or install behaviour.
- It **is** responsive: at phone width (390 px) the Home view measured 0 px horizontal overflow. Other views were not separately measured at phone width, and that check still needs doing after conversion.
- It keeps LIP's dark teal / warm paper / serif system and the Measure–Verify–Act structure, and it fixes, in the mockup only, the problems found on the live site: Evidence opens in place instead of 404ing, the compass is square with labels fanned out so they do not overlap, you appear on the map only after taking the quiz, Jane Mercer is "Candidate · U.S. Senate" everywhere, the Act gate has no bypass, and tn12.org links are in the header and footer.
- The live site at lip.tn12.org has **not** been changed. Its Evidence links still 404 there; the fix exists in the mockup only.

Robert chose on 2026-12-09 to keep the mockup as a design mockup for now. The updated Path Forward (document 02) therefore treats conversion to a **SvelteKit PWA** as the next build phase — not Flutter, and not React/Next.js, as the old roadmap said. The Supabase / PostgreSQL backend from the old documents is kept.

## The purpose of LIP, in one sentence

**LIP is a social political map: open the map, see where everything leans, follow the evidence, see where the money goes, let the community speak, and decide what to support or boycott.**

## How to use these documents

- Read document 01 first if you want to understand or explain the product.
- Read document 02 first if you are about to build it.
- Read document 03 first if you are deciding what to fix, cut, or test before launch.
- When a detail in an old document conflicts with one of these three, these three win. The old files remain the record of where the plan came from; they are not the current plan.
