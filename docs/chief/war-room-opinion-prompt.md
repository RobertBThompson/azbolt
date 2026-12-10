# Chief: a request for your opinion on the front end

Chief already has a solid filing system behind it. Now we want to rethink what you see in front of it. Part 1 describes how Chief works today, and Part 2 sets out the challenge. The questions at the end come with a fixed answer format so the replies are easy to compare.

---

## Part 1: What Chief is today

Chief is a personal command app for one person (the "Chief"). It keeps track of their **people, tasks and assets**, and today it works as a very good filing system. You can drill down from the big picture to a single record, adjust anything, and keep track of where it stands. It runs as a web app that installs on a phone (a PWA) and also opens in a desktop browser.

**How the filing system is organized**

- **Spheres** are areas of a life, such as Family, Business, Church or Career. You create your own and can nest sub-spheres under them. A switcher at the top of every screen sets the *focus*: records in the focused sphere come first, records in closely overlapping spheres show dimmer, and unrelated ones step aside.
- **People and organizations** are the directory. Every person is also an organization of one, so people and organizations are one kind of record seen through two lenses. An organization page gathers its spheres, members, endeavors, open tasks and the assets it has rights in. A person has a Friend side (closeness, contact) and an Associate side (role, work, tasks).
- **Tasks and endeavors** are the work. An endeavor is a larger piece of work that belongs to one organization and holds tasks. A task can be tied to an organization, an endeavor, an asset, and whoever does it. It can also have a due date, effort and impact levels, and a "waiting on" note.
- **Assets** are things owned or held. They are grouped into categories and groups, and an asset can sit inside another. Each asset records who holds it, what it is worth, debts against it, proof on file and a timeline. Ownership links record who owns or manages what.
- **Notes** is an outline: one line per thought, nested by indent.

**Tracking: stages.** Tasks, assets, people and organizations each carry a stage: **Now, Soon, Later, or Done**. Lists are one ranked list in that order, so Soon and Later are never hidden behind tabs. Each card's left edge shows its stage: full colour for Now, half for Soon, faint for Later.

**Getting things in.** From any screen you can "throw" a thought in plain words. Later, in **Update it**, you say what it is (a task, asset, person, organization or a link between records) and what it ties to.

**Drilling down.** The bottom bar has four doors around the Home button. **Sphere** is the sphere hub: your spheres as a tree, your plans, and each sphere's organizations with their endeavors and assets. **Action** lists every open task, ranked Now → Soon → Later. **People** is the directory. **Asset** leads to assets by group and category, money and ownership. From any of these you go deeper into a single record, where its links and related tasks are laid out and can be edited in place. Three round shortcuts under the Home mark open **Notes**, the **Game** (a separate strategy game that never changes your records) and the **Calendar**.

**The homepage.** The top shows the day and date, plus one line naming the most pressing thing, such as an overdue task. Below that are three panels:

- **Jot**: *Throw it* (capture a thought fast) and *Update it* (finish and file it).
- **Now**: the live work, not a list of records. Every task at Now is gathered under its *subject*, meaning the asset it's about, the person it's with, or the organization it's for. Work that ties an asset, a person and an organization together comes first. **Front** holds up to five subjects you pin yourself, and a pinned subject stays even when it has no Now work. Each subject is a compact card with its Now tasks and small icons to call, text, add a task or pin.
- **Dash**: a read-only view of where you stand. It shows net worth, cash this month, assets needing attention, task counts (Now, Soon, Waiting) and runway for organizations.

On a phone you see one panel at a time, starting with Jot, and switch with tabs. On a wider screen, Jot keeps the left column while Now or Dash shares the right. On a large monitor all three show side by side.

---

## Part 2: The challenge

**The filing system stays as the backend.** It is good at keeping every person, task and asset, along with their links, stages and history. We are not replacing it.

**The front end should not be a dashboard for a filing system. It should be a command center, a war room.** A war room has no filing cabinets, and no menu of ways to get into them. It has charts, diagrams, lines and pieces you can move. It's visual, and the mind works with what's in sight.

**Today's gap, as an example:** right now there is no working way to search for a person, a task or an asset. The only way to find one is to go look for it in the filing system. But adding a search box to the front page is **not** the task. The task is to design the UI and UX of a command center: a room that brings the *Now* pieces into view, and also shows what is *available*.

> The worst thing that can happen in a war room is not knowing about a piece that could have won you the war.

**The PWA challenge:** on a large monitor you can lay out a quadrant diagram and move your battleships and troops around. That's much harder on a small phone. The same structure has to work on both, built on top of the existing filing system.

---

## Questions for you

1. **Core visual metaphor or layout.** What should the war room look like: a map or board, quadrants, a situation table, a timeline, something else? Why that one?
2. **Always in view versus on demand.** What should always be visible, and what should be brought up only when needed? How is it brought up?
3. **Showing what's available.** How can the room reveal pieces that exist but aren't in use (people, tasks or assets not at Now) without turning back into a filing cabinet or a search box?
4. **Moving pieces.** How should pieces be moved (drag, tap, swipe)? When you move a piece, what should that mean in the data: changing its stage, pinning it to Front, linking it to a person or asset, or something else?
5. **Large screen and phone.** How should the two experiences differ while staying one system?
6. **Connecting people, tasks and assets.** How should the links between them be shown visually: lines, grouping, proximity, colour, layers?
7. **What to build first.** What is the smallest first version that would feel like a war room?
8. **Pitfalls.** What should we avoid?
9. **References.** Which existing products, games or patterns should we look at, and what should we take from each?

### Please answer in this format

**1. Core visual metaphor:**
**2. Always in view / on demand:**
**3. Showing what's available:**
**4. Moving pieces (and what it means in the data):**
**5. Large screen vs. phone:**
**6. Connecting people, tasks and assets:**
**7. Build first:**
**8. Pitfalls:**
**9. References:**
**One-sentence summary of your recommendation:**
