# interview-quest

Personal interview prep plan: NeetCode problems plus system design, scheduled day by day.

Goal: interview-ready by **2026-12-14** (later is fine). Start: 2026-11-09.

## Status (snapshot 2026-11-09)

- NeetCode 150: 37/150 solved (13 Easy, 24 Medium, 0 Hard).
- Blind 75: 32/75 solved.
- System design: not started.

## Plan

1. **Phase 1: Blind 75 without Hards.** 68 problems, 32 already solved, 36 left.
2. **Phase 2: NeetCode 150 from scratch.** All 150 including Hards. Starts after Phase 1.
3. **System design:** 5 weeks from [system-design-primer](https://github.com/donnemartin/system-design-primer), one item per day from Mon 2026-11-09, then bonus items, then "Redo a design from memory".

## Daily routine (1.5 h)

- 60 min NeetCode. Budget in points: Easy 1, Medium 2, Hard 3. Weekday 4 pts, weekend 3 pts. At least one problem per day.
- 30 min system design per day. Saturday's item is usually a full design problem (DESIGN/MOCK) and may run 60-90 min. Sunday is a light review.

Method and interview notes: [docs/study-guide.md](docs/study-guide.md).

## Files

- [docs/schedule.md](docs/schedule.md): generated day-by-day schedule.
- [docs/study-guide.md](docs/study-guide.md): how to study, SD framework, estimation cheat sheet.
- `app/data.js`: single source of truth (plan, problems, SD weeks).
- `app/`: 3D tracker app. Lands in a separate PR.
- `scripts/build-schedule.js`: schedule generator.

## Regenerate the schedule

After editing `app/data.js` (for example `solved` flags or `PLAN.budget`):

```
node scripts/build-schedule.js
```

Node only, no dependencies. It asserts problem counts (36 + 150) before writing `docs/schedule.md`.
