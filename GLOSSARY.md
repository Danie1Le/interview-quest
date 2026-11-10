# Interview Quest

A personal study tracker that teaches system design as a fixed path of short lessons and keeps a daily NeetCode checklist, so one person gets interview-ready by 2026-12-14.

## System design path

**Roadmap**:
The whole system design path: 8 Stages and 31 Lessons in a fixed order.
_Avoid_: Curriculum, course, syllabus, plan

**Stage**:
A named group of consecutive Lessons on one area of system design, such as Databases or Caching.
_Avoid_: Week, module, chapter, unit

**Lesson**:
One unit of study taken from one part of the system-design-primer, usually about 30 minutes (design Lessons up to 45, the final mock interview up to 60). Most Lessons end in a Recall check; the mock interview does not.
_Avoid_: Item, topic, card, day, task

**Recall check**:
The set of open-ended questions at the end of most Lessons, each marked Got it or Missed it by the learner after seeing the answer.
_Avoid_: Quiz, test, flashcards

**Warm-up**:
A short review, at the start of a Session, of Recall check questions the learner missed earlier and that are due again.
_Avoid_: Review (that word belongs to Shaky problems), spaced repetition, drill

## NeetCode

**Phase**:
One of the two NeetCode problem lists worked in order: Phase 1 is Blind 75 without Hards, Phase 2 is NeetCode 150 from scratch.
_Avoid_: Level, track, list

**Shaky problem**:
A solved NeetCode problem the learner flagged as not solid, so it comes back for review.
_Avoid_: Weak problem, retry, flagged

## Progress

**Session**:
One day's study: the Warm-up, today's NeetCode problems (about 60 minutes) and one Lesson (about 30 minutes).
_Avoid_: Day, sitting, block

**Streak**:
The number of consecutive days with at least one finished Lesson or one solved NeetCode problem, where a Sunday without study does not break the run.
_Avoid_: Chain, run

**Pace**:
How far ahead or behind the learner is, comparing Lessons left with study days (Monday to Saturday) left until 2026-12-14.
_Avoid_: Schedule, deadline status, progress

## Game layer

Derived from the saved progress on every render; nothing here is stored (rules in `web/src/logic/game.ts`).

**XP**:
Points earned for finished Lessons, Recall check questions got, Warm-up answers, NeetCode solves and Shaky reviews.
_Avoid_: Score, points

**Level**:
A rank reached at 50·n·(n−1) XP, with a title from Intern to Principal.
_Avoid_: Rank, tier

**Quest**:
One of the three daily goals on Today: the Warm-up, the NeetCode problems and the Lesson, done in that order. A Quest with nothing to do is a free clear.
_Avoid_: Task, mission, goal

**Day cleared**:
Every Quest of the day is done or a free clear. A skipped Warm-up does not count.
_Avoid_: Perfect day

**Badge**:
One of 22 trophies for milestones (Stages, streaks, solve counts, habits). Once earned it stays earned.
_Avoid_: Achievement, trophy (the shelf holds Badges)

**World**:
A Stage shown on the Roadmap's world map. Design Lessons are mini-bosses; Lesson 31 is the final boss.
_Avoid_: Level (that word is for XP)

