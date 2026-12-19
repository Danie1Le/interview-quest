# NeetCode lists share one solve per problem

The two Phases are replaced by three NeetCode lists: NeetCode 75 (the full Blind 75, Hards included), NeetCode 150 and NeetCode 250 (see NeetCode list in `GLOSSARY.md`). The learner picks one on the NeetCode tab at any time, and Today's picks come from it. Nothing moves to the next list by itself. New learners and old saves start on NeetCode 250.

A problem is solved once, and that solve counts in every list that holds it. The state keeps one map, `solved: slug -> Day | "before"`, instead of `solved.p1` and `solved.p2`, plus the picked list in `list`. Both are entries for Sync, with the keys `solved/<slug>` and `list`.

## The old shape

Saves of the old shape (`version: 2`, with `solved.p1` and `solved.p2`) still load, import and sync. They are converted when they are read: on load, on Import, on a pulled sync copy and on another tab's save. The written shape is always `version: 3`.

- **Ticks.** A problem solved in either Phase stays solved. The value is the earlier dated solve, and `"before"` only when neither Phase has a date.
- **Change times.** `solved/<slug>` gets the later time of the Phases that hold the problem. When neither holds it, the later of their removal markers carries over, so a problem unticked on one device does not come back from an older copy on another.
- **v1 files** convert the same way, with no times.

## A stale tab running the old app

The old app reads only `version: 2`. Its validator returns null for anything else, and a null pull is never merged, saved or pushed: Sync shows "Sync error" and waits. So an old tab, on any device, cannot overwrite the new copy or remove its solves. Its own changes stay in its browser and sync once it reloads the new app.

- **Push race.** An old tab may pull the old copy just before the new app pushes, then push the old shape over it. The next pull in the new app converts it and merges it per entry. The new problems and the picked list are missing from that copy with no change time, so the local ones win. Nothing is lost.
- **Same browser.** An old tab ignores the new app's saves and may later save the old shape over them. While a new-app tab is open, it merges that save into its own state instead of replacing it, so its newer changes stay. With no new-app tab open, the old save stands: the next new-app load converts it, and the entries the old tab never saw (new solves, the picked list) come back only from Sync, so only when signed in.
- **Old app on a new save.** If the old app loads the new shape from storage, it keeps a raw copy under `interview-quest-v2-corrupt-<time>` and saves a fresh state over it. It cannot push that over the synced copy (the pull fails first). The next new-app load merges each corrupt copy of version 3 that reads whole (no dropped entry) back in per entry, with the same merge as another tab's old-shape save, saves, and removes the copy, so it merges once. Each entry of the copy has a time and the fresh state's do not, so every entry comes back, signed in or not. Any other copy is left alone: an older one may predate change times and would bring back entries removed since.

## Considered Options

- **Keep `solved.p1` and `solved.p2` and write both.** Rejected: the old app drops the 100 new slugs as unknown and prunes their change times. It would push a copy without them, and other devices would see the new problems vanish until a new-app device pushed them back. A version the old app refuses is safer than a shape it half reads.
- **Ticks per list.** Rejected: the same problem would need three ticks, and the lists overlap almost entirely.
- **Merge per Phase first, then convert.** Rejected: it needs the Phase keys kept in the state for good. Converting first loses only one rare case, below.

## Consequences

- Two devices that changed the same problem in different Phases before either upgraded merge by the newer change. An untick in one Phase can then beat an older tick in the other.
- Solve XP counts once per problem. A problem solved in both Phases used to pay twice, so some old saves show less XP.
- The Blind 75 Badge now needs the 7 Hards too.
- A problem ticked in both Phases on different days keeps only the earlier day. If the later day had no other activity, it stops counting toward the streak, so the current or longest streak and its Badges can drop. A Shaky problem's Review also counts from the earlier solve, so it may come due sooner. Keeping both days would need a separate activity log, which this change does not add.
- Exports are `version: 3`. The old app refuses them on Import; the new app imports v1, v2 and v3 files.
