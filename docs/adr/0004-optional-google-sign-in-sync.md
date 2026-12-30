# Optional Google sign-in sync

Learners can sign in with Google to keep their progress in step across devices (see Sync in `GLOSSARY.md`). It is optional. Signed-out use is unchanged: progress stays in the browser and only the anonymous counts of ADR 0002 are sent. The service is Supabase on its free plan. The signed-in copy is the working copy; it works offline and syncs later.

When two devices changed before syncing, they are merged per entry (one Step tick, one solve, one Recall card, one Lesson's progress, one Board, the Start date). The newest change to an entry wins, and that includes removals. No change is lost unless a newer change to the same entry replaced it (one exception below: Reviews on the same day).

## Merge rules and limits

- **Change times.** Each entry has a change time in `StateV2.changed` (epoch ms), stamped by the store whenever the entry changes or is removed. The time of a removal stays as a removal marker, so it beats an older copy that still has the entry. An entry without a time (an old save) counts as time 0. Backups carry the times too.
- **Entry keys.** `start`, `lastExport`, `list`, `videos/<Step id>`, `solved/<slug>` (one solve for every NeetCode list, ADR 0005), `shaky/<slug>`, `lessons/<Lesson id>`, `recall/<lesson id>#<question id>`, `boards/<Board id>`, and `reviews/<slug>/<day>`.
- **Ties.** On equal times the local value wins. The Start date is the exception: the earlier day wins, because an automatic Start date is each device's first ticked Step, and the first of those is the real one. A NeetCode solve is the other: of two different days the earlier wins, and an untick wins over a solve. Without that, two devices could each keep their own and push it again on every sync.
- **Solved before.** When one side holds a solve with a date and the other holds `"before"`, the date wins, whichever is newer. `"before"` only says that the day is unknown, and a learner can import it in an empty browser before the first sync, over dates that browser has not seen. When the `"before"` is as new or newer, the date is saved with the time of the `"before"` plus 1 ms (never past the one-day limit under Clocks), so both orders of merging give the same result, and a tab still on the version before this rule takes the date as the newest change. An untick with that time or a later one removes the problem. One made in the same millisecond as the `"before"` loses to the date, as a change made just before it would. Two dated solves follow the newest change, as before, but two devices that each held their own day and then merged the same newer `"before"` are at equal times, so they settle on the earlier day. This has three effects. After an untick and then an import on one device, the date comes back from any copy that has not seen the untick; if every copy has, the problem stays `"before"`. A backup, v1 file or safety copy that puts `"before"` over a date does not hold against a copy that has the date. With three copies, where the untick falls between the two solves, the order of merging decides between the date and `"before"`; the problem is solved either way.
- **Automatic Start date.** Only a date the learner sets on Backup is stamped, so it beats an automatic one. An automatic date on a copy with no ticked Step (an older save) is ignored on either side. An import or a restored safety copy that brings an automatic date over an automatic one leaves it unstamped, so in Sync the earlier day still wins. One that replaces a date set by hand is stamped, so it holds. A Reset, or an import or restore with no ticked Step and no date set by hand over a copy that has a date, leaves a removal marker, and its time stays on the next automatic date. So in those cases unticking every Step keeps the date. A tab still running the version before this rule holds its first open's date: after the first tick elsewhere it can push that date, the earlier day wins, and it sticks. The way out is to reload the old tab, then set the date on Backup, which has a newer time and wins everywhere.
- **Reviews.** One entry per problem per day. Its value is that day's count, and the newer count wins. Two Reviews of the same problem on the same day, made on two devices before they sync, count once. This is by design: a Review marks the day a problem was revisited.
- **Removal markers.** A marker is kept as long as its key can name an entry: a known Step, Lesson, NeetCode slug or Board, or a recall key of a known Lesson. The known ids bound how many markers there can be. Markers for any other key are dropped. Review markers are dropped after 365 days, so a copy offline for longer than that may bring an old Review back.
- **Clocks.** A time is never recorded later than the device's own clock. When merging, a time on either side more than a day ahead counts as now and is saved that way, so a future time cannot win for good. Within that day, a device whose clock runs fast still wins.
- **Size.** A stored copy must be under 1 MB as Postgres measures it (`jsonb::text`, the `check` in `docs/supabase.sql`). A larger copy is not pushed. Sync shows "Too much data to sync (over 1 MB). Clear some boards." The merge is still saved locally; only the push waits.
- **Pushes.** A sync pushes only when the merge differs from the stored copy.
- **Open Board.** When Sync saves a newer copy of a Board that is open, the Board reloads it. Strokes not saved yet are kept on top, and a gesture in progress finishes first. Undo history starts over.

The email is stored only for signed-in learners. The Backup screen has Delete my synced data, which removes the stored progress and the account with its email, then signs out. The local copy stays.

Sync is hidden on `file://` pages and while the Supabase address and public key are empty, the same way the counts stay off until their site code is set. Remote data is untrusted and is checked with the same rules as Import before it is merged. Row-level security, not the public key, keeps each learner to their own data.

Sync adds one dependency, `@supabase/supabase-js`, pinned to an exact version. This is an exception to the no-new-dependencies habit of ADR 0001.

## Considered Options

- **QR or code transfer.** Rejected: still manual, and needs a camera or copying by hand each time.
- **Newest copy wins.** Rejected: a change made on one device is lost when the other device saved later.
- **GitHub sign-in.** Rejected: most students have a Google account, and GitHub would leave some out.
- **Hand-rolled OAuth.** Rejected: sign-in code is easy to get wrong, and the library is a smaller risk.

## Consequences

- "No personal data" (ADR 0002) now holds only for signed-out learners.
- Sign-in tokens sit in the browser storage of the shared `github.io` origin, with the caveat in ADR 0002.
- The owner must set up the Supabase project and the two constants before sync appears.
- The stored data is a copy of a backup plus change times, so it grows with Boards.
