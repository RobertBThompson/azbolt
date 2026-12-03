# Chief: testing guide

A checklist for trying Chief signed in against your own PocketBase (8091).
Each scenario has steps and what you should see. Tick what works. Note
anything that doesn't, with the screen and what you did, and bring the list
back.

Open Chief at http://localhost:7171 (or the PC's address on port 7171 from
your phone). Sign in with the account you made in 8091.

## Before you start

1. **PocketBase 8091 with migrations and hooks.** In a PowerShell window:

   ```
   cd C:\dev\pocketbase\chief7171
   .\pocketbase.exe serve --http=0.0.0.0:8091 --migrationsDir C:\dev\azbolt_B\infra\pocketbase\pb_migrations --hooksDir C:\dev\azbolt_B\infra\pocketbase\pb_hooks
   ```

   Both flags matter. Without `--hooksDir`, the 100% limit isn't enforced by
   the server, and moving an endeavor doesn't move its tasks there.
   PocketBase applies new migrations when it starts.
2. **Chief on 7171.** In another window: `cd C:\dev\azbolt_B` then
   `pnpm dev:host`.
3. **The other apps (7172–7175), if you want them.** From `C:\dev\azbolt_B`:
   `powershell -ExecutionPolicy Bypass -File scripts\dev-others.ps1`. Add
   `-Status` to check them and `-Stop` to stop them. Run it once with
   `-InstallStartup` to have them start whenever you sign in.
4. **Shut down closes everything.** Start → Shut down signs you out, which
   stops PocketBase, Chief and the other apps. Start them again after a
   shutdown.
5. **A second account for the isolation tests.** In the 8091 admin
   (http://localhost:8091/_/), add a second user, for example
   `test2@…`, with a password you'll remember.
6. Tip: a screen that shows "Showing design placeholders" isn't reading your
   records. Either you're signed out or that screen is still a sample (see
   the end of this guide).

## 1. Directory: people and organizations

| # | Do this | Expect |
|---|---|---|
| 1.1 | People → add "Carmen Ruiz". | She appears in People. Reload the page: she's still there. |
| 1.2 | Organizations → New → "Ruiz Rentals LLC", kind Business. | It appears in Organizations and opens to its own page. |
| 1.3 | Open your own (Chief) organization. | It's marked as yours. Net worth on the Dash is this organization's. |
| 1.4 | Structure → add "Carmen reports to you, as Property manager, at Ruiz Rentals". | It shows on Structure and on Carmen's page. Edit it, then reload: the change is kept. |

## 2. Spheres, overlaps and focus

| # | Do this | Expect |
|---|---|---|
| 2.1 | Sphere switcher → add a sphere "Rentals". | It appears in the switcher with its own colour. |
| 2.2 | Give Ruiz Rentals LLC the Rentals sphere. | The organization shows the Rentals tag. |
| 2.3 | Set Rentals and Work to overlap 50%. Focus Rentals. | Rentals records are full strength. Work records show dimmer and after them. Spheres with no overlap are hidden. |
| 2.4 | Focus All life. | Everything shows equally. |
| 2.5 | Delete a sphere you made (switcher → Delete a sphere). | It lists what uses it first. After deleting, the people and organizations stay, without that sphere. A focus on it goes back to All life. |

## 3. Assets, valuations, parents and parts

| # | Do this | Expect |
|---|---|---|
| 3.1 | Records → Assets → New: "Elm St house", Real estate, owner Ruiz Rentals, value $400,000. | The asset shows $400,000. Ruiz Rentals is 100% Owner. |
| 3.2 | Open it → Valuation → add $420,000. | The current value becomes $420,000. Its timeline shows both values. |
| 3.3 | New asset "Elm St garage", parent Elm St house, no value. | It shows under the house with a "Needs value" tag, never $0. It isn't counted in totals; the total says how many have no value. |
| 3.4 | Set the house's value setting to "sum of parts" and give the garage $50,000. | The house's value comes from its parts. It isn't counted twice. |
| 3.5 | Open a category that is not Money (Records → Assets → the category) → Delete this category. If assets are still in it, pick where to move them, then delete. Open Money's category. | Custom categories can be deleted. Assets are moved, not deleted. Money cannot be deleted or renamed; the page says so and has no working delete. |
| 3.6 | Open the Upright piano → Edit asset. Change Location. On an asset with no owner, tap the owner line. | Location is a field on the Edit form ("In the front room" on the piano). The old combined sentence is gone. "Nobody has been written down as its owner" opens Add ownership. |
| 3.7 | On an asset page, use Update value next to the value at the top. | It opens the valuation screen. A new dated value is saved the way it already did. |
| 3.8 | On an asset, Add proof, and pick Receipt. | Receipt is in the kind list. A receipt is proof of purchase. Ownership on the asset and on its claim are the same thing; the claim is the proof. |
| 3.9 | Add an ownership link. The share field is "Percent held"; leave 100. | The help says 100% is 10,000 units, not 100 shares. |

## 4. Ownership and the 100% limit (organization → asset)

| # | Do this | Expect |
|---|---|---|
| 4.1 | Make a second organization, "Smith Family". Edit the house's Ruiz Rentals link to 50%. Then Add ownership link: Smith Family → Elm St house, Owner, 50%. | Each organization holds 50%. With the house at $400,000, each one's share is **$200,000**. Each one's net worth includes $200,000 for it. |
| 4.2 | Add a third Owner link of 10% to the same house. | The screen says at most 0% is left and won't save. (The server would refuse it too.) |
| 4.3 | Add a Manager link to the house from Ruiz Rentals. | It saves alongside the 100% of Owner shares. A Manager holds no share. |
| 4.4 | Open the Owner link and the Manager link from the house. | Each opens its own link, not the other one. |
| 4.5 | Edit Smith Family's link → End this link, date blank (today). | It disappears from the house's owners. 50% is free again. Smith Family's net worth drops by $200,000. |
| 4.6 | Add Smith Family → house, Owner, 50% again. | It saves. The ended one stays in the database as history. |
| 4.7 | Edit a link and set "Ends" to a date next month. | It still shows and still counts. Its share isn't free until that date. |

## 5. Organization → organization

| # | Do this | Expect |
|---|---|---|
| 5.1 | Add ownership link: your Chief organization → Ruiz Rentals LLC, Owner, 60%. | It saves and shows in Ownership. Your net worth includes 60% of Ruiz Rentals' net worth. |
| 5.2 | Add Smith Family → Ruiz Rentals, Owner, 50%. | Refused: the owners already hold 60%, and at most 40% is left. |
| 5.3 | Make it 40%. | It saves. Ruiz Rentals is now 100% held. |
| 5.4 | Edit the 60% link → End it. | 60% is free again. Your net worth no longer includes Ruiz Rentals. |
| 5.5 | Try an organization owning itself. | It won't save. The message names it. |
| 5.6 | With A already owning B as Owner, try B owning A as Owner (and a longer chain A→B→C, then C→A). | It won't save. The message names the loop, for example "This would close a loop: Household → Acme → Household." A Manager link the other way is allowed. Ending the A→B link first, or giving it an end date of today or earlier, frees B to own A. |

## 6. Money, liabilities and runway

Money is a budget, not a ledger. You update each account's balance when you review it. Every payment answers three questions: which money account (FROM), what kind it is (KIND), and what it is for (FOR). Income is Coming in. Lunch is not tracked.

| # | Do this | Expect |
|---|---|---|
| 6.0 | Records → Money (reload the sample after the wave 8 restart so the new items appear). | Every money account (Capital One 5246, Household savings, Ethereum Wallet, Azbolt operating account) shows its balance, how fresh that balance is, and its net monthly flow. Money cannot be deleted or renamed as a category. |
| 6.0b | Open Capital One 5246. | Balance is at the top. Under "Paid from here" you see Loans (Car payment $425), Bills (Power bill $268), and Insurance (Car insurance $310), each with a monthly total, then "Coming in" (Paycheck $4,200 from Westfield School District), then the net monthly flow. Update balance, Edit and Delete are on the page. Saving a payment does not change the recorded balance. |
| 6.0c | Money → Payments → Add payment (or Add incoming). A payment must have FROM, KIND and FOR: a loan payment needs the liability; a bill needs the payee; insurance needs the policy; upkeep needs the physical asset; income needs the source and the account it lands in. | The form shows those fields for the kind you pick. It is refused if any required answer is missing. The payment then appears on Payments and on the account. |
| 6.1 | Money → Liabilities → New: mortgage on Elm St house, borrower Ruiz Rentals, $250,000, payment due on the 31st. | It shows the next due date. In a shorter month that's the last day of the month. |
| 6.2 | Older cash entries that are not a complete payment of a kind. | They stay on file and show under Payments as "Older entries", read-only. They are not added as a new payment, and they do not change runway. |
| 6.3 | Add a payment as Accrued (or expected) with no paid date, still a complete FROM / KIND / FOR payment. | It shows as owed, **not** as a moved payment, until it is marked paid. |
| 6.4 | Check the Dash runway after the sample is reloaded. | Runway is liquid balances over the projected net monthly flow (tied income minus tied payments, plus liability schedules not already recorded as a cash payment, such as the house note). Everyday cash lines are left out. If income covers the payments, runway is open (no month figure), not a negative number. An organization that owns part of another gets that share of its liquid money and of its net flow. |
| 6.5 | Household check: make "Household" an organization owned 50/50 by two organizations, and give it $10,000 cash. | Each owner's runway includes $5,000 of it, and half of the Household's net flow. |

## 7. Endeavors, milestones, tasks and waiting

| # | Do this | Expect |
|---|---|---|
| 7.1 | Work → Endeavors → New: "Renovate Elm St", organization Ruiz Rentals. | It appears under Ruiz Rentals. |
| 7.2 | Add milestones "Bids", "Permit" and "Done". Tick "Bids". | Progress shows 1 of 3. It's counted, not typed. |
| 7.3 | Add a task "Call roofer", state Now, in that endeavor, with Carmen. | It shows on Work and on the Dash under Now. |
| 7.4 | Mark it "Waiting on Carmen". | It shows as waiting. Marking it Done removes the waiting tag. |
| 7.5 | Move the endeavor to Smith Family. | Its tasks move with it. With the hooks loaded, the server does this in the same save. |

## 8. Jots, suggestions and rules

| # | Do this | Expect |
|---|---|---|
| 8.1 | Jot: "Ask Carmen about the Elm St house roof". | It's kept exactly as typed, in All life. |
| 8.2 | Open it → Sphere it. | "Chief suggests" shows Carmen and Elm St house ("Says …"). Nothing is picked yet. |
| 8.3 | Tap Add on Carmen and "Not this" on the house. Then Sphere it. | Carmen is attached. Open Sphere it again: the house isn't suggested again for this jot. |
| 8.4 | Rules → New rule: when a jot says "roof", it goes to Ruiz Rentals. | The rule shows as "“roof” → Ruiz Rentals", not used yet. |
| 8.5 | Jot "Roof leak again". Open Placement review. | It suggests Ruiz Rentals because of "Your rule: roof". Accept: the jot is now in Ruiz Rentals, and the rule shows accepted once. |
| 8.6 | Turn the rule off, then jot "roof gutters". | No rule suggestion. Turn it on again and it comes back. |
| 8.7 | Make it a task (Task it). | The task opens prefilled. The jot stays, marked as tasked. |

## 9. Sample data: load and remove

| # | Do this | Expect |
|---|---|---|
| 9.1 | Settings → Account & legal → Your data → Load sample data. | It asks first, then adds the sample beside your records. Nothing of yours changes. Organizations with the same names are reused, not doubled. |
| 9.2 | Change one sample task. Then Remove sample data. | It asks first. It removes what the sample wrote but keeps the task you changed, and says how many it kept. |
| 9.3 | Load sample data again. | It loads again without doubling the kept rows. |

## 10. Account isolation (second user)

| # | Do this | Expect |
|---|---|---|
| 10.1 | Sign out and sign in as the second user. | The first visit gives this account its own copy of the sample. None of the first account's records show. |
| 10.2 | Look for Ruiz Rentals, Carmen, the rules and the jots. | None of them are there. |
| 10.3 | Add something, sign back in as the first user. | The first user doesn't see it. |

## 11. Settings and onboarding

| # | Do this | Expect |
|---|---|---|
| 11.1 | Settings → Account & legal → Profile, while signed in. | Your name and email are shown. Saving the name updates the account. Sign out works. Email cannot be changed here. There is no timezone field. |
| 11.2 | Settings → Account & legal → Your records. | Your spheres, organizations and people are listed, each opening the same screen as the rest of the app. |
| 11.3 | On a signed-in account with no organizations, open Today or Settings. | A banner offers Set up this account or Load sample data. Today is not redirected automatically. |
| 11.4 | Set up this account: pick a focus, create an organization, optionally add a person. | A real organization (and starter spheres if the account had none) is saved. The person is saved only if you finish, not if you skip. |
| 11.5 | Open Notifications (settings and the inbox), Integrations, Calendar, Export, Delete account, Privacy, Terms, AI toggles, and Contact support. | Each says "Not built yet". No fake On toggle, last-synced time, version number, or download. Delete this account does not remove anything. Load and remove sample still work. Placement activity and placement rules still open their real screens. |

## 12. Calendar

The calendar at Work → Day & week is built from this account's records, not sample appointments. Day, Week and Month change the range; Earlier, Today and Later move it. Tapping a row opens that record. Sphere focus (the switcher) hides records in spheres with no overlap, and dims overlaps. Connecting an outside calendar still says Not built yet.

| # | Do this | Expect |
|---|---|---|
| 12.1 | Open Work → Day & week. Pick Day, Week and Month, and move Earlier / Today / Later. | The heading follows the range. Rows are this account's dated tasks, milestones with a due date, tied payments and income, loan schedules that are not already a payment, and money accounts due for a balance update. |
| 12.2 | Tap a task, a milestone, a payment, a loan payment, and an "Update …" balance row. | Each opens its record (the task, the endeavor, the money account, or the liability). |
| 12.3 | Add a milestone with a due date on an endeavor. Give a task a date. | Both appear on that day. A done task or done milestone does not. A task with "No date yet" does not. |
| 12.4 | Confirm the car payment appears from Capital One, and the house note still appears as a loan schedule (it has no cash payment). Lunch-level entries do not. | The car loan is not listed twice. A monthly payment due on a day the month lacks falls on the last day of that month. |
| 12.5 | Switch sphere focus away from a record's spheres, then back to All life. | The record hides or dims with the overlap, then returns at full weight. |

## Known gaps

- An asset owned by an asset can only be added in the sample.
- An end date that's earlier than the start date is only checked when
  adding a link, not when editing one.
- Undoing the last migrations deletes jot rules and decisions (wave 5) and
  older ended duplicate links (wave 6).
- Amounts are US dollars only.

## Still sample or design only

These screens still show placeholders, or say Not built yet, even when you're signed in:

- documents and notes
- opportunities
- search
- notifications inbox and notification preferences (both say Not built yet)
- the Plans screens (finance, gaps, coverage, conflicts, export)
- asset details and proof
- Settings that are not built yet: export, account deletion, integrations, privacy, terms, AI preference toggles, contact support, and most help articles
- the other jot screens (approved, adjust, clarify, fix, listening,
  unplaced)

Profile, Your records, Load and remove sample, and onboarding now use this account's records.
