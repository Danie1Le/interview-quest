# Interview Quest

A study tool for CS students preparing for interviews: it teaches system design as a fixed plan of free videos and design-it-yourself days, and keeps a daily NeetCode checklist.

## System design plan

**Video plan**:
The whole system design path: 40 Steps in a fixed order, the same for everyone, easiest designs first. The last six Steps are extras: the harder infrastructure designs (rate limiter, Top-K). Pace, the all-done states and the next boss count only the main Steps, and the final boss is the last main Step. Each learner follows it on their own dates.
_Avoid_: Curriculum, course, syllabus, schedule

**Step**:
One item of the Video plan: watching a video, designing a system yourself on the Whiteboard, redoing a design from memory, or a review. Each Step is ticked by the learner, and may link to up to two Lessons as optional reading.
_Avoid_: Day, task, item, lesson

**Start date**:
The day a learner's Video plan begins: the day they tick their first Step, unless they set it on Backup. Until then it is always today. Step dates count from it, on study days (Monday to Saturday).
_Avoid_: Day 1 (that is the Step's position, not a date), enrolment date

**System Design**:
The tab that lays the Video plan out as worlds, one per week, with its Steps and Lessons. System Design (capitalised) is the tab; lowercase system design is the interview topic.
_Avoid_: Roadmap, curriculum, course, syllabus, plan

**Whiteboard**:
The built-in drawing space for design Steps and free practice, with a toolbar of shapes, lines, text and a pen.
_Avoid_: Canvas, editor, Excalidraw

**Board**:
One saved drawing on the Whiteboard. Each design or redo Step has its own Board, which also shows what to design and can mark the Step done. One extra Board is free for any use.
_Avoid_: Drawing, diagram, sketch, file

**Lesson**:
Optional reading taken from one part of the system-design-primer, usually about 30 minutes (design Lessons up to 45, the final mock interview up to 60). Steps link to the related Lessons. Most Lessons end in a Recall check; the mock interview does not.
_Avoid_: Item, topic, card, day, task

**Stage**:
A named group of consecutive Lessons on one area of system design, such as Databases or Caching.
_Avoid_: Week, module, chapter, unit

**Recall check**:
The set of open-ended questions at the end of most Lessons, each marked Got it or Missed it by the learner after seeing the answer. After a Step is marked watched, Today links to its Lesson's Recall check, as an option.
_Avoid_: Quiz, test, flashcards

**Warm-up**:
A short review, at the start of a Session, of Recall check questions the learner missed earlier and that are due again.
_Avoid_: Review (that word belongs to Shaky problems), spaced repetition, drill

## NeetCode

**NeetCode list**:
One of the three NeetCode problem lists the learner picks from: NeetCode 75 (the Blind 75), NeetCode 150 and NeetCode 250, each inside the next.
_Avoid_: Phase, level, track

**Finish estimate**:
Roughly when a NeetCode list would be finished if the learner solved each day's problems from today on. It moves as problems are solved and is never saved.
_Avoid_: Target date, deadline, due date, goal

**Shaky problem**:
A solved NeetCode problem the learner flagged as not solid, so it comes back for review.
_Avoid_: Weak problem, retry, flagged

## Progress

**Session**:
One day's study: the Warm-up, today's NeetCode problems (about 60 minutes) and one Step.
_Avoid_: Day, sitting, block

**Streak**:
The number of consecutive days with at least one ticked Step, finished Lesson, solved NeetCode problem or reviewed Shaky problem, where a Sunday without study does not break the run.
_Avoid_: Chain, run

**Pace**:
How far ahead or behind a learner is, comparing Steps ticked with Steps due by today on their own dates. Shown in every copy.
_Avoid_: Schedule, deadline status, progress

**Safety copy**:
The progress kept in the browser just before an Import, a Reset or a Restore replaces it. Backup can restore the newest one. Boards are not in it.
_Avoid_: Backup (that is Export and Import by hand), snapshot, undo

## Hosted site

**Hosted copy**:
The app as students open it from the public web address. It shows the privacy line, counts visits, and offers Sync.
_Avoid_: Production, live site, public version

**Local copy**:
The app opened from a file on the owner's own computer or from the dev server. It counts nothing. A copy opened from a file never syncs.
_Avoid_: Dev build, offline version

**Sync**:
Optional copying of a learner's progress between their devices, once they sign in. Per entry, the newest change wins, and that includes removals. Signed-out use is unchanged.
_Avoid_: Backup (that is Export and Import by hand), cloud save

**Signed-in copy**:
The app in a browser where the learner has signed in with Google to use Sync. Their progress and email are stored on the sync service until they delete them.
_Avoid_: Account (the sign-in is only for Sync), online copy

**Weekly user**:
A browser that opened the hosted site in a given week (Monday to Sunday). One person on two devices is two Weekly users.
_Avoid_: Visitor, session, active user

**Returning user**:
A browser that opened the hosted site again 7 or more days after its first visit.
_Avoid_: Return visitor, repeat session

## Game layer

Derived from the saved progress on every render; nothing here is stored (rules in `web/src/logic/game.ts`).

**XP**:
Points earned for ticked Steps, finished Lessons, Recall check questions got, Warm-up answers, NeetCode solves and Shaky reviews.
_Avoid_: Score, points

**Level**:
A rank reached at 50·n·(n−1) XP, with a title from Intern to Principal.
_Avoid_: Rank, tier

**Quest**:
One of the three daily goals on Today: the Warm-up, the NeetCode problems and the Step, done in that order. A Quest with nothing to do is a free clear. Until a learner has a first Warm-up question there are only two: the NeetCode problems and the Step.
_Avoid_: Task, mission, goal

**Day cleared**:
Every Quest of the day is done or a free clear. A skipped Warm-up does not count.
_Avoid_: Perfect day

**Badge**:
One of 22 trophies for milestones (the first and last main Step, Stages, streaks, solve counts, habits). Worked out from progress, so it is lost if that progress goes (ADR 0005).
_Avoid_: Achievement, trophy (the shelf holds Badges)

**Office**:
The small 3D scene above the Quests on Today, where a character walks between a station for each Quest and the trophy shelf. A learner can hide it in their browser.
_Avoid_: Game, room, 3D view

**World**:
A week shown on the System Design world map. Design and redo Steps are mini-bosses; the last main Step (not an extra) is the final boss.
_Avoid_: Level (that word is for XP)

