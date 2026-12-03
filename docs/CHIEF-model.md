# CHIEF — The Plates of [User]

*A model document to edit and build from. Draft 2, 27 Nov 2026, built on your outline.*

> **How to read this.** Each section opens with **Your words**, quoted from your outline (only
> obvious typos fixed). The build-out below it keeps your points and adds definitions, Book of
> Mormon support, ties, examples, and what's built versus new. Anything already decided points to
> its decision number in `docs/chief-decisions.md`. Anything marked **Proposal** is not decided yet.
> Open questions are in section 11.

---

## Contents

1. CHIEF (Plates of)
2. Spheres (Life Brackets)
3. Commandments: Endeavors and Rules
4. People: Relationships, Inner Circle, Organizations
5. Assets (Talents)
6. Opposition, Enemies, Issues, Hurdles
7. Prosperity: the measure of increase
8. The Dashboard: To-dos and Not-to-dos side by side
9. The Relationship Map
10. Fixed parts carried over from current decisions
11. Open questions
12. Gap list: model vs. build
13. Scripture index

---

## 1. CHIEF (Plates of)

> **Your words:**
> - I would consider the CHIEF app an example of "plates" found in the Book of Mormon. However,
>   that would sound like a collection of information, a journal, notes, etc. CHIEF is not
>   REMNOTE or any other "collection only" application.
> - What we're doing is taking the "plates" concept from the Book of Mormon and expanding it to be
>   interactive. CHIEF is an interactive model of organization.
> - King Benjamin speaking of the brass PLATES said "we need these". Why? Because of an enemy or
>   opposition? Yes, that being forgetfulness or ignorance. The plates of brass served as a
>   reminder. As he said, "were it not for these things" their situation would have been
>   bad...ignorance, unbelief, etc.
> - But Lehi could have just relied on his memory and what he knew from his time at Jerusalem, etc.
>   No, King Benjamin said that wouldn't be possible. That would be a reliance on memories. Those
>   tend to fade and then have other issues.
> - We don't have the plates of brass so we don't [know] exactly how it was composed. I would
>   guess similar to the other ancient records like the Book of Mormon and Bible....many spheres
>   colliding and taking the best ministry parts.
> - Chief is "The plates of [user]" yet an interactive collection [of] data, not just a collection
>   of data. As you'll see by the following relationships.

### 1.1 Definition

**CHIEF is the plates of its user, the Chief.** It is an **interactive model of organization**:
the connected record of a Chief's spheres, commandments (endeavors and rules), people and
relationships, organizations, assets, and the opposition against them.

**CHIEF is not RemNote.** A collection-only app (notes, a journal, a database) stores things and
waits. CHIEF stores things *so that they act on each other*: a commandment drives an endeavor, the
endeavor's tasks increase an asset or a relationship, a rule holds the line against opposition,
and the Dashboard keeps all of it before your eyes. The relationships between the parts are the
product, not the records themselves.

### 1.2 Why plates: the first enemy is forgetfulness

Your reading of King Benjamin is the foundation. He taught that without the brass plates "we must
have suffered in ignorance" (Mosiah 1:3). The plates were the defense against an enemy:
**forgetfulness and ignorance**. "Were it not for these things... even our fathers would have
dwindled in unbelief" (Mosiah 1:5).

**Memory alone would not do.** Lehi had lived in Jerusalem and knew the law, yet Benjamin says
"it were not possible that our father, Lehi, could have remembered all these things, to have
taught them to his children, except it were for the help of these plates" (Mosiah 1:4). Memories
fade and then carry other problems (distortion, the "traditions of their fathers, which are not
correct," Mosiah 1:5). That is why CHIEF exists: the Chief's memory is not a reliable record of
every commitment, asset, relationship, deadline and threat.

The same warning shows up when life is good: "at the very time when he doth prosper his
people... then is the time that they do harden their hearts, and do forget" (Helaman 12:2). CHIEF
has to be most useful when things are comfortable, not only in a crisis.

### 1.3 Why interactive: before your eyes, and acted on

Benjamin didn't stop at "keep the plates." He wanted the commandments "always before our eyes"
(Mosiah 1:5), and his sons to "search them diligently, that ye may profit thereby" (Mosiah 1:7).
A record on a shelf doesn't do that.

The Liahona is the picture of an interactive record. Its pointers "did work according to the
faith and diligence and heed which we did give unto them," and its writing "was written and
changed from time to time" (1 Nephi 16:28–29). When the people "were slothful, and forgot... they
did not progress in their journey" (Alma 37:41).

**For CHIEF:** the Dashboard, Action and Asset screens are the pointers. They respond to what you
do, and they go quiet or drift when you stop giving heed.

### 1.4 How the plates were composed: many spheres colliding

We don't have the brass plates, so we don't know exactly how they were put together. Your guess,
that they were like the Book of Mormon and the Bible, "many spheres colliding and taking the best
ministry parts", matches how the Book of Mormon describes itself:

- Nephi kept two sets of plates, one for ministry and one for history (section 2).
- Mormon abridged the large plates, then found the small plates and added them "for a wise
  purpose" (Words of Mormon 1:3–7). He "cannot write the hundredth part" (Words of Mormon 1:5).
- Jacob was told to write only "a few of the things which I considered to be most precious"
  (Jacob 1:2).

**For CHIEF:** the record is the meeting point of many spheres. Each sphere brings its own
history, and the Chief keeps the "ministry parts" (what matters for building) in front. Not
everything belongs on the plates. Everyday bank transactions stay with banks (decision 32), and
social and team activity stays in CHAIM (decision 11). What *is* recorded is never thrown away
(decision 1), because it is kept "for a wise purpose" (1 Nephi 9:5).

### 1.5 The keeper, and handing it down

- Each keeper was personally responsible: "I, Nephi, had kept the records upon my plates, which I
  had made" (2 Nephi 5:29). In CHIEF, every record belongs to one account and is walled off
  (decision 11).
- The plates were "handed down from one generation to another" (1 Nephi 19:4; Jacob 1:3;
  Alma 37:4). CHIEF plans for inheritance: the whole account goes to chosen heirs, as a takeover
  rather than shared access (decision 11; not designed yet).

### 1.6 What's built

| Part | Built as |
|---|---|
| The Chief | `users` account, plus the Chief's own organization (`is_chief`) |
| Private plates | Owner-scoped rules on every collection (decision 11) |
| Nothing discarded | Jots are kept as notes and links (decisions 1, 19); ended links stay as history (27, 29) |
| Before your eyes | Dash, Action, Asset board (decisions 22, 37–41) |
| Handing down | Planned only (decision 11) |

---

## 2. Spheres (Life Brackets)

> **Your words:**
> - Consider the two spheres (MINISTRY, HISTORY) in the following scripture:
>   - In 1 Nephi 9:2–4, he states that the plates on which he is writing (the small plates) are
>     not for a full historical account. Instead, "I have received a commandment of the Lord that
>     I should make these plates, for the special purpose that there should be an account
>     engraven of the ministry of my people. Upon the other plates should be engraven an account
>     of the reign of the kings, and the wars and contentions of my people; wherefore these plates
>     are for the more part of the ministry; and the other plates are for the more part of the
>     reign of the kings and the wars and contentions of my people."
>   - Was there overlap? Yes.
>   - In 1 Nephi 19:1–5, he elaborates that the first (large) plates contain the fuller record of
>     his father, the journeyings, genealogy, proceedings, wars, contentions, and destructions,
>     while the second set (small plates) was commanded for "the ministry and the prophecies, the
>     more plain and precious parts of them" and the "more sacred things."
>   - In 2 Nephi 5:28–33, about 30 years after leaving Jerusalem, the Lord commands him to make
>     the additional plates for things "which are good in my sight, for the profit of thy
>     people." He notes that anyone wanting the more particular history should consult the other
>     plates. Thus we see a division in spheres.
>   - In Jacob 1:1–4, Jacob records Nephi's commandment that the small plates should hold only a
>     few of the most precious things (sacred preaching, great revelations, or prophesying), while
>     the history of the people belongs on the other plates. Again, the two spheres.
>   - Is "WAR" a sphere? Yes, it is sphere. POLITICS is also a sphere. How they flow in a tree may
>     be general and top-level, or many branches. "WAR NUMBER 5" is a sphere, most likely under
>     the sphere "WAR"

### 2.1 Definition

A **sphere** is a bracket of life: a domain the Chief keeps a record of and acts in. Nephi's
plates show the pattern. **Ministry** and **History** were two spheres, kept on separate plates
by commandment, each with its own purpose, and they **overlapped**.

- The small plates: "the ministry and the prophecies, the more plain and precious parts of them"
  (1 Nephi 19:3), "that the more sacred things may be kept" (19:5).
- The large plates: "the reign of the kings, and the wars and contentions" (1 Nephi 9:4), the
  "journeyings," "genealogy" and "proceedings" (1 Nephi 19:1–2).
- Overlap: both carry Lehi's record and Nephi's prophecies (1 Nephi 19:1–2). And "if my people
  desire to know the more particular part of the history... they must search mine other plates"
  (2 Nephi 5:33). One sphere points into the other.
- Jacob 1:2–4 repeats the division: the precious things on these plates, the history "upon his
  other plates."

**For CHIEF:** a sphere decides **what is in focus and what kind of record it is**, not whether a
thing exists. Two spheres can share people, organizations and assets. That's overlap, and CHIEF
already models it (decision 10).

### 2.2 Spheres can be anything a life is divided into, including WAR and POLITICS

Your outline settles this: WAR is a sphere, and so is POLITICS. Spheres aren't limited to the
usual seven (decision 24: any sphere can be added or deleted). Examples:

- **Ministry:** church callings, service, teaching.
- **History:** family history, the record of what happened.
- **War:** contests and conflicts, such as lawsuits, competitive fights or defending an asset.
- **Politics:** government, regulation, elections, the community's laws (this ties directly to
  opposition in section 6).
- Family, Business, Health and the rest.

### 2.3 Spheres form a tree: War > War Number 5

"How they flow in a tree may be general and top-level, or many branches." A sphere can sit at the
top, or under another. **War Number 5** is a sphere under **War**.

The Book of Mormon reads this way too. The Nephite wars are one long sphere made of distinct
campaigns, each with its own captains, cities and fortifications (Alma 43–62).

**Proposal for how the tree works:**

- A sphere has an optional **parent sphere**. Branches can go as deep as you need.
- Focusing a parent includes its children (focus War: all the wars). Focusing a child narrows to
  it (focus War Number 5: only that campaign).
- A child inherits its parent's overlaps unless it sets its own.
- A child gets its own "Build" endeavor (decision 37), for example "Build War Number 5" (or
  something more fitting, like "Win War Number 5"; see open question 2).

### 2.4 Ties

- **Sphere → Organization, Person.** Only people and organizations sit in spheres. Everything else
  reaches a sphere through an organization (decision 16).
- **Sphere ↔ Sphere.** Overlap of 50%, 25% or none (decision 10). Ministry and History would
  overlap.
- **Sphere → Parent sphere.** The tree (new).
- **Sphere → "Build <Sphere>" endeavor.** The default to-do for every sphere (decision 37).

### 2.5 What's built vs. new

| Part | Status |
|---|---|
| `spheres` (name, color, icon, sort) | Built |
| `sphere_overlaps` (50, 25) | Built (decision 10) |
| Add or delete any sphere | Built (decision 24) |
| Build endeavor per sphere | Built (decision 37) |
| Parent sphere (the tree) | **New** |

---

## 3. Commandments: Endeavors and Rules

> **Your words:**
> - Many people consider commandments as from God only. However, I can command myself, correct?
>   Another person can command me. And, yes, God can command me. Whether you say "ask",
>   "command", etc., the simple process is the same...you are given a "to do" or a "not to do".
>   That is now a matter of agency, time, etc. So there are two general parts of
>   CHIEF...ENDEAVORS (TO DO COMMANDS) and RULES (NOT TO DO COMMANDS). The focus is generally on
>   the "TO DO" in CHIEF. "NOT TO DO" commands are rules that are set, but there is less
>   interaction. Since CHIEF is interaction, this is the interaction of "TO DO" commands.
> - ENDEAVORS (TO DO, COMMISSION): Goals, higher level
> - TASKS (SUB OF ENDEAVORS, TO DO, COMMISSION): Objectives, lower level tasks
> - RULES (NOT TO DO, OMISSION)
>   - This part will need to be added to the CHIEF model, and it will tie closely with
>     opposition, enemies, etc. However, these are more boundaries that keep the ENDEAVORS and
>     building of ASSETS and RELATIONSHIPS moving forward.

This is the heart of the model, and the tie you said must be strongest.

### 3.1 What a commandment is

A **commandment** is anything you are given to do or not to do. It can come from three sources,
and the process is the same for all of them:

| Source | Example to do | Example not to do |
|---|---|---|
| **I command myself** | "Pay off the house by 2035" | "Don't take on new debt this year" |
| **Another person commands me** (an employer, spouse, client, the law) | "Deliver the Q1 report" | "Don't forget to pay your taxes" |
| **God commands me** | "Serve your fellow beings" | "Thou shalt not steal" |

Whether it's called "ask," "command" or "assign," you receive a to-do or a not-to-do. What happens
next is **agency and time**: "the Lord God gave unto man that he should act for himself"
(2 Nephi 2:16), and "men are free... to choose" (2 Nephi 2:27).

So CHIEF has **two general parts of commandment**, and no separate commandment record is needed:

| Part | Kind | Sin of… | Level | Interaction |
|---|---|---|---|---|
| **Endeavor** | To do | Commission (doing) | Goal, higher level | High: this is where CHIEF's work happens |
| **Task** (under an endeavor) | To do | Commission | Objective, lower level | High: the daily steps |
| **Rule** | Not to do | Omission (failing to) | Boundary | Lower: set once, watched, surfaced when it matters |

**Book of Mormon support**

- **A way is prepared.** "The Lord giveth no commandments unto the children of men, save he shall
  prepare a way for them that they may accomplish the thing which he commandeth them"
  (1 Nephi 3:7). A to-do commandment implies a way. The endeavor and its tasks are that way,
  written down.
- **You can't keep what you don't have written.** Nephi reasoned that his people "could not keep
  the commandments of the Lord... save they should have the law," and "the law was engraven upon
  the plates of brass" (1 Nephi 4:15–16). The brass plates were worth the danger because
  commandments have to be recorded to be kept (1 Nephi 5:21).
- **Keep and prosper.** "Inasmuch as ye shall keep my commandments, ye shall prosper"
  (1 Nephi 2:20; Alma 36:1; Mosiah 2:22). Keeping both parts (doing the endeavors and holding the
  rules) is what leads to increase (section 7).

### 3.2 Endeavors (to do, commission): goals

An **endeavor** is a goal at the higher level. It has an outcome, belongs to one organization, and
is made of milestones and tasks (decisions 16, 17, 20).

**The default endeavor is "Build <Sphere>."** When a sphere is created, its endeavor is created
with it: Sphere A gets "Build Sphere A" (decision 37). It's the foundation for setup. The Chief can
rename, adjust or delete it, and Chief won't recreate it.

**The olive tree (Jacob 5)** is the clearest picture of an endeavor in scripture:

| Jacob 5 | CHIEF |
|---|---|
| The purpose: "that I may bring forth again the natural fruit" (5:61) | Endeavor outcome |
| Pruning, digging, dunging, nourishing | Tasks |
| "Call servants... labor diligently with our might" (5:61) | People on the endeavor |
| "The Lord of the vineyard labored also with them" (5:72) | The Chief works alongside them |
| The trees and the vineyard | Assets |
| Checking the fruit, season by season | Review: did assets and relationships increase? |
| "The bad is cast away" (5:75) | Opposition removed; Done |
| "Ye shall have joy with me because of the fruit" (5:75) | Prosperity |

### 3.3 Tasks (to do, commission): objectives

A **task** is an objective at the lower level, a concrete step under an endeavor. It has a stage
(Now, Soon, Later, Done), may be waiting on someone (decision 8), and may be tied to an asset and
rated for effort and impact (decision 40).

- "By small and simple things are great things brought to pass" (Alma 37:6). Tasks are the small
  and simple things; endeavors are the great things.
- "All things must be done in order" (Mosiah 4:27): Now before Soon before Later.
- "The day of this life is the day for men to perform their labors" (Alma 34:32).

**On Action:** Now tasks appear under their endeavor, with "Build <Sphere>" first (decision 37).

**The strong tie, end to end.** Every completed task should be able to say what it increased:

```
To do (I command myself): "Provide for my family"
  └ Endeavor "Pay off the house by 2035"           (Family sphere, Household org)
      └ Task "Make an extra $500 principal payment" (Now, low effort, high impact, asset: Family home)
          └ Increase: Owed −$500 → Equity +$500 on Family home
```

```
To do (God commands me): "Honor thy father and thy mother"
  └ Endeavor "Build Family"
      └ Task "Sunday call with Mom"                 (Now, weekly)
          └ Increase: relationship with Mom (love, honor, time invested)
```

Today the task-to-increase link exists only for assets (decision 41). **New:** tying a task to a
person, so the increase can land on a relationship.

### 3.4 Rules (not to do, omission): boundaries

A **rule** is a not-to-do commandment. It isn't worked on the way an endeavor is. It's **set**,
and it **holds a boundary** so the endeavors, and the building of assets and relationships, keep
moving forward. Rules "keep the enemies and opposition and problems in check" (your words in
section 4). There is less interaction with rules, because CHIEF's interaction is mostly the to-do
side. But some rules are just as important on the Dashboard as any to-do (section 8).

**Example from your outline: taxes.** "Thou shalt pay your taxes" sounds like a to-do. It is
actually a **rule**, because the real wording is **"thou shalt not forget to pay your taxes."**
That is a not-to-do. If it is broken, it hurts both assets (penalties, interest, liens) and
relationships (integrity, a spouse who co-signs the return, a business partner). This is how rules
and opposition are built into the model.

| Field (proposal) | Taxes example |
|---|---|
| Rule (not to do) | Thou shalt not forget to pay your taxes |
| Source | Another (the government) commands me |
| Organization | The Chief's own organization; a second rule on the LLC for its return |
| Watch date | April 15 every year, surfacing 60 days before |
| Guards | Main account (Money), the house (a lien), integrity in relationships |
| Opposition it holds back | Government as enemy through regulation, penalties (section 6) |
| Kept / broken history | 2025: kept Apr 9. 2026: kept Apr 14 |

**Other rules:** don't forget the tithing; don't let the homeowner's insurance lapse; don't let the
Main account balance go stale (already a review cadence, decision 32); don't take on new debt
without a plan; don't let a week pass without a date night.

**Rules and endeavors work together.** A rule says what must not happen. Keeping it may need some
to-do work, such as "Gather 1099s." **Proposal:** when a rule's watch date comes near, CHIEF
*suggests* a to-do under the right endeavor, for the Chief to accept (open question 4). The rule
itself stays a not-to-do.

**Book of Mormon support for rules as boundaries**

- **Fortifications (Alma 48–49).** Moroni "had been preparing the minds of the people to be
  faithful" and built "small forts... banks of earth... walls of stone" (Alma 48:7–8). When the
  enemy came, "they were prepared for them" (Alma 49:8), and the Lamanites "knew not that Moroni
  had fortified" every city (Alma 49:13). Rules are the walls: set before the attack, mostly quiet,
  and decisive when tested.
- **Strengthen the weakest point.** "In their weakest fortifications he did place the greater
  number of men" (Alma 48:9). Rules should go where opposition is most likely to break through.
- **The Title of Liberty (Alma 46:12).** "In memory of our God, our religion, and freedom, and our
  peace, our wives, and our children." It's a written statement of what the boundary protects
  (open question 10).
- **Laws kept in order.** The Nephites chose judges "that ye may be judged according to the laws
  which have been given you by our fathers, which are correct" (Mosiah 29:25).

**Naming conflict:** "rules" in the build today means jot placement rules (`jot_rules`,
decision 28). Proposal: call those "Jot placement rules" in the UI, and keep "Rule" for not-to-do
commandments (open question 3).

### 3.5 What's built vs. new

| Part | Status |
|---|---|
| `endeavors` (name, organization, outcome, state, sphere), `milestones`, progress counted | Built (16, 17, 20, 37) |
| `tasks` (state, waiting on, priority, effort, impact, asset) | Built (8, 40) |
| Endeavor stages | Built as now/next/someday/done, unlike tasks and assets (open question 5) |
| Source of a commandment (self, another, God) | **New**, optional |
| `rules` (not to do, watch date, guards, kept or broken history) | **New**; the Rules screen is a placeholder (decision 22) |
| Task tied to a person | **New** |

---

## 4. People: Relationships, Inner Circle, Organizations

> **Your words:**
> - RELATIONSHIPS
>   - It is not enough to just have "Contacts", acquaintances. The idea here is to build
>     relationships, deep relationships. The most important metric about PEOPLE is the strength of
>     the relationship...love, integrity, honor, etc. This part was in the original plan of CHIEF,
>     and has not been built in. ASSETS increase and increase in value. PEOPLE increase and the
>     RELATIONSHIP with increase. Well, they can decrease and increase, but the whole goal of CHIEF
>     is that they increase. PROSPERITY from keeping the COMMANDMENTS (above) is the message in the
>     Book of Mormon, and in CHIEF is the active increase of ASSET/VALUE, PEOPLE/RELATIONSHIPS.
>     There are several dimensions to assets, and we've already started building those into CHIEF.
>     But there are also some dimensions to relationships, and we will build those in.
>   - THEREFORE, commandments (Endeavors) are there to see increase to relationships and assets,
>     quantity and quality depending on the focus, and of course RULES keep the enemies and
>     opposition and problems in check.
> - CHIEF PEOPLE focus is relationships and building relationships, the inner circle.
>   Organization is just the setup to work with assets. That's why the user solo can be an
>   organization.
>   - CHAIM app focuses on the teams and maneuvering the inner circle with outer circles in things
>     such as asset exchange, asset negotiations, claims matters, etc.
>   - In CHIEF I may move between my organizations to best build assets and relationships. In
>     CHAIM I will move between my connected organizations to best build assets and relationships
>     from my inner circle point of view.
>   - I may have silent contracts with my inner circle in Chief, and written contracts between my
>     organizations and outer circles in CHAIM, for example.
> - ORGANIZATIONS
>   - Organizations are connected to assets

### 4.1 Relationships, not contacts

A contact list records that someone exists. CHIEF records **the relationship**, and the point is
to build it. People are to relationships what assets are to value: both can increase or decrease,
and the whole goal of CHIEF is that they increase.

**The most important metric about people is the strength of the relationship.** Your outline names
**love, integrity and honor**, "etc." This was in the original plan for CHIEF and hasn't been
built. The people record today has only a free-text `relationship` and a contact `cadence`.

**Book of Mormon support**

- "When ye are in the service of your fellow beings ye are only in the service of your God"
  (Mosiah 2:17).
- "Think of your brethren like unto yourselves, and be familiar with all and free with your
  substance, that they may be rich like unto you" (Jacob 2:17). Relationships and assets increase
  together.
- "The servants did go and labor with their mights; and the Lord of the vineyard labored also with
  them" (Jacob 5:72). Deep relationships are built by working toward something together.

### 4.2 Relationship strength: dimensions

You named three. The rest are proposals to keep, rename or drop:

| Dimension | Question it answers | Increases when | Decreases when |
|---|---|---|---|
| **Love** (yours) | Do I act for their good? | Service given; tasks done *for* them | Neglect; harm |
| **Integrity** (yours) | Do we keep our word, including silent contracts? | Commitments kept both ways | A broken promise; a silent contract ignored |
| **Honor** (yours) | Do I respect them, publicly and privately? | Recognition; defending them | Contempt; gossip |
| *Time invested* (proposal) | Am I present? | Contact on cadence; tasks with them | Contact overdue |
| *Reciprocity* (proposal) | Does it flow both ways? | They give or serve back | One-way for a long time |
| *(your "etc.")* | | | |

**Proposal for how strength is recorded:**

- A **relationship check-in**: you rate each dimension (say 1 to 5), with a date. Like a valuation,
  it's dated and never overwritten, so the trend shows.
- Some signals can be counted for you: completed tasks tied to the person, contact against
  cadence, and kept or broken silent contracts.
- Strength shows as a trend (rising, steady, falling), not a leaderboard.
- An inner-circle relationship that's falling surfaces quietly on the Dashboard.

### 4.3 The inner circle

CHIEF's people focus is **the inner circle**: the relationships you're building closely, such as a
spouse, children, closest family and friends, and key partners. Everyone else is in the **outer
circles**, which CHAIM works with.

- **Proposal:** each person has an inner-circle flag (or a ring; open question 6).
- Inner-circle people get a cadence, relationship strength, silent contracts and tasks.
- Outer-circle people can still be on file in CHIEF (the directory), but CHIEF doesn't try to build
  those relationships in depth. That's CHAIM's work.

### 4.4 Silent contracts (new)

You may have **silent contracts with your inner circle in CHIEF**: unwritten agreements and
expectations. Examples: "I handle the yard, she handles the books." "Dad's truck is ours to borrow
whenever." "We don't make big purchases without talking first."

**Proposal:**

- A silent contract is a short statement between the Chief and one or more inner-circle people,
  optionally tied to an asset (the truck) or an organization (the household).
- It can carry to-do and not-to-do sides, like a small set of endeavors and rules.
- Keeping it raises **integrity**. Breaking it is an issue against the relationship (section 6).
- It's never sent anywhere. Written contracts with outer circles belong in CHAIM.

### 4.5 Organizations: the setup for working with assets

"Organization is just the setup to work with assets." People are the relationships. Organizations
are the structure that holds, owes and moves assets. And "organizations are connected to assets."

**That's why the solo user can be an organization.** The Chief's own individual organization holds
the Chief's share of everything (decisions 2, 3). People never own anything directly. Each person
stands behind an individual organization, the way an SSN owes taxes rather than the person.

Carried over:

- A household is its own organization, owned by the spouses' organizations (decision 14).
- Organizations own assets and other organizations through Owner shares of up to 100%, with no
  loops (decisions 5, 25, 31, 35).
- Organizations are what sit in spheres (decision 16). Endeavors belong to an organization
  (decision 16).

**In CHIEF, I move between my organizations** (individual, household, LLC, trust) to best build
assets and relationships. The ownership graph, net worth and runway per organization
(decisions 2, 14) are how CHIEF shows which one to work through.

### 4.6 CHIEF vs. CHAIM

| | CHIEF | CHAIM |
|---|---|---|
| Focus | Relationships and building them: the inner circle | Teams: maneuvering the inner circle with outer circles |
| Moving between | **My** organizations | My **connected** organizations (others' too), from my inner-circle point of view |
| Typical work | Building assets and relationships; endeavors, tasks, rules | Asset exchange, asset negotiations, claims matters, committees |
| Contracts | **Silent** contracts with the inner circle | **Written** contracts between my organizations and outer circles |
| Visibility | Private: only the Chief (heirs later) | Shared with the groups involved |
| Crossing over | Send-outs as snapshots; replies return to the @chief inbox (decisions 11, 23) | Receives send-outs; never reaches into CHIEF directly |

**Proposal:** relationship strength and silent contracts never leave CHIEF. A person in CHIEF may
carry a link to their CHAIM identity, but nothing from CHAIM changes a relationship rating on its
own.

**Note on written contracts already in CHIEF:** a lease or contract can be an asset in CHIEF
today (decision 6, Contract category), and claims hold proof such as titles and receipts
(decisions 12, 34). Owning the contract as an asset can stay in CHIEF, while negotiating and
signing it with an outer circle happens in CHAIM (open question 7).

---

## 5. Assets (Talents)

> **Your words:**
> - TALENTS
>   - Consider the parable of the Talents, what we do with talents to build assets.

### 5.1 Definition

An **asset** is anything held in stewardship that can increase or decrease in value: a house,
money, a share in a business, a car, a policy, a contract. It has dated valuations, an owner
organization, a category, and a stage of Now, Soon, Later or Done (decisions 4, 32, 36). "There
are several dimensions to assets, and we've already started building those into CHIEF": value,
owed, equity, liquidity, tangibility, parts, and claims as proof.

### 5.2 The parable of the talents (Matthew 25:14–30)

The parable is about **what we do with talents to build assets**:

- **Stewardship.** "Unto one he gave five talents, to another two, and to another one; to every
  man according to his several ability" (Matt. 25:15). Assets are entrusted, not just owned.
- **Increase through work.** "He that had received the five talents went and traded with the same,
  and made them other five talents" (25:16). The measure is growth in value and equity, through
  endeavors and tasks.
- **Accountability.** "After a long time the lord of those servants cometh, and reckoneth with
  them" (25:19). This is the review: what did each asset do this season? (open question 9)
- **Faithful in a few things.** "Thou hast been faithful over a few things, I will make thee ruler
  over many things" (25:21). Small and simple tasks (Alma 37:6) add up.
- **Fear buries talents.** "I was afraid, and went and hid thy talent in the earth" (25:25).
  Proposal: an asset left in Later with no endeavor or task for a long time is a buried talent,
  and CHIEF can point it out quietly.
- **Use it or lose it.** "Unto every one that hath shall be given... from him that hath not shall
  be taken away even that which he hath" (25:29).
- **Much given, much required.** (D&C 82:3.) Bigger assets carry heavier rules: insurance, upkeep,
  taxes.

The Book of Mormon adds the warning: increase "in gold, and in silver" can bring pride, ranks and
forgetting (Helaman 12:2; 3 Nephi 6:10–12). Riches are sought "for the intent to do good"
(Jacob 2:19).

**Talents as people's gifts (proposal).** "According to his several ability" also points to
people's gifts. CHIEF could record an inner-circle person's gifts (teaching, carpentry,
bookkeeping) to help with who to labor alongside on an endeavor. The Chief's own credentials can
already be intangible assets (`tangibility = Intangible`). See open question 8.

### 5.3 Stages: Now, Soon, Later, Done

Assets use the same stages as tasks (decision 36). **Now** assets are the focus. **Soon** are next.
**Later** are on the back burner, out of focus but still there. **Done** are no longer assets, only
a record of what was held. The sphere selects which assets are in view, and Now is the default.

### 5.4 Ties

- Asset ← Organization (Owner share). Organizations are connected to assets.
- Asset ← Endeavor and Task (the work that builds it; decisions 39–41).
- Asset ← Liability (owed against it, which reduces equity).
- Asset ← Rule (the boundary that guards it: taxes, insurance, upkeep).
- Asset ← Opposition (what threatens it: a lien, damage, regulation, a lawsuit).
- Asset → Sphere (through its owner organizations).
- Asset ↔ Relationship (shared use and silent contracts, like the borrowed truck).

### 5.5 Example: house and mortgage

- **Asset:** Family home, Real estate, Now. Valuation $485,000.
- **Owner:** Household organization, 100%. The household is owned 50/50 by the spouses'
  organizations.
- **Liability:** a $360,000 mortgage at 6.25% for 30 years, tied to the home. Owed $333,224.
- **Equity:** $151,776.
- **Payments:** Loan payment from the Main account, monthly (decision 33).
- **Endeavor:** "Pay off the house by 2035," under Build Family.
- **Rules:** don't forget the property tax (Nov 30); don't let the homeowner's insurance lapse.
- **Opposition:** a roof leak (an Issue); a rate reset (a Hurdle); a county regulation (an Enemy
  through regulation).

### 5.6 The Asset page

Your direction for the Asset page (decision 39) is status and activity, organized around these
questions: what my assets are doing, what moved them, what to work on, where to focus, the quick
wins and the big wins, and the assets themselves. The latest UX test showed the labels need plain
words. The proposal is Recent changes, Work that moved it, Open work for your assets, By stage,
and The assets.

### 5.7 What's built

`assets` (category, value_mode, parent, tangibility, liquidity, money_kind, review_cadence, stage,
stage_set), `asset_categories`, `valuations`, `claims`, `asset_links` (Owner, Manager, Guarantor),
`liabilities`, `cash_entries` and the Asset board (decisions 4–7, 32–34, 36, 39–41).

---

## 6. Opposition, Enemies, Issues, Hurdles

> **Your words:**
> - Government could be an enemy in our case, because of regulations. I have rules in CHIEF to
>   maneuver these.
> - "Thou shalt pay your taxes"...is this an endeavor or rule? This is a rule. And the wording is
>   actually..."thou shalt not forget to pay your taxes" and we changed it to a "NOT TO DO". If
>   this is not followed, it could hurt relationships and assets, so this is an example of RULES
>   and OPPOSITION built into the CHIEF model. Some of these are going to be very important on the
>   Dashboard, just as important as a "TO DO"

### 6.1 Definition

**Opposition** is whatever works against the Chief's endeavors, assets and relationships. The first
opposition named in the model is the one the plates themselves defend against, **forgetfulness and
ignorance** (section 1). Rules are how CHIEF keeps opposition in check.

Proposed kinds (open question 11):

| Kind | Meaning | Examples |
|---|---|---|
| **Enemy** | A party or force acting against you | Government through regulation; a litigious neighbor; a competitor; a scammer |
| **Issue** | Something already wrong | A forgotten tax payment; a roof leak; a broken silent contract |
| **Hurdle** | Something in the way, not hostile | A licensing exam; a rate reset; not enough capital |
| *(Forgetfulness)* | The standing enemy of every record | A rule or relationship left unwatched |

**Proposal:** each opposition record has a severity, a target (the asset, relationship or
endeavor it threatens), the rule that guards against it (if any), a stage (Now, Soon, Later, Done,
where Done means overcome), and response tasks.

### 6.2 Government as an enemy through regulation

"Government could be an enemy in our case, because of regulations. I have rules in CHIEF to
maneuver these." That's the pattern: an **Enemy** (government regulation, under the Politics
sphere) is held in check by **Rules** (don't miss the filing, don't let the license lapse, don't
operate without the permit). The rules let the endeavors keep moving despite the enemy.

- Tie: Politics sphere → Government organization (or a description) → Enemy → Rules → guarded
  assets and relationships.

### 6.3 Book of Mormon support

- **Opposition is necessary.** "It must needs be, that there is an opposition in all things"
  (2 Nephi 2:11). Without it there's no growth and no agency (2 Nephi 2:16). Opposition isn't a
  failure state; it's the ground on which commandments are kept.
- **Preparation beats reaction.** The enemy was "exceedingly astonished at their manner of
  preparation" (Alma 49:9). Rules kept ahead of time are Moroni's forts (Alma 48:8).
- **Weakness becomes strength.** "I give unto men weakness that they may be humble... then will I
  make weak things become strong unto them" (Ether 12:27). Proposal: when an Issue is overcome,
  CHIEF offers "make a rule from this," so the weakness becomes a wall.
- **Prosperity can turn into the enemy.** Ease brings forgetting (Helaman 12:2), and riches bring
  pride and division (3 Nephi 6:10–15). Proposal: a quiet note when assets keep rising while rules
  are being broken.

### 6.4 Ties

- **Rule → Opposition:** a kept rule holds an enemy or hurdle back. A broken rule creates an Issue.
- **Opposition → Asset:** threatens value or equity (a penalty, a lien, damage).
- **Opposition → Relationship:** threatens strength (broken integrity, conflict, neglect).
- **Opposition → Endeavor:** blocks its progress.
- **Opposition → Task:** the responses.
- **Opposition → Rule:** the lesson becomes a new rule (Ether 12:27).

### 6.5 The taxes example, all the way through

1. **Enemy:** the government, through tax regulation (Politics sphere).
2. **Rule (not to do):** "Thou shalt not forget to pay your taxes." Watch date April 15.
3. **Dashboard:** from mid-February the rule sits beside the to-dos (section 8).
4. **If kept:** the rule's history records it. Assets and relationships are protected.
5. **If broken:** an **Issue**, "Late filing penalty," severity high. It threatens the Main
   account (penalty), the house (possible lien) and integrity with a spouse who co-files.
   Response tasks: "File an extension," "Pay the balance."
6. **Lesson:** the rule's warning moves from 30 to 60 days.

### 6.6 What's built

Nothing yet as a record. The nearest things are the "Waiting on…" tag (decision 8), the
"Needs value" tag (decision 7) and the balance freshness note (decision 32). **All new.**

---

## 7. Prosperity: the measure of increase

The message of the Book of Mormon is **prosperity from keeping the commandments**. "Inasmuch as ye
shall keep the commandments of God ye shall prosper in the land" (Alma 36:1; also 1 Nephi 2:20,
Mosiah 2:22). It's "both temporal and spiritual" (Mosiah 2:41), and "when we obtain any blessing
from God, it is by obedience to that law upon which it is predicated" (D&C 130:21).

**In CHIEF, prosperity is the active increase of ASSET/VALUE and PEOPLE/RELATIONSHIPS.**
Commandments (endeavors) are there to see that increase, in quantity and quality depending on the
focus, and rules keep the enemies, opposition and problems in check.

| Side | Measured by | Status |
|---|---|---|
| **Assets / value** | Value (latest valuation), Owed, Equity; net worth and runway per organization (decisions 2, 4, 14, 32) | Built |
| **People / relationships** | Strength: love, integrity, honor, and others (section 4.2) | **New** |
| **Keeping** (proposal) | Endeavors moving; rules kept on time | **New** |

- **Increase** is a change over a period, traced to what caused it: the tasks that moved an asset
  (decision 41), or the tasks, contact and kept silent contracts behind a relationship.
- **Quantity vs. quality:** more assets or more relationships (quantity), or deeper equity and
  stronger relationships (quality). The sphere focus decides which matters now.
- **Decrease is recorded honestly.** A falling value or a weakening relationship is part of the
  plates, not hidden.

---

## 8. The Dashboard: To-dos and Not-to-dos side by side

"Some of these are going to be very important on the Dashboard, just as important as a TO DO."

The Dash already shows tasks Now, Soon and waiting, plus net worth, cash and runway (decision 22).
**Proposal:** rules sit beside the to-dos with equal weight when they matter:

```
┌ To do (Now) ────────────────────┐ ┌ Don't forget ───────────────────────────┐
│ ▢ Extra principal payment       │ │ Taxes · Apr 15 · 18 days                │
│ ▢ Sunday call with Mom          │ │ Property tax · Nov 30 · 3 days          │
│ ▢ Gather 1099s  · for: Taxes    │ │ Insurance renewal · Jan · on track      │
└─────────────────────────────────┘ └─────────────────────────────────────────┘
```

- A rule appears when its watch date is near, or when it's broken. Otherwise it stays quiet
  (UX rule 2). That keeps rules low-interaction, as your outline says.
- A broken rule moves to the top as an Issue, because it threatens assets and relationships.
- A to-do suggested by a rule shows which rule it serves ("for: Taxes").
- **Proposal:** inner-circle relationships that are falling, and opposition that is Now, can also
  appear here, under the same quiet-unless-critical rule.

---

## 9. The Relationship Map

```mermaid
flowchart TD
  CH[Chief] -->|is an| ORGC[Chief organization]
  CH -->|focuses| SP[Sphere]
  SP -->|branch of| SPP[Parent sphere]
  SP <-->|overlaps| SPO[Other sphere]
  SP -->|seeds| BE["Build &lt;Sphere&gt; endeavor"]
  ORG[Organization] -->|works in| SP
  PER[Person] -->|in| SP
  PER -->|stands behind| ORGI[Individual organization]
  ORGI -->|owns share of| HH[Household organization]
  ORG -->|owns share of| AS[Asset]
  ORG -->|owns share of| ORG2[Other organization]
  SRC[Commanded by: self, another, God] --> EN[Endeavor: to do]
  SRC --> RU[Rule: not to do]
  EN -->|belongs to| ORG
  EN -->|made of| TK[Task: objective]
  EN -->|builds| AS
  TK -->|increases| AS
  TK -->|increases| REL[Relationship]
  PER -->|has| REL
  REL -->|inner circle| SC[Silent contract]
  SC -->|kept raises integrity| REL
  RU -->|guards| AS
  RU -->|guards| REL
  RU -->|keeps in check| OP[Opposition: enemy, issue, hurdle]
  RU -.->|suggests| TK
  OP -->|threatens| AS
  OP -->|threatens| REL
  OP -->|blocks| EN
  OP -->|answered by| TK
  OP -.->|lesson becomes| RU
  LI[Liability] -->|against| AS
  AS -->|value, equity| PR[Prosperity]
  REL -->|strength| PR
```

### Each tie, in plain words

| From → To | Meaning | Status |
|---|---|---|
| Chief → Chief organization | The solo user is an organization | Built (2, 3) |
| Person → Individual organization | People never own directly | Built (3) |
| Organization, Person → Sphere | What's in each life bracket | Built (16) |
| Sphere → Parent sphere | The tree: War > War Number 5 | **New** |
| Sphere ↔ Sphere | Overlap (Ministry and History) | Built (10) |
| Sphere → Build endeavor | Default to-do for every sphere | Built (37) |
| Organization → Asset / Organization | Owner share; organizations are connected to assets | Built (5, 25, 31, 35) |
| Source → Endeavor, Rule | Who commanded it: self, another, God | **New**, optional |
| Endeavor → Organization | Owned by one; moves with its tasks | Built (16, 17) |
| Endeavor → Task / Milestone | Goal made of objectives | Built (20) |
| Endeavor, Task → Asset | The work that builds it | Built (39–41) |
| Task → Relationship | The work that builds it | **New** |
| Person → Relationship → Strength | Love, integrity, honor… | **New** |
| Relationship → Silent contract | Unwritten inner-circle agreement | **New** |
| Rule → Asset, Relationship | The boundary that guards them | **New** |
| Rule → Opposition | Keeps enemies and problems in check; broken creates an Issue | **New** |
| Rule ⇢ Task | Suggests the to-do work it needs | **New** (proposal) |
| Opposition → Asset, Relationship, Endeavor | Threatens, blocks | **New** |
| Opposition ⇢ Rule | Weakness made strong (Ether 12:27) | **New** (proposal) |
| Liability → Asset | Owed against it | Built (32, 33) |
| Asset, Relationship → Prosperity | The measure of increase | Asset built; relationship **new** |

---

## 10. Fixed parts carried over from current decisions

1. **Money** is a fixed asset category that can't be deleted or renamed (32). Every account keeps
   at least one Money account, an institution or "under the mattress" (38).
2. **Now / Soon / Later / Done** for tasks (8) and assets (36). Done is a record, not a deletion.
3. **Spheres focus; they don't decide existence** (10). Only people and organizations sit in
   spheres (16).
4. **Organizations own assets**; people never own directly; the solo user is an organization
   (2, 3). Value lives on the asset as dated valuations (4, 5).
5. **A household is its own organization** (14).
6. **Budget, not accounting.** Balances, plus tied payments and income (FROM, KIND, FOR), not
   everyday transactions (32, 33).
7. **Unknown value is never zero** (7). Net worth is computed, never stored (2).
8. **Nothing is discarded** (1, 19, 27, 29).
9. **Private plates.** Sharing goes through CHAIM and send-outs; replies come to the @chief inbox
   (11, 23).
10. **No AI writes without approval** (28).
11. **Every sphere gets "Build <Sphere>"**, editable and deletable (37).

---

## 11. Open questions

Questions your outline already answers have been removed: where commandments come from (self,
another person, God), whether War and Politics are spheres, whether spheres nest (yes, as a tree
with many branches), and whether taxes is a rule (yes, a not-to-do).

1. **The sphere tree.** Should focusing a parent sphere (War) always include all its branches, and
   can a branch sit under two parents?
2. **Build endeavors for branches.** Should a branch sphere like War Number 5 get its own "Build"
   endeavor, or a different default name?
3. **The word "Rule."** OK to rename today's jot "placement rules" so "Rule" always means a
   not-to-do commandment?
4. **Rules and to-dos.** When a rule's watch date is near, should CHIEF suggest a to-do (for you to
   accept), or only show the rule on the Dashboard?
5. **Endeavor stages.** Align endeavors to Now, Soon, Later, Done? (They're now/next/someday/done
   today.)
6. **Inner circle.** A single inner-circle flag, or rings within the outer circles?
7. **Contracts.** Do written contracts with outer circles stay as assets in CHIEF (decision 6),
   with the negotiation in CHAIM, or move to CHAIM entirely?
8. **Talents for people.** Record inner-circle people's gifts, or keep "talents" to assets?
9. **Reckoning.** How often do you review assets and relationships (Matt. 25:19): monthly,
   quarterly or yearly? Does it need its own screen?
10. **Title of Liberty.** Should each sphere carry a short statement of what its rules protect
    (Alma 46:12)?
11. **Opposition kinds.** Are Enemy, Issue and Hurdle the right three? Can an Enemy be an
    organization on file (the government, privately), or only a description?
12. **Relationship dimensions.** Beyond love, integrity and honor, which others belong in your
    "etc."? Should strength be a rating or only a trend?
13. **Commandment source.** Should endeavors and rules record who commanded them (self, another,
    God), or does it not matter since "the simple process is the same"?

---

## 12. Gap list: model vs. build

| Model part | Built today | Gap |
|---|---|---|
| Interactive plates | Dash, Action, Asset board | Rules, relationships and opposition aren't on them yet |
| Spheres | `spheres`, `sphere_overlaps`, delete, Build endeavors | Parent sphere (tree) |
| Endeavors (to do) | `endeavors`, `milestones`, Build default | Stage names differ; optional source |
| Tasks (to do) | `tasks` with stage, waiting, effort, impact, asset | Tie to a person; "for: rule" link |
| Rules (not to do) | Placeholder Rules screen (22) | New record: watch date, guards, kept or broken history; name clash with `jot_rules` |
| Dashboard | Net worth, cash, runway, tasks, jots (22) | "Don't forget" rules panel; issues; falling relationships |
| Relationships | `people.relationship` text, `cadence` | Strength check-ins; dimensions; inner-circle flag |
| Silent contracts | — | New |
| Organizations | `organizations`, `org_links`, household, solo user | Members not saved on user-made orgs |
| Assets (Talents) | Valuations, claims, links, liabilities, stages | Buried-talent note; plain board labels |
| Opposition | — | New record: kind, severity, target, guarding rule, stage, responses |
| Prosperity | Asset value, equity, net worth, runway | Relationship increase; "keeping" measure |
| Review / reckoning | Placeholder Review screen (22) | Not designed |
| CHAIM boundary | Decided (11, 23) | Send-outs not built; CHAIM API not ready |
| Inheritance | Decided (11) | Not designed |

From the last UX test: the sample data loads incompletely, Build endeavors are hidden when they
have no tasks and are sometimes doubled, and activity rows read as jargon.

---

## 13. Scripture index

All quotations checked against churchofjesuschrist.org on 27 Nov 2026.

| Reference | Short text | Used for |
|---|---|---|
| Mosiah 1:3–7 | "suffered in ignorance"; Lehi could not "have remembered all these things"; "always before our eyes"; "search them diligently" | Plates vs. forgetfulness; interaction |
| 1 Nephi 9:3–5 | Ministry plates vs. kings and wars; "for a wise purpose" | Ministry and History spheres |
| 1 Nephi 19:1–5 | Large plates' fuller record; small plates for "the more plain and precious parts" | Spheres and overlap |
| 2 Nephi 5:29–33 | "for the profit of thy people"; "search mine other plates" | Spheres; the keeper |
| Jacob 1:1–4 | "most precious" things here; history on the other plates | Spheres; selection |
| Words of Mormon 1:3–7 | "cannot write the hundredth part"; "for a wise purpose" | Many spheres colliding |
| 1 Nephi 16:28–29; Alma 37:38–41 | The Liahona, by "faith and diligence and heed"; "slothful, and forgot" | Interactive plates |
| Alma 37:6–8 | "small and simple things"; "enlarged the memory" | Tasks; remembering |
| 1 Nephi 3:7 | "prepare a way" | Commandment → Endeavor |
| 1 Nephi 4:15–16; 5:21 | "save they should have the law"; records "of great worth" | Why commandments are recorded |
| 2 Nephi 2:11, 16, 27 | "opposition in all things"; "act for himself" | Agency; opposition |
| 1 Nephi 2:20; Alma 36:1; Mosiah 2:22, 41 | Keep the commandments and prosper | Prosperity |
| D&C 130:20–21; 82:3 | Blessings by obedience to law; "much is required" | Prosperity; rules on big assets |
| Mosiah 4:27 | "in wisdom and order" | Stages and order |
| Alma 34:32 | "perform their labors" | Tasks |
| Mosiah 2:17; Jacob 2:17–19 | Service; "think of your brethren like unto yourselves" | Relationships |
| Jacob 5:61–75 | The vineyard, laboring together, joy in the fruit | Endeavors; relationships |
| Mosiah 29:25 | Laws "which are correct" | Rules |
| Alma 46:12–13; 48:7–10; 49:8–13 | Title of Liberty; fortifications; "prepared for them" | Rules vs. opposition |
| Ether 12:27 | "weak things become strong" | Opposition → Rule |
| Helaman 12:1–3; 3 Nephi 6:10–15 | Prosperity, then forgetting and pride | Opposition from ease |
| Matthew 25:14–30 | The talents | Assets |
