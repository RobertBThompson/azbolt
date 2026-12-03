# Outgoing notifications: design proposal

Status: **decided, not built.** The choices at the end were made on
November 14, 2026 and are recorded as decision 23 in
[chief-decisions.md](chief-decisions.md). Nothing here is built yet, and no
schema exists for it. It follows decision 11:
Chief stays internal, anything shared goes out through CHAIM, and replies come
back through the @chief inbox, never through access to Chief.

## What goes out

- **Send-outs (tasks for others).** A task the Chief gives to someone else
  goes out as a copy: what, by when, and how to reply. The task itself stays in
  Chief. The other person never sees the Chief's records.
- **Reports.** A summary the Chief chooses to send, such as a status line on an
  endeavor, a monthly cash summary for a household partner, or a board update.
  It is a snapshot at send time, not a live view.
- **Reminders about a send-out.** "Still waiting on X" nudges, only if the
  Chief turns them on for that send-out.
- **Not included:** anything automatic about the Chief's money, assets or
  people going to anyone other than the Chief.

Every send-out and report is something the Chief sends on purpose. Chief never
messages people on its own.

## Channels

| Channel | Good for | Tradeoffs |
|---|---|---|
| **CHAIM** | People who use CHAIM; committees; threads | Fits decision 11 best. Only reaches CHAIM users, and needs CHAIM's API to exist. |
| **Email** | Anyone, including people with no account | Universal, and replies land in the @chief inbox naturally. Needs a sending domain (SPF/DKIM) and bounce handling, and can land in spam. |
| **Push** | The Chief's own reminders | Free and instant. Only reaches people who have the app, so it suits the Chief, not others. |
| **SMS** | Urgent, short, people without email habits | Reaches everyone. Costs money per message, needs consent rules (opt-in, STOP), and replies are hard to thread. |

## Recipients without accounts

Most people a task goes to won't have Chief or CHAIM. They get an email (or
SMS) with the content and a reply address. Their reply goes to the @chief inbox,
lands as a jot, and links back to the send-out. No account and no login is
needed, and they see nothing beyond the message. If they later join CHAIM,
they get it there instead.

## Timing and digests

- Send-outs go **now** by default; the Chief can pick a later time.
- Reports go **on a schedule** the Chief sets (weekly or monthly) or on demand.
- Several items to the same person within a window (for example an hour)
  are **combined into one message**, so nobody gets five emails in a row.
- Quiet hours follow the recipient's time zone when known, otherwise the
  Chief's.

## Consent and opt-out

- Every message says who it's from (the Chief, by name) and has a one-click
  **"stop messages from this Chief"** link. Stopping is per sender and per
  channel, and it is honoured immediately.
- SMS only goes to numbers that agreed to it first (a "reply YES" message).
- Chief remembers who opted out and won't send to them again. The Chief sees
  "this person has stopped messages" on the send-out.

## Minimal schema sketch (not built)

`outbox`: one row per message to one person.

- `owner`: the Chief's account (decision 11).
- `kind`: send-out | report | reminder.
- `subject_type` and `subject_id`: what it's about (a task, endeavor or report).
- `to_person`: People relation, optional. `to_address`: email or phone used.
- `channel`: chaim | email | push | sms.
- `body`: the snapshot that was sent (text), so later edits don't change history.
- `send_at`, `sent_at`, `status`: queued | sent | failed | stopped, plus `error`.
- `reply_token`: matches replies in the @chief inbox back to this row.

`opt_outs`: `owner`, `address`, `channel`, `at`.

A server job (a PocketBase hook or cron) sends queued rows; the app only writes
rows. Replies are matched by `reply_token` and become jots linked to the
send-out.

## Decisions (made; decision 23)

1. **First channel: decided.** Email first. CHAIM follows once its API is
   ready, push (for the Chief's own reminders) later, and SMS last.
2. **Pressing Send: decided.** The Chief presses Send on every send-out.
   Assigning a task to someone only drafts the message, and nothing is sent
   automatically.
3. **Replies: decided.** A reply comes into the @chief inbox as a jot linked
   to the send-out. A reply that says "done" marks the task done only after the
   Chief confirms.
4. **Reports: decided.** Snapshots only, with the content in the message. No
   live links into Chief.
5. **Batching and quiet hours: decided.** Messages to the same person within
   an hour are combined into one. Anything due between 8pm and 8am in the
   recipient's local time is held until morning (the Chief's time zone when the
   recipient's is unknown).
