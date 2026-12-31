# Interview Quest v2: spec

> **Video plan (#74, ADR 0003).** System design is now the Video plan: 40 Steps replace the Lesson quest, the Lesson-based Roadmap and Pace. Lessons stay as optional reading. A built-in Whiteboard is added (section 4.7). Where this note and sections 4.1, 4.4, 4.6, 4.7, 6.3, 6.5, 6.7, 7.1 and 7.4 say something different from the older Lesson text, they win.

Status: v2 is built and live at https://danie1le.github.io/interview-quest/. This file describes how the app works now. Specs and tickets are [issues in this repo](https://github.com/Danie1Le/interview-quest/issues), so look there for what is open.

A ticket number with a link is an issue in this repo. A number without a link is from an earlier tracker, used before the tickets moved to this repo. In that tracker this spec was part of #15, with the map in #9 and the decisions in #10 (product), #11 (primer split), #12 (visual style), #13 (Lesson format), #14 (Session flow and data).

This spec is for builder agents. Every rule here is meant to be testable. Domain terms (System Design, Stage, Lesson, Recall check, Warm-up, Session, NeetCode list, Streak, Shaky problem, Pace) follow `GLOSSARY.md`. Where this spec fills a gap the decisions left open, it says **Gap filled:**.

## 1. Goal and user

- One user: someone preparing for software engineering interviews.
- Time: about 90 minutes a day. One Session = Warm-up (about 2 min) + NeetCode (about 60 min) + one Step (about 30 to 60 min).
- Study days are Monday to Saturday. Sunday is a rest day. Each learner follows the Video plan from their own Start date (the day they tick their first Step, or a date they set on Backup). The app has no fixed target date.
- v2 teaches system design as the Video plan of 40 Steps (free videos, design-it-yourself days on a Whiteboard, redos and a review, easiest designs first, with the harder infrastructure designs last as extras), with 31 short Lessons split from [donnemartin/system-design-primer](https://github.com/donnemartin/system-design-primer), kept as optional reading, and keeps NeetCode as a linked daily checklist.
- Design principle (focus-friendly): open on the next action, short chunks, a time estimate on every action, instant visible wins (System Design node lights up, streak grows).

## 2. Scope and non-goals

In scope:

- A local React app in `web/`, built to one HTML file.
- 31 pre-written Lessons in `content/lessons/`.
- Screens: Today, Lesson, Warm-up, NeetCode, System Design (was Roadmap), Whiteboard, Backup.
- A built-in Whiteboard with saved Boards (section 4.7).
- Browser storage with Export/Import, and carry-over of v1 NeetCode progress.
- Deleting v1 (`app/`) once v2 works.

Out of scope (do not build):

- Sync other than the optional Google sign-in in section 4.8 (gist or any other server).
- Live AI tutor or any network API call from the app. The app makes no requests except the user clicking outbound links, the anonymous GoatCounter counts on the hosted copy only (`new`, `week-YYYY-Www`, `return-7d`; spec #65), and, only after the learner signs in, the Sync requests of section 4.8.
- Hosting beyond the GitHub Pages site and its anonymous counts (ADR 0002). The only account is the optional Sync sign-in (ADR 0004).
- The focus timer (v1 feature, dropped). XP, levels, Badges and the 3D office came back as the game layer (#57, #58; section 4.1).
- Scheduled daily check-in or notifications.
- Automatic NeetCode sync. The user marks problems solved by hand.
- Multiple-choice questions, timers, scores or penalties.
- Anything after Step 40 (more mocks, review weeks). Not specified yet; the app only needs a sensible "all done" state.
- Excalidraw or any new dependency for the Whiteboard. Real-time sharing of Boards.

## 3. Stack and build

- Vite + React + TypeScript (strict) + Tailwind CSS v4.
- `vite-plugin-singlefile` inlines every asset. Output: `web/dist/index.html`, opened by double-click (`file://`). The hosted site uses `npm run build:pages`, a normal multi-file build. See ADR-0001.
- Folder layout:

```
content/
  roadmap.json            # 8 Stages, 31 Lesson ids in order (see section 9)
  lessons/NN-slug.md      # one file per Lesson, NN = order, slug = id
  diagrams/<id>.svg       # optional hand-drawn diagram (escape hatch)
web/
  package.json            # exact versions, no ^ or ~
  vite.config.ts
  index.html
  src/
    main.tsx, App.tsx     # hash router + shell
    screens/              # Today, Lesson, Warmup, Roadmap, NeetCode, Whiteboard, Backup
    components/
    logic/                # pure TS, no React, no DOM: dates, warmup, streak, pace, neetcode, state, migrate
    data/neetcode.ts      # the NeetCode 250 list, in neetcode.io's order
    content/              # build-time lesson plugin + linter
  test/                   # Vitest
  dist/index.html         # build output, gitignored
```

- Root `.gitignore` adds `web/node_modules/` and `web/dist/`.
- Scripts in `web/package.json`: `dev`, `build` (runs lesson lint, `tsc --noEmit`, then `vite build`), `test` (`vitest run`), `lint:lessons`.
- Routing: hash routes only, so `file://` works: `#/` (Today), `#/lesson/<id>` (`#/lesson/<id>/recall` opens it at its Recall check), `#/warmup`, `#/roadmap`, `#/whiteboard` (the free Board; `#/whiteboard/<step>` opens a Step's Board), `#/neetcode` (`#/neetcode/import` opens it with Import solved problems open), `#/backup`. Unknown route shows Today.
- Lessons are compiled into the bundle at build time, so the app fetches no content at runtime. The only requests are the ones listed in section 2.
- Fonts are bundled (`@fontsource/*`), never loaded from Google Fonts, so the app works offline.
- Mermaid renders client-side on the Lesson page only. Its 1-2 MB in the bundle is accepted (#13).

Pinned dependency versions (latest stable on npm at 2026-11-09, except `three` and `@types/three`, which are one minor version older; write them without `^` or `~`):

| Package | Version | Kind |
|---|---|---|
| react, react-dom | 19.3.1 | runtime |
| mermaid | 12.3.0 | runtime |
| three | 0.186.1 | runtime (the 3D office on Today) |
| @supabase/supabase-js | 2.119.0 | runtime (Sync, section 4.8) |
| @fontsource/newsreader | 5.3.0 | runtime |
| @fontsource/public-sans | 5.3.0 | runtime |
| vite | 8.3.7 | dev |
| @vitejs/plugin-react | 6.3.0 | dev |
| vite-plugin-singlefile | 2.3.4 | dev |
| typescript | 7.0.2 | dev |
| tailwindcss, @tailwindcss/vite | 4.3.5 | dev |
| vitest | 5.1.0 | dev |
| yaml | 2.9.1 | dev (frontmatter parse at build time) |
| jsdom | 28.1.0 | dev (lets `mermaid.parse` run in the lint step and its tests, and gives the component tests a DOM. 28.x is the newest line that accepts Node 22.12) |
| marked | 18.2.0 | dev (Markdown to HTML at build time) |
| @types/react, @types/react-dom | 19.3.0 | dev |
| @types/three | 0.186.0 | dev |
| @types/node | 22.20.5 | dev (optional peer of vitest; matches the Node 22 line) |

The scaffold ticket must confirm `npm install` resolves these with no peer conflict (`vite-plugin-singlefile` 2.3.4 lists `vite ^8.0.0`). It also lists `rollup ^4.59.0` as a peer and Vite 8 does not ship rollup, so the scaffold ticket checks for an npm peer warning on `rollup` and, if npm reports one, adds `rollup` as an exactly pinned dev dependency (latest 4.x on 2026-11-09: 4.68.2). If a pin fails, use the nearest version that works, pin it exactly, and say so in the PR.

**Node minimum: 22.12.0.** Engines of the pinned packages: vitest 5.1.0 `^22.12.0 || ^24.0.0 || >=26.0.0`, mermaid 12.3.0 `>=22.12.0`, vite 8.3.7 and @vitejs/plugin-react 6.3.0 `^20.19.0 || >=22.12.0`, jsdom 28.1.0 `^20.19.0 || ^22.12.0 || >=24.0.0`. The tightest is 22.12.0. `web/package.json` sets `"engines": {"node": ">=22.12.0"}`, `web/.nvmrc` holds `22`, and `web/.npmrc` sets `engine-strict=true`. The local machine runs Node 22.17.1, which satisfies this. If the machine ever has Node below 22.12.0, the scaffold ticket must tell the user to update Node instead of lowering pins. Tests cover pure logic, the lesson linter and components (section 11), with no `@testing-library/*` packages.

`yaml` and `marked` run only inside the build plugin. They must not end up in the browser bundle.

## 4. Screens

All screens share a top bar: app name left, nav right: **Today**, **NeetCode**, **System Design** (`#/roadmap`), **Whiteboard**, **Backup**. The current item has `aria-current="page"`. Nav is a `<nav>` with links, so Tab and Enter work. A plain click on a top-bar link to the page already open (the app name and Sync link too) scrolls to the top, smoothly, or at once under `prefers-reduced-motion: reduce`; focus stays on the link. Content sits in a centred 1100 px column (Lesson: 680 px).

Global a11y rules:

- Every control is a real `<button>`, `<a>` or `<input>`. No click handlers on `div`.
- Visible focus ring on every control: 2 px solid `--accent`, 2 px offset.
- Text contrast at least 4.5:1 and meaningful non-text contrast at least 3:1 in light and dark (section 10.1).
- Show/hide uses `aria-expanded` on the button and moves no focus.
- Outbound links (`neetcode.io`, primer) open in a new tab with `rel="noopener noreferrer"`, and their accessible name ends in "(opens in a new tab)".
- `prefers-reduced-motion: reduce` turns off all transitions.
- The app re-renders when the local date changes while open (check once a minute).

**Undo** ([#30](https://github.com/Danie1Le/interview-quest/issues/30)). Unticking a problem (Today, NeetCode) or a Step (System Design), and marking a Step done or watched on Today, shows one line at the bottom of the screen in a `role=status` region: "<name> unticked.", "Step N unticked." or "Step N done.", with **Undo**. Ctrl+Z (Cmd+Z) does the same, except in a text field. There is no timer: the line stays until the learner's next change on that screen (a tick, Shaky, Reviewed and so on), a newer change of the same entry in another tab or from Sync, or leaving the screen. While it shows, the page leaves room at its end, and keyboard focus scrolls clear of it. Undo puts that entry back exactly, "before" included, with a change time of now, so it holds through Sync; progress that changed elsewhere meanwhile stays. It also puts back the Start date when the change moved it: an automatic date comes back automatic (no change time), and one set by hand in another tab or on another device since then stays. Focus goes to what came back: the checkbox, or the Step quest's heading. Without Undo, unticking removes the entry as before.

### 4.1 Today (`#/`)

Purpose: open on the next action, as a quest board (#57). XP, levels, quests and badges are derived from the state (`web/src/logic/game.ts`); nothing new is saved.

Contents, top to bottom:

1. **Banners** (only when needed): storage unavailable, unreadable saved data (Dismiss), backup reminder (rule 6.7): "No backup yet" or "Last backup was <date>", buttons **Export** (primary) and **Not today** (hides it until the date changes; key `interview-quest-v2-reminder-dismissed` = today).
2. **Office scene** (#58, `web/src/office/`): a small 3D office (three.js, loaded lazily, inlined in the build) with four stations: NeetCode desk, Whiteboard (system design = Step), Flashcard corner (Warm-up), Trophy shelf (one cup per earned Badge, up to 6). The room gains extras as the level rises. The character idles at the station of the first open Quest, in the order Warm-up, NeetCode, Step (a skipped Warm-up is passed over); with none open it takes a break in the middle of the room. Stations done today get a tick. Status line ("Working on NeetCode", "Walking to the whiteboard…") and one button per station under the canvas. Picking a station (click in 3D or its button) walks the character there, then: Whiteboard opens the next Step's Board when it has one (same link as **Open whiteboard**), else focuses the Step quest card; Flashcard corner opens `#/warmup` when questions are due, else focuses the Warm-up card; NeetCode desk focuses the NeetCode card (problems never open by themselves); Trophy shelf focuses the trophy shelf. A plain left click on **Open whiteboard**, **Do warm-up** or **Do it now** walks to that station first and follows the link on arrival; middle and modified clicks, and any case with no visible walk (no WebGL, off-screen, hidden tab, reduced motion, already standing there), follow the link at once. Colours follow the theme toggle. Without WebGL the canvas is left out and the status line and buttons still work. A button above the office, **Hide the 3D office** / **Show the 3D office**, takes it away and brings it back; focus stays on the button. Hiding it during the walk to a clicked link's station follows that link at once. It shows by default, and the choice is kept in this browser only (key `interview-quest-v2-office-hidden`, missing = shown). While hidden, the office does not mount, so three.js never loads or runs, and the quest card links go straight to their pages.
3. **HUD** (panel): level badge and title (Intern, Junior, Engineer, Senior, Staff, Principal), total XP, XP bar (`role=progressbar`), "N XP to Level n+1", streak flame and count.
4. Date (muted, "Tuesday 10 November") and **h1** (Newsreader): "Today's quests", or "Day cleared." when every Quest is done or a free clear. Right of it: "k of 3 done · +N XP today", or "k of 2" while there is no Warm-up Quest (below).
5. First-run note and the `role=status` line (flash messages such as "Lesson 3 done.", export, Reviewed). "Step N done." shows in the Undo line instead (section 4).
6. Quest bar with one segment per Quest (done = ink), then the **Quest cards** in a list (three columns from 960 px, two while there is no Warm-up Quest, else stacked). Each card: label with icon, status dot, h2, body, XP chip ("+140 XP" open, "+130 XP earned" done) and status text.
   - **Warm-up quest**. "N questions · M min", up to 5 previews "from <Lesson title>", **Do warm-up** (secondary, `#/warmup`) and **Skip today** (text). Until a first Warm-up question exists there is no Warm-up Quest: no card and no bar segment, only one muted line under the cards ("Nothing to warm up yet. …"), which the office's Flashcard corner focuses. Both come back with the first question.
   - **NeetCode quest**. Label "NeetCode quest · 60 min · <NeetCode list name>". One row per pick: link to neetcode.io, pill "<Difficulty> · <category>", "+XP", checkbox "Solved". "Review" rows for Shaky problems due (rule 6.4) with **Reviewed** and a pressed **Shaky** toggle (unpressing it logs the review and clears Shaky, rule 6.4). Footer "41 of 250 solved".
   - **Step quest**. Label "Step quest · Week N". h2 "Step N: <title>" with a kind tag (Watch, Your turn, Redo, Review). Body: the Step's date, one link per video or article (new tab), then its related Lessons as optional "Read: <title>" links. Your turn and Redo Steps have **Open whiteboard** (opens that Step's Board, section 4.7) and **Mark done**; Watch and Review Steps have **Mark watched**. Either button ticks the Step with today's date. Done today: h2 names the Step, "Step done today.", then, for a Step marked watched, "Optional · Recall check: <Lesson title>", a link that opens the first related Lesson with an unfinished Recall check at that check (`#/lesson/<id>/recall`); no link when there is none. It is not part of the Quest and never holds back Day cleared. Then a "Keep going · Step N+1: <title>" section with that Step's body and buttons.
7. Subline (muted): pace line (rule 6.5) + streak, e.g. "On pace: 3 of 3 Steps due. 0-day streak."
8. **Trophy shelf** (5 of 12 columns): earned Badges, "Next unlocks" (up to 3, closest first, "k of n"), "How XP works" disclosure. **System Design strip** (7 columns): "System Design · k of 40 Steps", link "Open the map", one group per calendar week (done = ink, next = accent, other = track; your-turn and redo Steps as diamonds, the last main Step as a crown), "You are here: Step N, <title>" and "Next boss in N Steps: …".

Daily order (`quests()` and the Today cards): Warm-up (once a question for it exists), NeetCode, Step. Quest states (rule in `quests()`): a Quest is `todo`, `done`, `skipped` (Warm-up only) or `free` (nothing to do today: no Warm-up due and none answered, the picked NeetCode list complete, or every main Step ticked). Day cleared = every Quest done or free; a skipped Warm-up never clears. On the day the picked list is finished the NeetCode Quest stays on the problems solved that day (they stay listed), then it is a free clear ("<list> complete: free clear") until another list is picked.

States:

- **First run** (no progress): the Start date is today until the first Step is ticked (7.1) and the Step quest names Step 1. Warm-up: "Nothing to warm up yet. Questions you miss in a Recall check come back here." Note under the h1, unless signed in to Sync: "Progress is saved in this browser only. A browser can clear it. Safari may do so after a week without a visit. To keep a copy, export it from Backup." Where Sync is available the last sentence is "To keep a copy, sign in to Sync on Backup." While nothing at all is solved either, not even "solved before", Next unlocks shows three starter goals (First step, 3-day streak, First Hard) under "No trophies yet.", and in place of "0 of 250 solved" the NeetCode quest says "Already practising? Import solved problems or change list.": links to `#/neetcode/import` and `#/neetcode`. All of it goes with the first progress.
- **Next Step**: the first unticked Step, in order, even when it was due on an earlier date (catch-up). Past Steps are ticked by the learner.
- **Warm-up empty**: "Nothing due today." No buttons.
- **Warm-up done today** (5 answered, or none left due): "Warm-up done. Next due <date>." or "Warm-up done."
- **Warm-up skipped**: "Warm-up skipped. N questions still due." with **Do it now** (focus moves there). Skip state is per day (key `interview-quest-v2-warmup-skipped` = today). Skipping changes no recall data.
- **All Steps done**: h2 "All main Steps done" once every main Step is ticked (a free clear), "Video plan complete. Open any Lesson from System Design to re-read it." When extras are left it says "Main plan complete. The extras are optional." and offers the next extra under "Optional · Step N: <title>" with its usual buttons. Warm-up and NeetCode keep working.
- **All NeetCode done** (the picked list complete): NeetCode quest says "All 250 solved." (the list's size). Reviews still show.
- **Sunday**: subline adds "Sunday is a rest day."
- **What comes next** ([#22](https://github.com/Danie1Le/interview-quest/issues/22)): one muted line under the h1 (`nextLine`). After Day cleared: "Tomorrow · Step N: <title> · K NeetCode problems", with the next unticked main Step and the number of picks for that day; on a Saturday it looks to "Monday". It hides once every main Step is done or the picked list is complete. Before that, with a Streak above 0 and nothing yet today that counts for it (6.3): "A Step or a NeetCode problem today keeps your N-day streak." It names only what is left ("A Step today …", "A NeetCode problem today …") and hides when neither is, and on a Sunday, because an empty Sunday does not break a Streak. The two never show together.
- **Storage unavailable**: banner "Storage is unavailable, so progress will not be saved. Export from Backup before closing."

**Rewards** (app level, `Rewards` in `App`): a "+N XP" pop, a level-up toast ("Level n", "You are now <title>.") and a Day-cleared toast ("All three quests done · +N XP today.", or "Both quests done" while there is no Warm-up Quest), only when XP, level or Day cleared goes up in this tab during the session, including after ticking a Step. Never on first load, on a date change, on the Backup screen (import, reset), or when another tab or a sync writes the state. Toasts sit in a polite `role=status` region, close with **Nice**, Escape or after 6 s, and do not take focus. Reduced motion removes the animation.

Keyboard: Tab order follows reading order (banners, theme toggle in the top bar, the button that hides or shows the office, office station buttons, Warm-up, NeetCode, Step, trophy shelf, System Design strip). No custom shortcuts.

On phones (< 820 px): one column in the same order, h1 34 px.

### 4.2 Lesson (`#/lesson/<id>`)

Purpose: one ~30 minute Lesson in a single reading column.

Layout (680 px column):

1. Top line: link "← Today" left; "Stage N · <Stage title> · M min" right (muted).
2. **Section strip**, sticky at the top: one segment per section, filled `--accent` up to and including the current section. It is a `<nav aria-label="Lesson sections">` of anchor links, so each segment jumps to its section. Each link has the section name as accessible text.
3. h1 = `title` (Newsreader 40 px, 34 px on phones). Subline "Lesson N of 31 · Primer: <label>, <label>" with `primer` links, plus `links` as "Further reading".
4. Sections by `kind`:
   - `concept`: **Idea** → **Picture it** → **Trade-offs** (two panels side by side: Use when / Avoid when; stacked on phones) → **Recall check** → **Say it in an interview**.
   - `design`: **The problem** → **Estimates** → **Picture it** → **Trade-offs** → **Recall check** → **Say it in an interview**.
   - `mock`: **Prompt** → **Checklist** → **Model answer**.
5. **Recall check**: one card per question, numbered. Card shows `q`. Button **Show answer** reveals `a` and two buttons **Missed it** (secondary) and **Got it** (primary). After marking, the card shows the mark ("Got it" / "Missed it") and a **Change** text button that clears the mark.
6. **Say it in an interview**: callout with a 3 px `--accent` left rule showing `interview.prompt`. Button **Show model answer** reveals `interview.points` as a list. No marking, no timer.
7. **Mock** (`kind: mock`): Prompt section shows `interview.prompt`. Checklist shows `interview.points` as checkboxes (in memory only, not saved). Model answer is the body's `## Model answer`, hidden behind **Show model answer**.
8. **Finish lesson** (primary) at the end.

Rules:

- Finish lesson is disabled until every Recall check question has a mark. Next to it: "Mark all N questions to finish (k left)". For `mock`, it is always enabled.
- Finish applies rule 6.1, then goes to Today and shows a short status message "Lesson N done." in an `aria-live="polite"` region.
- Reading position: when a section heading scrolls above 40% of the viewport, set `lessons[id].at` to that section key if it is further than the stored one. Save at most once a second.
- `#/lesson/<id>/recall` (the link on Today after a watched Step) opens the Lesson at its Recall check, with focus on that heading, instead of the saved position. That visit never changes the saved position, even if the learner reads other sections: the position is where reading from the start got to, and opening the Lesson the normal way tracks it as before. Marks still save.
- Marks are saved in `lessons[id].marks` as they happen, so a half-done Recall check survives a reload.
- Any Lesson opens from System Design (soft lock). Opening a Lesson ahead of the next one is allowed and changes nothing until marks or Finish.
- **Re-reading a done Lesson**: everything is shown. Recall check works for practice but writes nothing to storage. Finish lesson is replaced by "Done on <date>".
- Unknown id or file not written yet: "This Lesson isn't written yet." and a link to System Design.

Keyboard and a11y: Show answer, Missed it, Got it, Change and Finish are buttons in Tab order. Revealed answers are inserted after the button so screen readers read them next. Diagrams have a text alternative: the Mermaid block's first `%% alt: ...` comment line becomes the SVG's `aria-label` (linter warns if missing).

### 4.3 Warm-up (`#/warmup`)

- One question at a time, from the day's Warm-up list (rule 6.2). Header "Warm-up · 2 of 5" and "← Today".
- Card: question, "from <Lesson title>", **Show answer**, then **Missed it** / **Got it**. Marking applies rule 6.2 and moves to the next question.
- End screen: "Warm-up done." Primary button **Start lesson · M min** (or Resume), secondary "← Today".
- Leaving midway keeps answered questions answered and leaves the rest due.
- Empty (nothing due): "Nothing due today." and "← Today".

### 4.4 System Design, formerly Roadmap (`#/roadmap`)

A world map (#57): each calendar week of the learner's own dates is a world on a vertical path. The Video plan's 40 Steps are grouped by the week their date falls in. Code and the route keep the old name `roadmap`.

- h1 "System Design" (Newsreader). Subline "6 of 40 Steps done." + pace line. Then "You are here: Week N, Step M." and "Next boss in K Steps: Step X, <title>." ("Boss fight next: …" when it is the next Step). When every main Step is ticked: "All worlds cleared." (plus "The extras are optional." while extras are left), and no next boss: the extras have none.
- A list of worlds, one per week. Each: world badge on the path (done = ink with a check, current = accent ring, other = muted; hidden under 480 px), panel with h2 "Week N", "k of n" or "Cleared", then the node row and a title list.
  - Node row: circle for a `watch` or `review` Step, diamond for `your-turn` and `redo` Steps (mini-bosses), crown tile for the last main Step (final boss; the extras after it are not). Done = ink fill (check on circles); next = accent ring that pulses with a "You are here" tag; not started = `--control-border` outline. Nodes shrink under 480 px.
  - Each node is a labelled image named "Step N: <title>[, mini-boss | final boss][, done | next]"; the Step row below it holds the Done checkbox and its links.
  - Title list under the row: number, title (check when done), "Next" tag, the Step's date.
- Steps are not locked. Any Step can be opened and ticked in any order.
- Each Step shows its related Lessons as links to `#/lesson/<id>`; the Lesson pages are unchanged. Below the worlds, "Optional reading: Lessons" lists all 31 by Stage.
- The world holding the next Step is scrolled into view on open.
- Keyboard: Tab moves through each Step row's checkbox and links, in System Design order.

### 4.5 NeetCode (`#/neetcode`)

- h1 "NeetCode". Subline "<list name> · 41 of 250 solved".
- Finish estimate, one muted line under the list selector: "Estimate if you solve each day's problems: NeetCode 75 around <date>, NeetCode 150 around <date>, NeetCode 250 around <date>." (dates like "9 November 2026"; `finishDay`, rule 6.4). A complete list is left out; with every list complete there is no line. It changes nothing: the picked list stays.
- List selector: three buttons **NeetCode 75**, **NeetCode 150**, **NeetCode 250** (`aria-pressed`, group "NeetCode list"). It sets the picked list (`list` in the state, synced), which the Today picks and the list below follow. It can change at any time; nothing moves to the next list by itself. NeetCode 250 is the default (ADR 0005).
- **Today** block at the top: the same picks and reviews as the Today panel, each review row with **Reviewed** and a pressed **Shaky** toggle. After an untick here, keyboard focus stays on the row; if the row goes, it moves to the next row, or to the Today heading when none is left. A change elsewhere on the page never moves focus here.
- Problem list grouped by category in `CATEGORY_ORDER`. Each row: checkbox **Solved** (label = problem name), link "Open" to `https://neetcode.io/problems/<slug>/question`, pill "<Difficulty>", toggle **Shaky** (`aria-pressed`, only enabled when solved). Category header shows "k of n".
- Ticking Solved sets `solved[slug] = today`; it shows as solved in every list that holds the problem. Unticking deletes the key. Problems solved before v1 (`"before"`) show as solved with no date.
- **Import solved problems** (collapsed panel; `#/neetcode/import` shows it open, with focus in the box): paste one problem per line, as a neetcode.io problem link, a slug or a name (case-insensitive, ignoring a leading number or bullet and a trailing difficulty; whole names only, so "House Robber" never matches "House Robber II"). A preview shows "N problems recognised · M already solved" and lists the lines it could not match. **Mark N as solved before** sets `"before"` for each problem, only where unset: dated solves, Shaky flags and reviews are kept. Rules in `logic/neetcode-list.ts` (`parseSolvedList`, `unmarked`, `markSolvedBefore`).
- Empty state impossible (the list is static). All solved: "<list name> complete." at the top.

### 4.6 Backup (`#/backup`)

Contents:

- Signed out: "Your progress lives only in this browser. A browser can clear it. Safari may do so after a week without a visit. To keep a copy, sign in to Sync below." ("export it below" where Sync is not available). While a sign-in is being restored it says only "Your progress lives in this browser." Signed in: "Your progress lives in this browser and syncs across your devices." With storage unavailable, signed in or not, it says only "Storage is unavailable, so progress will not be saved. Export it below before closing.", and it never offers sign-in. Last backup date or "Never".
- **Sync** (section 4.8): shown only where Sync is available.
- **Start date**: a date field showing the learner's Start date (today while it is automatic and no Step is ticked), editable. Setting it, even to the date shown, keeps that date, ticked Steps or not. Changing it re-dates every Step; ticks are kept. An invalid date is refused with a message.
- **Export** (primary): downloads `interview-quest-v2-YYYY-MM-DD.json` (rule 7.4) and sets `lastExport = today`.
- **Import** (secondary): file picker (`.json`). Applies rule 7.4. The confirm shows Steps ticked and problems solved now, next to those in the file (a v1 file has no Steps: "None, yours stay"). When the file holds drawings it adds "Drawings in the file replace yours on the same Boards, and the safety copy doesn't include drawings." When no safety copy can be kept, or the import doesn't fit next to it, nothing is imported and a second confirm asks, as for Reset below, titled "No safety copy could be kept": "Nothing is imported yet. If you go on, the file replaces your progress without a safety copy. This can't be undone. To keep what you have, cancel and export first." (a v1 file: "your NeetCode progress"; a file with drawings adds ", and your drawings on the same Boards,"). Only its **Import without a copy** button imports. An import that cannot be saved even without a copy is undone (rule 7.6), and with storage unavailable it is refused without the second confirm: "This browser could not save the change, so nothing was imported. Your progress and drawings are as they were." Shows result in an `aria-live` region.
- **Reset progress** (text button, danger colour): confirm dialog "Reset all progress and delete all your drawings? A safety copy of your progress is kept, but it doesn't include drawings. Export first to keep them." (signed in to Sync, it adds "The change reaches every signed-in device.") Then state = first-run seed (rule 7.5, without v1 carry-over). When no safety copy can be kept, nothing is reset and a second confirm asks, titled "No safety copy could be kept": "Nothing is reset yet. If you go on, your progress and all your drawings are deleted without a safety copy. This can't be undone. To keep them, cancel and export first." Only its **Reset without a copy** button resets; Cancel has focus, and a click within half a second is ignored (a double click on the first confirm).
- Storage status: "Saved in this browser" or "Storage unavailable".
- If any `interview-quest-v2-corrupt-*` keys exist: "N unreadable backups kept in browser storage under interview-quest-v2-corrupt-…".
- Note: "Your v1 data (interview-quest-v1) is kept untouched."
- Safety copies: if `interview-quest-v2-before-*` keys exist (rule 7.6), a line lists them: "Before your last import, reset or restore a safety copy was kept under <key>." **Restore safety copy** (secondary) restores the newest one (rule 7.6) after a confirm with its date (left out when it is after today, from a clock that was ahead), that drawings aren't in it, and the same counts as Import, now next to those in the copy.

### 4.7 Whiteboard (`#/whiteboard`, `#/whiteboard/<step>`)

A built-in drawing space for mock design practice, with a toolbar like Excalidraw's. No new dependency.

- **Boards.** Each `your-turn` and `redo` Step has its own Board, opened by **Open whiteboard** on the Step. The top-bar **Whiteboard** tab opens one free Board that is not tied to a Step. Boards are independent. `#/whiteboard/<id>` for any other id shows Today.
- **What to design** ([#23](https://github.com/Danie1Le/interview-quest/issues/23)), above a Step's Board; the free Board has none. It shows the interview prompt of the Step's first related `design` Lesson, labelled "Interview prompt · <Lesson title>" because the Lesson can be on a similar system (Pastebin for Bitly), with that Lesson's points behind **Show checklist** (closed at first). A Step without a design Lesson shows the five headings of the Delivery Framework instead: Requirements, Core entities, API, High-level design, Deep dives. There is no timer. **Mark done** ticks the Step with today's date; then "Step done today." (or "Step done on <date>.") takes the button's place and gets the focus. Unticking stays on System Design.
- **Toolbar.** Select, rectangle, diamond, ellipse, arrow, line, pen, text, eraser and hand (pan), with number shortcuts 1-9; stroke colour (5 swatches that read in light and dark) and fill (none or light); Undo / Redo / Delete / Clear / Export PNG. Colour and fill apply to new shapes and to the selection. Shapes can be moved, resized (corner handles on one selected box or text; line and arrow ends drag) and deleted.
- **Saving.** Boards save shortly after each change, as shape data (not images), in this browser under their own key `interview-quest-v2-boards` (Board id -> shapes), not inside `StateV2`, so the main state stays small. Export and Import include them (7.4); Reset clears them. Invalid shapes are dropped on load, and points per stroke and shapes per Board are capped.
- **The same Board in two tabs** ([#60](https://github.com/Danie1Le/interview-quest/issues/60)). When another tab saves this Board, or Sync does, the open Board reloads it. Edits not saved yet go on top, so strokes from both tabs are kept, and a gesture or text in progress finishes first. For a shape changed in both, the last save wins, a delete included. A Board imported or reset in another tab stays so: only edits not saved yet and later strokes go on top.
- **Undo and redo** cover add, move, resize and delete, and are cleared when the Board is closed, or when it reloads another tab's or Sync's changes.
- A Step with a Board can be opened and edited again at any time, including after it is ticked.
- Keyboard: tools and Undo / Redo are buttons in Tab order. Delete removes the selected shape. Holding Space pans while dragging, except when a button has the focus: then Space presses it. A button on this screen clicked with the mouse gives the focus back, so Space pans after that; after a tap, a key or a screen reader click it keeps it.

### 4.8 Sync (ADR 0004)

Optional. Signed-out use is unchanged.

- **Where it shows:** on http(s) pages only, and only when the Supabase address and public key are set. On `file://` pages and while the keys are empty, no sign-in UI appears.
- **Signed out:** the Backup screen has **Sign in with Google** (not while storage is unavailable: signing in leaves the page, and the progress is only there; it says "You can't sign in while storage is unavailable: it would lose the progress on this page."), and the top bar has a small **Sync** link to it.
- **After sign-in:** pull the stored copy, merge it with the local one, save the merge locally, then push it. After that, push after changes (debounced, about 2 s), and pull and merge on load, on tab focus and when the browser comes back online. The local copy is always the working copy.
- **Merge:** per entry, the newest change wins, removals included. One exception: a solve with a date wins over "before", whichever is newer, so importing solved problems never replaces a real date. On equal times the earlier day wins, and an untick wins over a solve. Remote data is checked with the Import rules before merging. The full rules and limits (ties, Reviews, removal markers, clocks, size) are in ADR 0004, "Merge rules and limits".
- **Status line:** Synced (with the account email), Syncing…, Offline (will sync), Sync error (Retry), or "Too much data to sync (over 1 MB). Clear some boards." when the copy is over the stored limit.
- **Import, Restore and Reset while signed in:** their confirms add "The change reaches every signed-in device."
- **Sign out:** stops syncing and keeps the local copy.
- **Delete my synced data:** with a confirm. Deletes the learner's stored progress and their account (so the email too), then signs out. The local copy stays.
- **Privacy line:** the footer line on hosted copies says what sign-in stores: the email and a copy of the progress.
- **Network rule:** no Sync request is made while signed out.
- **Storage:** one row per user, holding the same data as a backup file plus per-entry change times. Row-level security lets each user read and write only their own row. The SQL is in `docs/supabase.sql`.

## 5. Lesson file format (from #13)

One Markdown file per Lesson at `content/lessons/NN-slug.md`. `NN` = `order` as two digits. `slug` = `id`. The `id` is permanent: progress keys on it, never on order or filename.

### 5.1 Frontmatter (YAML)

| Field | Type | Required | Rule |
|---|---|---|---|
| `id` | string | yes | `^[a-z0-9]+(-[a-z0-9]+)*$`, equals the filename slug, listed in `content/roadmap.json` |
| `stage` | integer 1-8 | yes | equals the Stage in `roadmap.json` |
| `order` | integer 1-31 | yes | equals the position in `roadmap.json` and `NN` |
| `kind` | `concept` \| `design` \| `mock` | yes | |
| `title` | string | yes | |
| `minutes` | integer > 0 | yes | estimated reading time |
| `summary` | string | yes | one line, shown on the Today card |
| `primer` | list of `{label, url}` | yes, ≥ 1 | `url` starts with `https://github.com/donnemartin/system-design-primer` |
| `links` | list of `{label, url}` | no | outside links, `https://` only |
| `recall` | list of `{id, q, a}` | yes for `concept`/`design`; must be absent or empty for `mock` | `id` matches the id regex and is unique within the file |
| `interview` | `{prompt, points[]}` | yes | `points` is a list of strings |

`q`, `a`, `prompt` and each point may use inline Markdown (code, bold, links).

Global question id = `<lesson-id>#<question-id>`, for example `load-balancers#l4-vs-l7`.

### 5.2 Body headings

| `kind` | Required H2 headings, in this order |
|---|---|
| `concept` | `## Idea`, `## Picture it`, `## Trade-offs` (with `### Use when` and `### Avoid when`, each a bullet list) |
| `design` | `## The problem`, `## Estimates`, `## Picture it`, `## Trade-offs` (same H3s) |
| `mock` | `## Model answer` |

Recall check and Say it come from frontmatter, so they have no body heading. Any other H2 is a lint warning and is not shown.

**Gap filled:** #13 says `## The problem` replaces `## Idea` for design Lessons and adds `## Estimates`; it does not drop the other headings, so design Lessons keep `## Picture it` and `## Trade-offs`. #13 lists mock content as "prompt, checklist, model answer"; this spec maps prompt and checklist to `interview.prompt` and `interview.points`, and the model answer to the body heading `## Model answer`.

### 5.3 Diagrams

- One fenced ` ```mermaid ` block under `## Picture it`.
- First line inside the block: `%% alt: <one sentence describing the diagram>`. Used as the accessible label.
- Use the app's classes for colour, never inline colours: node classes `main` (teal main path) and `fail` (red dashed failure); edge classes `mainEdge` and `failEdge` via Mermaid edge ids (`A e1@--> B` then `class e1 mainEdge`). The app appends the `classDef` lines (section 10.5) before rendering.
- Escape hatch: a hand-drawn SVG at `content/diagrams/<id>.svg`, referenced in the body as `![<alt text>](../diagrams/<id>.svg)`. Inlined at build time. Use only `currentColor` and the CSS variables from section 10 for colour. Counts as the one diagram.

### 5.4 Lint rules

Build **fails** (error) on:

- Missing or wrongly typed required field (table 5.1).
- `id` not matching the filename, or filename `NN` not matching `order`.
- `id`, `stage`, `order` or `title` not matching `content/roadmap.json`.
- Missing required heading for the `kind`, or headings out of order.
- `### Use when` or `### Avoid when` missing under `## Trade-offs`.
- Duplicate question `id` in one file, or a question id not matching the regex.
- `recall` present and non-empty on a `mock` Lesson; empty `recall` on `concept` or `design`.
- Mermaid block that fails `mermaid.parse` (run in the lint step with jsdom), or a referenced SVG file that does not exist.
- Two files with the same `id` or `order`.

Build **warns** (prints, does not fail) on:

- `## Idea` (or `## The problem`) longer than 250 words.
- Not exactly 1 diagram.
- Use when / Avoid when with fewer than 2 or more than 4 bullets.
- Fewer than 3 or more than 5 recall questions (`concept`, `design`).
- Fewer than 3 or more than 6 `interview.points`.
- Mermaid block without a `%% alt:` line.
- Unknown H2 heading.

A Lesson in `roadmap.json` without a file is **not** an error (content lands one Stage at a time). The lint step prints "N of 31 Lessons written".

### 5.5 Sample file

`content/lessons/08-load-balancers.md` (the content ticket for Stage 2 must check every claim against the primer before merging):

````markdown
---
id: load-balancers
stage: 2
order: 8
kind: concept
title: Load balancers
minutes: 30
summary: How one address spreads traffic across many servers, and routes around the ones that die.
primer:
  - label: Load balancer
    url: https://github.com/donnemartin/system-design-primer#load-balancer
  - label: Layer 4 load balancing
    url: https://github.com/donnemartin/system-design-primer#layer-4-load-balancing
  - label: Layer 7 load balancing
    url: https://github.com/donnemartin/system-design-primer#layer-7-load-balancing
  - label: Horizontal scaling
    url: https://github.com/donnemartin/system-design-primer#horizontal-scaling
links:   # outside link, not yet opened: the Stage 2 ticket must open it or remove it
  - label: NGINX HTTP load balancing
    url: https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/
recall:
  - id: two-jobs
    q: What two jobs does a load balancer do?
    a: Spread requests across servers, and route around unhealthy ones using health checks.
  - id: l4-vs-l7
    q: Layer 4 vs layer 7 balancing. What can each one see?
    a: Layer 4 sees IPs and ports only. Layer 7 reads the request (URL, headers, cookies), so it can route by content.
  - id: lb-spof
    q: How do you stop the load balancer being a single point of failure?
    a: Run two or more in active-passive or active-active mode, with failover between them.
  - id: algorithms
    q: Name two ways a load balancer picks a server.
    a: Any two of random, least loaded, session or cookies, round robin, or weighted round robin.
interview:
  prompt: "We expect 10k requests a second. How do you keep the web tier up if one server dies?"
  points:
    - Put a load balancer in front of a pool of stateless web servers.
    - Health checks take a dead server out of rotation.
    - Choose layer 4 for speed or layer 7 to route by URL or cookie.
    - Run the balancer itself in a redundant pair so it is not a single point of failure.
    - Keep session state out of the web servers so any server can take any request.
---

## Idea

A load balancer sits in front of your servers and spreads incoming requests across them. Clients talk to one address. The balancer picks a healthy server for each request.

That lets you add servers to scale out, and it stops sending traffic to a server that dies. It can also end TLS, so servers don't each decrypt, and keep a user on the same server when needed (sticky sessions).

## Picture it

```mermaid
%% alt: Three clients send requests to one load balancer, which forwards them to two healthy servers; a third server fails its health check and gets no traffic.
flowchart LR
  C1[client] --> LB
  C2[client] --> LB
  C3[client] --> LB
  LB[load balancer]:::main
  LB e1@--> S1[server]
  LB e2@--> S2[server]
  LB e3@-.-> S3[server: health check fails]:::fail
  class e1,e2 mainEdge
  class e3 failEdge
```

## Trade-offs

### Use when

- Traffic is too much for one server.
- You need no single point of failure in the app tier.
- You want rolling deploys: drain one server at a time.

### Avoid when

- One server is plenty: a balancer adds a hop and a bill.
- The balancer itself has no replica: now it is the single point of failure.
- Servers keep session state locally: sticky sessions hide the problem.
````

## 6. Rules

All rules are pure functions in `web/src/logic/`. They take the state and `today` (a local `Day` string) as arguments and never read the clock themselves.

Definitions used below:

- `Day` = local date `"YYYY-MM-DD"`. `addDays(d, n)`, `weekday(d)` (0 = Sunday), `daysBetween(a, b)` = whole days from a to b.
- `isStudyDay(d)` = `weekday(d) != 0` (Monday to Saturday).
- The Video plan has 40 Steps (`STEPS.length`) and the System Design tab lists 31 Lessons. There is no fixed target date.
- A Step is an **extra** when `videos.json` marks it `"extra": true`: the harder infrastructure designs at the end of the plan, optional. Every other Step is a **main Step**; extras always come after every main Step (`checkVideos` enforces it, and needs at least one main Step). The **last main Step** is the final boss: the last Step without `extra`, which earns the Final boss Badge and gets the crown. Extras keep their dates, stay on System Design and can be ticked, but do not count toward Pace, "all done", "All worlds cleared" or the next boss. `MAIN_STEPS` (`videoPlan.ts`) is the one list of main Steps.
- `Lessons` = the 31 entries of `roadmap.json` in order. `written` = the subset with a file.

### 6.1 Lesson done

A Lesson is done when every Recall check question is marked Got it or Missed it **and** Finish lesson was clicked. For `mock`, Finish alone is enough.

```
finishLesson(state, lesson, today):
  require lesson not done
  require kind == "mock" or every q in lesson.recall has state.lessons[id].marks[q.id]
  for each q with mark "missed":
    state.recall["<id>#<q.id>"] = { box: 0, due: addDays(today, 1) }
  # "got" marks write nothing: those questions never enter the Warm-up
  state.lessons[id] = { done: today }        # drops at and marks
```

- `nextLesson(state)` = first Lesson in `written` order with no `done`. Null if none.
- `resumeSection(state, id)` = `state.lessons[id].at` when not done, else none.
- Example: Lesson `load-balancers`, 4 questions. User marks `two-jobs` Got it, `l4-vs-l7` Missed it, `lb-spof` Got it, `algorithms` Missed it, and clicks Finish on 2026-11-18. Result: `lessons["load-balancers"] = { done: "2026-11-18" }`, `recall["load-balancers#l4-vs-l7"] = { box: 0, due: "2026-11-19" }`, same for `#algorithms`.
- Example: user reads to Trade-offs and closes the tab. `lessons["load-balancers"] = { at: "tradeoffs" }`. The Lessons list on System Design shows "Resume".

**Gap filled:** #14's storage shape has no place for marks on a half-done Lesson, which "keeps its position" requires. This spec adds optional `marks` to `LessonProgress`. It also writes recall entries at Finish, not at each click, so a changed mark never leaves a stray Warm-up card.

### 6.2 Warm-up (Leitner-lite)

Boxes: `0` = due tomorrow after a miss, `1` = due in 3 days, `2` = retired (`due: null`).

```
answerWarmup(state, gid, result, today):
  card = state.recall[gid]
  if result == "missed": card = { box: 0, due: addDays(today, 1) }
  else if card.box == 0: card = { box: 1, due: addDays(today, 3) }
  else if card.box == 1: card = { box: 2, due: null }        # retired
  card.seen = today
  state.recall[gid] = card

warmupList(state, today):
  answeredToday = count of cards with seen == today
  slots = max(0, 5 - answeredToday)
  due = cards with box in {0, 1} and due <= today and seen != today
  sort due by: due ascending, then Lesson order, then question position in the file
  return first `slots` of due
```

- Max 5 questions answered per day. Oldest due first.
- Skippable. Skipping writes nothing. Skipped questions stay due and come back the next day (still sorted oldest first).
- Minutes shown = `ceil(n / 2)` for `n` questions (about 30 s each).
- Recall keys whose Lesson or question no longer exists are kept in storage but never shown.

Worked example:

| Day | Event | Card `load-balancers#l4-vs-l7` |
|---|---|---|
| Wed 11-18 | Missed in Lesson, Finish | `{box 0, due 11-19}` |
| Thu 11-19 | Warm-up: Got it | `{box 1, due 11-22, seen 11-19}` |
| Sun 11-22 | Warm-up: Missed it | `{box 0, due 11-23, seen 11-22}` |
| Mon 11-23 | Warm-up: Got it | `{box 1, due 11-26, seen 11-23}` |
| Thu 11-26 | Warm-up: Got it | `{box 2, due null, seen 11-26}` (retired) |

Cap example: 8 cards due on Monday. Warm-up shows the 5 oldest. User answers all 5. `warmupList` now returns `[]` ("Warm-up done"). Tuesday: the 3 left over plus any newly due, oldest first, up to 5.

Sunday is not special: due cards show on Sunday too. Warm-up is optional every day.

**Gap filled:** #14's recall shape is `{box, due}`. Enforcing "max 5 a day" needs to know what was answered today, so this spec adds optional `seen` (last Warm-up answer day). Retired is `box: 2, due: null`.

### 6.3 Streak

An **active day** has at least one Step ticked that day (`videos[*]`), one Lesson finished that day (`lessons[*].done`), one NeetCode problem solved that day (`solved[*]`, ignoring `"before"`) or one Shaky problem reviewed that day (`reviews[*].date`). Warm-up answers do not count.

```
streak(state, today):
  A = set of active days
  d = today if today in A else addDays(today, -1)   # today still open
  n = 0
  loop:
    if d in A: n += 1; d = addDays(d, -1)
    else if weekday(d) == 0: d = addDays(d, -1)     # empty Sunday: skip, no break, no count
    else: break
  return n
```

- An active Sunday counts +1. An empty Sunday is skipped.
- Examples (A = active):
  - Fri 11-13 A, Sat 11-14 A, Sun 11-15 empty, Mon 11-16 A, today Mon 11-16 → **3**.
  - Same, but today Mon 11-16 not active yet → start at Sun (empty, skip) → Sat, Fri → **2**.
  - Sat 11-14 A, Sun 11-15 A, Mon 11-16 A, today Mon → **3**.
  - Thu 11-12 A, Fri 11-13 empty, Sat 11-14 A, today Sat → **1**.
  - Nothing ever → **0**.

**Changed ([#29](https://github.com/Danie1Le/interview-quest/issues/29)):** #14 named only Lessons and solves. Shaky reviews count too, as in v1, including those saved before the change. v1's timer minutes do not.

### 6.4 NeetCode daily pick

Data: `PROBLEMS`, `LISTS`, `CATEGORY_ORDER` (section 8: 250 problems; NeetCode 75 = the Blind 75; NeetCode 150; NeetCode 250 = all). Points: Easy 1, Medium 2, Hard 3. Budget: weekday (Mon-Fri) 4, weekend (Sat, Sun) 3.

```
currentList(state) = the list with id state.list     # picked by the learner, never changed by the app

todayPicks(state, today):
  ph = currentList(state); done = state.solved     # one solve counts in every list
  budget = weekday(today) in {0, 6} ? 3 : 4
  picks = problems of ph (in order) with done[slug] == today     # solved today stay listed
  used = sum of points of picks
  for p in ph.problems in order:
    if done[p.slug]: continue
    if picks not empty and used + points(p) > budget: break      # stop, do not skip ahead
    picks.append(p); used += points(p)
  return picks

reviewQueue(state, today):   # Shaky problems due for review, max 3
  out = []
  for p in PROBLEMS (in order):
    if not state.shaky[p.slug]: continue
    last = state.solved[p.slug] (a day, "before", or none)    # Shaky problems from any list
    if last is none: continue
    if last != "before" and daysBetween(last, today) < 2: continue
    lastReview = latest state.reviews[*].date for p.slug
    if lastReview and daysBetween(lastReview, today) < 3: continue
    out.append(p); if len(out) == 3: break
  return out
```

- `finishDay(problems, solved, today)` is the Finish estimate: it runs the same pick day by day from today, with each day's budget, as if every pick is solved on its day, and returns the day the last problem goes (none when nothing is left). Shaky reviews cost no points. It is worked out on each render and never saved: no target date (ADR 0003).
- Clicking **Reviewed** appends `{slug, date: today}` to `reviews`.
- Unpressing **Shaky** on a review row does the same, then clears the Shaky flag, so the problem never returns until it is flagged again (Today status line: "Reviewed <name>. No longer Shaky.").
- The first pick is always added even if it alone exceeds the budget.
- Worked example (synthetic fixture: NeetCode 75 picked, its first 4 problems in list order, "Contains Duplicate", "Valid Anagram", "Two Sum" and "Group Anagrams", are marked solved, e.g. "before" marks from a v1 import). The next unsolved are "Top K Frequent Elements" (M), "Encode and Decode Strings" (M), "Product of Array Except Self" (M).
  - Monday (budget 4): picks = "Top K Frequent Elements" and "Encode and Decode Strings" (2 + 2 = 4).
  - User solves the first one on Monday: it stays in the list (solved today), `used` = 2, then the second Medium fits (4). Still two rows; no third problem is pulled in.
  - Saturday (budget 3): "Top K Frequent Elements" (2), next Medium would make 4 > 3 → stop. One pick.
  - If the next two were Easy then Medium on Saturday: 1 + 2 = 3 → both.
- Review example: problem X solved 11-10, marked Shaky. On 11-11 not due (1 day). On 11-12 due. Reviewed 11-12. Due again 11-15.

### 6.5 Pace

Shown in every copy, hosted and local. Pace compares the main Steps a learner has ticked with the main Steps due by today on that learner's own dates. Extras never count, so finishing every main Step on time is never "behind" once the extras' dates pass.

```
stepDate(n) = the n-th study day (Monday to Saturday) counting from the Start date as Step 1.
              A Start date on a Sunday begins on the Monday after.
stepsDue(today) = number of main Steps with stepDate(n) <= today   (0..34)
stepsDone = number of ticked main Steps
delta = stepsDone - stepsDue
```

Pace line text:

- `stepsDone == 34` (every main Step): "All main Steps done."
- `delta == 0`: "On pace: <done> of <due> Steps due."
- `delta > 0`: "<delta> ahead: <done> Steps done, <due> due."
- `delta < 0`: "<-delta> behind: <done> Steps done, <due> due."

Use "Step" in the singular when the number is 1. Sundays have no new Step due. There is no fixed target date.

Worked examples (Start date Monday 2026-01-05, for the example only; one Step per study day):

| Today | Steps done | Steps due | Line |
|---|---|---|---|
| Mon 2026-01-05 | 0 | 1 | 1 behind |
| Mon 2026-01-05 | 1 | 1 | on pace |
| Sun 2026-01-11 | 6 | 6 | on pace |
| Tue 2026-01-13 | 6 | 8 | 2 behind |
| Tue 2026-01-13 | 9 | 8 | 1 ahead |

A Start date on a Sunday: Step 1 is due the next Monday, and nothing is due before it.

No ticked Step and no Start date set by hand: nothing is due, on any day ("On pace: 0 of 0 Steps due.").

### 6.6 Missed days

- Steps are due on dates but not locked. Missing a day does not move the dates; the next Step stays the first unticked one. Nothing is marked "late".
- No penalties, no automatic double days, no catch-up prompts. The only signal is the honest pace line (6.5).
- NeetCode picks are always computed fresh for today; missed picks are not carried over.

### 6.7 Backup reminder (kept from v1)

```
needsBackupReminder(state, today):
  since = state.lastExport ?? min(activeDays(state))   # activeDays as in 6.3
  if since is none: false
  else daysBetween(since, today) >= (state.lastExport ? 8 : 7)
```

Hidden for the rest of the day after **Not today**. Whichever dated thing is oldest wins, whether a Step tick, a Lesson finish, a NeetCode solve or a Shaky review. Example: last export Mon 11-09 → shows from Tue 11-17. Never exported, first solve 11-09 → shows from Mon 11-16. Never exported, solve 11-09 and a Shaky review dated 11-05 (the oldest dated thing) → `since` = 11-05, shows from Thu 11-12.

Hidden while signed in to Sync (section 4.8), because Sync keeps a stored copy. It still shows after a Sync error or when there is too much data to sync, retries included, until a sync succeeds. A first sync that has not finished counts as working. On page load, a browser that was signed in last time hides this and the first-run note until the sign-in is restored or found to be gone, for 5 s at most.

### 6.8 Asking the browser to keep the data

A browser can clear a site's saved data: Safari may after seven days without a visit. On page load the app asks the browser once to keep it (`navigator.storage.persist()`). Firefox may show a permission prompt, so it never asks on the first day this browser opened the app, whatever progress Sync or an import brought, and only once there is an active day (6.3), so there is progress to keep. One key, `interview-quest-v2-keep-data`, holds that first day and then `asked`. The answer changes nothing in the app; a browser that refuses or lacks it works as before. When storage is unavailable it does not ask.

## 7. Data model

### 7.1 Types

Storage key: `interview-quest-v2` in `localStorage`. Value: JSON of `StateV2`.

```ts
type Day = string; // "YYYY-MM-DD", a real local calendar date

type SectionKey =
  | "idea" | "problem" | "estimates" | "picture" | "tradeoffs" | "recall" | "say" // concept, design
  | "prompt" | "checklist" | "answer";                                             // mock

interface LessonProgress {
  done?: Day;                                   // set by Finish lesson
  at?: SectionKey;                              // furthest section reached, while not done
  marks?: Record<string, "got" | "missed">;     // question id -> mark, while not done
}

interface RecallCard {
  box: 0 | 1 | 2;     // 2 = retired
  due: Day | null;    // null only when box == 2
  seen?: Day;         // last Warm-up answer
}

interface StateV2 {
  version: 3;                                         // 2: the old shape, converted on read (ADR 0005)
  // Video plan (#74): a Start date (Day) and the ticked Steps (Step id -> Day ticked). Exact field
  // names are in `web/src/logic/state.ts`. Boards live under their own key (section 4.7).
  lessons: Record<string, LessonProgress>;            // key: Lesson id
  recall: Record<string, RecallCard>;                 // key: "<lesson-id>#<question-id>"
  solved: Record<string, Day | "before">;             // key: NeetCode slug, one solve for every list
  list: "nc75" | "nc150" | "nc250";                   // the picked NeetCode list
  shaky: Record<string, true>;                        // key: NeetCode slug
  reviews: { slug: string; date: Day }[];
  lastExport: Day | null;
  changed: Record<string, number>;                    // entry key -> when it last changed or was removed (epoch ms)
}
```

**Change times (Sync, ADR 0004).** The store stamps `changed` on every save: each entry that differs from before gets the current time, removals included, and no time is recorded later than now. Keys are entry keys: `start`, `lastExport`, `list`, `videos/<Step id>`, `solved/<slug>`, `shaky/<slug>`, `lessons/<id>`, `recall/<lesson id>#<question id>`, `boards/<Board id>`, `reviews/<slug>/<day>`. A key without its entry is a removal marker, kept while the key can name an entry (Review markers for 365 days). Old saves without `changed` load with no times. An automatic Start date is not stamped (see Video plan fields).

Other `localStorage` keys (not part of the state; only the Boards are exported and synced):

- `interview-quest-v2-boards`: the Boards (section 4.7).
- `interview-quest-v2-reminder-dismissed`, `interview-quest-v2-warmup-skipped`: the `Day` each was set.
- `interview-quest-v2-office-hidden`: `"1"` while the office on Today is hidden.
- `interview-quest-v2-theme`: `"dark"` or `"light"` (section 10.1).
- `interview-quest-v2-keep-data`: the `Day` this browser first opened the app, then `"asked"` once the app has asked the browser to keep its data.
- `interview-quest-v2-signed-in`: `"1"` while signed in to Sync.
- `interview-quest-v2-counter`: the first day, the last week counted and whether the return was counted, for the anonymous counts (hosted copy only, ADR 0002).
- `interview-quest-v2-nocount`: `"1"` after a visit with `?nocount`, which turns those counts off in this browser.
- `interview-quest-v2-corrupt-<epoch ms>`: raw text of unreadable or partly dropped data.
- `interview-quest-v2-before-<import|reset|restore>-<epoch ms>`: a safety copy (rule 7.6).
- `interview-quest-v1`: the old app's data, read on first run and never written (rule 7.4).
- `sb-<project>-auth-token` and keys that start with it: the Sync sign-in, kept by supabase-js.

**Video plan fields.** The Start date is automatic until the learner sets it on Backup; only a date set there gets a change time of its own, and it is kept, ticked Steps or not. An automatic Start date is always today while no Step is ticked (`start` is null), and the first ticked Step fixes it to that day. An automatic date saved by an older version is kept when a Step is ticked and dropped when none is. Unticking every Step makes an automatic date today again. An invalid Start date or Step tick is dropped on load (counts as dropped, rule 7.2); Boards are validated separately (section 4.7). Old saves without these fields load with an automatic Start date and no ticks. The Start date is stored only in the browser and in exports; the repo holds no learner dates.

**Several tabs.** The state provider listens to the `storage` event. When `event.key === "interview-quest-v2"` it runs `validateV2` on `event.newValue` and, if valid, replaces its in-memory state and re-renders (an invalid or null value is ignored). A version 2 value comes from a tab still running the old app: it is merged in like a sync pull and saved, so this tab's newer changes stay (ADR 0005). Writes are otherwise last-write-wins: a tab that was open before another tab changed anything reloads on that change, so a stale tab rarely overwrites newer progress. An open Board has its own rule: it keeps both tabs' strokes (section 4.7). Unit tests with a fake `localStorage` and dispatched storage events cover this.

### 7.2 Validation (`validateV2(raw): StateV2 | null`)

Runs on load and on import. Returns `{state, dropped}` or `null`. It returns `null` (reject the whole value) only when the top level is wrong: `raw` is not a plain object, `version` is not 2 or 3, or `solved` is missing or not an object (with `p1` and `p2` objects in version 2). A version 3 value whose `solved` has a `p1` or `p2` object is also rejected, at load, Import and sync pull: it is a hand-edited file and would import as no solves. Version 2 converts to version 3 as in ADR 0005: a problem solved in `p1` or `p2` stays solved (the earlier dated solve; `"before"` only when neither is dated), and `solved.p1/<slug>` / `solved.p2/<slug>` change times fold into `solved/<slug>`. Anything else is salvaged per entry: an invalid entry is dropped (per Lesson id, per recall key, per NeetCode slug, per review) and the rest is kept. `dropped` counts removed entries. Unknown NeetCode slugs are dropped silently and are not counted.

- Top level: `raw` is a plain object with `version` 2 or 3 (else reject).
- `lessons`: object. Each value is an object; `done` if present is a valid `Day`; `at` if present is a `SectionKey`; `marks` if present is an object of `"got" | "missed"`. Unknown Lesson ids are **kept** (content may land later or be renamed back).
- `recall`: object. Keys match `^[a-z0-9-]+#[a-z0-9-]+$`. `box` is 0, 1 or 2. `due` is a `Day` when box is 0 or 1, `null` when box is 2. `seen` if present is a `Day`. Unknown keys kept.
- `solved`: object of `Day | "before"`. Unknown slugs dropped.
- `list`: one of the three list ids; missing means NeetCode 250, anything else is dropped (counted) and becomes NeetCode 250.
- `shaky`: object of `true`. Unknown slugs dropped.
- `reviews`: array of `{slug: string, date: Day}`. Unknown slugs dropped.
- `lastExport`: `Day` or `null`; any other value becomes `null` (counts as dropped).
- `changed`: object. Keys match an entry key (format in 7.1). Values are positive safe integers. Any other key or value is dropped (counted). Missing means no times.
- Missing optional containers (`lessons`, `recall`, `shaky`, `reviews`) default to empty. A container of the wrong type (for example `recall` is an array) is replaced by empty and counts as dropped. A missing or malformed `solved` rejects the whole value (top level).
- An unknown `at` value is treated as absent for that Lesson (the rest of that `lessons[id]` is kept; it counts as one dropped value). An invalid mark inside `marks` is dropped, not the Lesson.
- Worked example: a later release removes the section key `"estimates"`. Stored: `lessons: {"a": {at: "estimates", marks: {"q1": "got"}}, "b": {done: "2026-02-30"}, "c": {done: "2026-11-12"}}`, `recall: {"c#q1": {box: 1, due: "2026-11-20"}, "c#q2": {box: 7, due: null}}`. Result: `a` kept as `{marks: {q1: "got"}}` (unknown `at` treated as absent), `b` dropped (invalid date), `c` kept, `recall["c#q1"]` kept, `recall["c#q2"]` dropped (box 7). `dropped = 3`. The whole state is **not** rejected.
- A `Day` is valid only if it matches `^\d{4}-\d{2}-\d{2}$` and round-trips through the local calendar (so `2026-02-30` is invalid).

### 7.3 Load and first run

```
load():
  try raw = localStorage.getItem("interview-quest-v2") catch → storageOk = false; return firstRun()
  if raw is null: s = firstRun(); save(s); return s
  v = validateV2(JSON.parse(raw))           # parse errors count as invalid → v = null
  if v and v.dropped == 0: return v.state
  key = "interview-quest-v2-corrupt-" + Date.now()
  try localStorage.setItem(key, raw)        # the raw original, whenever anything was dropped or rejected
  catch: key = none
  if v:                                     # salvaged: keep the rest
    warn("N saved entries were unreadable and were dropped. " + (key ? "A copy of the original is kept under <key>." : "They could not be backed up."))
    save(v.state); return v.state
  warn("Saved progress was unreadable. " + (key ? "A copy is kept under <key>." : "It could not be backed up.") + " Starting fresh.")
  s = firstRun(); save(s); return s

firstRun():
  try v1raw = localStorage.getItem("interview-quest-v1") catch → v1raw = null    # storage unavailable: no v1 data
  c = v1raw ? carryV1(JSON.parse(v1raw)) : null       # errors → null
  return c ?? seed()

seed(): empty StateV2 (no solves, lessons, recall, reviews; lastExport null; list NeetCode 250, `list: "nc250"`, ADR 0005)
```

**Gap filled:** when the whole value is rejected the fallback is `firstRun()`, so v1 NeetCode progress is carried over again instead of being lost.

### 7.4 v1 carry-over, export, import

`carryV1(raw)`: accepts a v1 state (plain object with a `solved` object, no `version` field). Copies only `solved` (its `p1` and `p2` maps become one solve per problem, the earliest dated solve, "before" only if neither has a date, as in 7.2 and ADR 0005), `shaky`, `reviews`, `lastExport`, validated with the same field rules as 7.2. Ignores XP, `achievements`, `timer`, `timerStart`, `sd`, `longest`, `early`, `owl`, `lastLevel` entirely, even if they are malformed. Returns a `StateV2` with empty `lessons` and `recall`, or `null` if a carried field is malformed. The `interview-quest-v1` key is never written or deleted.

Export:

- File `interview-quest-v2-YYYY-MM-DD.json`, content `JSON.stringify(state, null, 2)` after setting `lastExport = today` and saving. The file includes the Start date and ticked Steps, the change times (`changed`), plus the saved Boards under `boards` when there are any.
- Change times travel with Import. A v2 file brings its own times. Each entry the import adds, changes or removes is stamped now, so the import holds through Sync. There are two exceptions. An automatic Start date that replaces an automatic one stays unstamped, so it does not become a date set by hand. And a "before" that replaces a dated solve is stamped, but gives way in Sync to a copy that has the date (ADR 0004). Every other entry keeps the later of its two times, never later than now. A v1 file stamps the NeetCode entries it changes.

Import (`parseImport(text, current): {kind, state} | error`). Before an import is applied, write the safety copy (rule 7.6):

| File | Detected by | Result |
|---|---|---|
| v2 export | `version` 2 or 3 | `validateV2`. Replaces the whole state, including the Start date and ticked Steps, after confirm "Replace your current progress with this file?". Boards in the file are validated and replace saved Boards with the same id; saved Boards not in the file are kept, because Boards get no safety copy (rule 7.6) and a file without Boards must not wipe them. |
| v1 export | no `version`, has `solved` object | `carryV1`. Replaces `solved`, `shaky`, `reviews`, `lastExport`; keeps current `lessons` and `recall`. Confirm "Replace your NeetCode progress with this v1 file? Lesson progress is kept." |
| anything else | | "Import failed: not a valid progress file. Nothing changed." |

**Gap filled:** #14 says import accepts v1 files. A v1 file has no Lesson progress, so replacing the whole state would wipe it; this spec merges only the NeetCode fields.

### 7.5 Reset

Reset first writes the safety copy (rule 7.6; if that fails it changes nothing until the learner confirms again), then sets the state to `seed()` (not `firstRun()`: v1 is not re-imported) and saves.

### 7.6 Safety copy before Import, Reset and Restore

Before Import applies or Reset runs, write the current state (`JSON.stringify`) to `interview-quest-v2-before-<import|reset>-<epoch ms>`. If `setItem` throws, Import and Reset change nothing and ask again (section 4.6), because someone with full storage may need them to free space. Going on without a copy writes none, so the change gets all the room there is, and the result line adds "Could not keep a safety copy." A new copy is always the newest: when an existing copy has the same or a later time (the clock was once ahead), the key gets a second number, one more than that time, as in `-before-reset-<epoch ms>-<later number>`. Copies sort by the last number; the date shown comes from the first. Then delete all but the newest 3 keys that start with `interview-quest-v2-before-` (newest = largest last number). The Backup screen lists the key (section 4.6). The `-corrupt-` keys are not pruned by this rule. One exception, on load: a version 3 `-corrupt-` copy that validates with nothing dropped (a new save the old app set aside, ADR 0005) is merged back per entry. The copy is removed only after the merged state is saved (with storage unavailable it stays for the next load), and only version 3 copies are merged; any other `-corrupt-` copy stays.

**An import is all or nothing.** The file's Boards are written first, then the state. If either cannot be saved, the import is undone: the state, its change times and the stored Boards go back exactly, the copy just written is removed, no older copy is pruned, and Sync sees no change. If a safety copy was written, it may have taken the room, so Import then asks again as if none could be kept. So progress is never saved without the file's Boards.

**Restore** swaps the current state with the newest safety copy, checked with `validateV2` (one that cannot be read changes nothing). First the current state is written to `interview-quest-v2-before-restore-<epoch ms>`; when that fails nothing is restored. Then the copy replaces the whole state and every entry it changes is stamped now, as in an import. If that state cannot be saved, the restore is undone: the state and its change times go back, the copy just written is removed, Sync sees no change, and the same copy is still offered. Both failures say "This browser could not save the change, so nothing was restored. Your progress is as it was." The restored copy is removed once the state is saved and nothing in it was dropped, so a swap never pushes an older copy out, and restoring again goes back. Boards are not in safety copies: Restore leaves the saved Boards as they are.

## 8. NeetCode data

`web/src/data/neetcode.ts` holds `CATEGORY_ORDER` (neetcode.io's category order), the NeetCode 250 problem list in neetcode.io's order (category, name, difficulty, slug, and a mark for the 150), the Blind 75 slug set, `PROBLEMS` (all 250, in that order), and `LISTS`: NeetCode 75 (the Blind 75, Hards included), NeetCode 150 and NeetCode 250, each in that order. Problem URL: `https://neetcode.io/problems/<slug>/question`. A unit test asserts 250 problems (60 Easy, 155 Medium, 35 Hard), 75 in NeetCode 75 (7 Hards), the original 150 in NeetCode 150, and neetcode.io's category and problem order. NeetCode 75 and 150 are subsets of `PROBLEMS`, so they keep its order.

## 9. Roadmap content

`content/roadmap.json` (shape; the scaffold ticket writes all 8 Stages and 31 Lessons from the table below):

```json
{
  "stages": [
    {
      "n": 1,
      "title": "Foundations and interview method",
      "short": "Foundations",
      "lessons": [
        { "id": "interview-approach", "title": "How to approach a system design interview" },
        { "id": "performance-scalability", "title": "Performance, scalability, latency, throughput" }
      ]
    }
  ]
}
```

Lesson order = position across all Stages (1-31). The linter checks each Lesson file's `id`, `stage`, `order` and `title` against this file.

Full table (from `docs/research/primer-split.md` on branch `research/primer-split`; primer anchors are in that doc and go into each Lesson's `primer` field):

| # | id | File | Stage | Title | Kind | Goal |
|---|---|---|---|---|---|---|
| 1 | `interview-approach` | `01-interview-approach.md` | 1 | How to approach a system design interview | concept | Recite the 4-step framework and what each step produces. |
| 2 | `performance-scalability` | `02-performance-scalability.md` | 1 | Performance, scalability, latency, throughput | concept | Tell a performance problem from a scalability problem; pick latency or throughput. |
| 3 | `back-of-envelope` | `03-back-of-envelope.md` | 1 | Back-of-the-envelope numbers | concept | Estimate QPS, storage, bandwidth from user counts in 5 minutes. |
| 4 | `cap-consistency` | `04-cap-consistency.md` | 1 | CAP theorem and consistency patterns | concept | Choose CP or AP for a given system and name the consistency level. |
| 5 | `availability-patterns` | `05-availability-patterns.md` | 1 | Availability patterns | concept | Compute availability in parallel vs sequence; explain active-passive vs active-active. |
| 6 | `dns` | `06-dns.md` | 2 | DNS | concept | Trace a lookup; name DNS-based routing options. |
| 7 | `cdn` | `07-cdn.md` | 2 | CDN | concept | Choose push vs pull CDN for a workload. |
| 8 | `load-balancers` | `08-load-balancers.md` | 2 | Load balancers | concept | Explain L4 vs L7 and how the LB removes a single point of failure. |
| 9 | `reverse-proxy` | `09-reverse-proxy.md` | 2 | Reverse proxy | concept | State when a reverse proxy beats an LB and vice versa. |
| 10 | `application-layer` | `10-application-layer.md` | 2 | Application layer, microservices, service discovery | concept | Split web tier from app tier; justify (or reject) microservices. |
| 11 | `rdbms-acid` | `11-rdbms-acid.md` | 3 | RDBMS and ACID | concept | Define ACID and say when an RDBMS is the default pick. |
| 12 | `replication` | `12-replication.md` | 3 | Replication | concept | Describe failure and lag behavior of each replication mode. |
| 13 | `federation-sharding` | `13-federation-sharding.md` | 3 | Federation and sharding | concept | Pick a shard key; list the costs (joins, rebalancing, hot keys). |
| 14 | `denormalization-sql-tuning` | `14-denormalization-sql-tuning.md` | 3 | Denormalization and SQL tuning | concept | Trade write cost for read speed; name 5 tuning moves. |
| 15 | `nosql-families` | `15-nosql-families.md` | 3 | NoSQL families | concept | Match each NoSQL type to a use case. |
| 16 | `sql-or-nosql` | `16-sql-or-nosql.md` | 3 | SQL or NoSQL | concept | Justify a store choice in one minute using the primer's reasons. |
| 17 | `where-to-cache` | `17-where-to-cache.md` | 4 | Where to cache | concept | List cache layers; prefer object-level over query-level caching. |
| 18 | `cache-update-strategies` | `18-cache-update-strategies.md` | 4 | Cache update strategies | concept | Pick a strategy per workload; name invalidation and staleness risks. |
| 19 | `queues-back-pressure` | `19-queues-back-pressure.md` | 5 | Queues and back pressure | concept | Decide what to move off the request path; explain back pressure. |
| 20 | `http-tcp-udp` | `20-http-tcp-udp.md` | 6 | HTTP, TCP, UDP | concept | Pick TCP vs UDP; name HTTP verbs and idempotency. |
| 21 | `rpc-vs-rest` | `21-rpc-vs-rest.md` | 6 | RPC vs REST | concept | Choose RPC for internal, REST for public APIs, with reasons. |
| 22 | `security-basics` | `22-security-basics.md` | 6 | Security basics | concept | State the 4 baseline practices and where they apply in a design. |
| 23 | `pastebin-url-shortener` | `23-pastebin-url-shortener.md` | 7 | Pastebin / URL shortener | design | Run the 4 steps end to end on a read-heavy service. |
| 24 | `twitter-timeline-search` | `24-twitter-timeline-search.md` | 7 | Twitter timeline and search | design | Explain fan-out on write vs read. |
| 25 | `web-crawler` | `25-web-crawler.md` | 7 | Web crawler | design | Design a crawl queue with dedupe and politeness. |
| 26 | `mint` | `26-mint.md` | 7 | Mint.com | design | Design an async pipeline with per-user data and budgets. |
| 27 | `social-graph` | `27-social-graph.md` | 8 | Social graph data structures | design | Model friends and shortest path across sharded users. |
| 28 | `search-kv-store` | `28-search-kv-store.md` | 8 | Key-value store for a search engine | design | Design an LRU query cache with a sharded memory tier. |
| 29 | `sales-rank` | `29-sales-rank.md` | 8 | Amazon sales rank | design | Design batch aggregation with MapReduce-style ranking. |
| 30 | `scale-on-aws` | `30-scale-on-aws.md` | 8 | Scale to millions of users on AWS | design | Walk 1 user to 10M+ users, adding one component per step. |
| 31 | `mock-interview` | `31-mock-interview.md` | 8 | Mock interview and review | mock | Time-boxed solo run on one unseen question from the additional list, then self-review. |

Stages:

| n | Title | Short (System Design bar) | Lessons |
|---|---|---|---|
| 1 | Foundations and interview method | Foundations | 1-5 |
| 2 | Edge and application tier | Edge & app | 6-10 |
| 3 | Databases | Databases | 11-16 |
| 4 | Caching | Caching | 17-18 |
| 5 | Asynchronism | Async | 19 |
| 6 | Communication and security | Comms & security | 20-22 |
| 7 | Interview problems I | Problems I | 23-26 |
| 8 | Interview problems II and capstone | Problems II | 27-31 |

Content rules for every Stage PR (from #11 and #13):

- Each claim matches the linked primer section. No invented numbers.
- Every primer anchor opens the right heading.
- Outside links (the "thin sections" list in the research doc) are opened and confirmed before use; the research doc did not re-fetch them.
- Skip what the research doc lists under "Skip for new-grad interviews".
- `minutes`: target 30. Design Lessons may go to 45, the mock to 60. Say the real estimate.

## 10. Design baseline (Variant A "Editorial", #12)

Source: branch `prototype/visual-style`, `prototype/visual-style/index.html`, `.A` rules. Do not merge the prototype.

### 10.1 Colour tokens

Defined as CSS variables on `:root`, mapped into Tailwind theme colours. Since #57 dark is the default (`:root`) and light applies under `:root[data-theme="light"]`; a sun/moon button in the top bar switches them and this browser remembers the choice under `interview-quest-v2-theme` (`"dark" | "light"`, missing = dark). An inline script in `index.html` sets `data-theme` before first paint. Diagrams follow the same theme, not the OS setting.

Game layer (#57): `--xp` is a warm gold (`#e8b85a` dark, `#765300` light) used only for XP, levels, the streak flame and earned badges (`text-xp`, `bg-xp/15`). Gold on its own 15% chip over `--surface` is 6.33 (dark) and 5.06 (light).

| Role | Variable | Light | Dark | Used for |
|---|---|---|---|---|
| Ground | `--ground` | `#ffffff` | `#161615` | page background |
| Surface | `--surface` | `#f4f3f1` | `#21211f` | panels, recall cards |
| Border | `--border` | `#e8e6e1` | `#34332f` | row rules, panel separators (decorative) |
| Control border | `--control-border` | `#8a8984` | `#75746f` | secondary button border, checkbox and toggle outline, not-started System Design node outline |
| Track | `--track` | `#e2e0da` | `#3a3934` | empty progress cells and strip segments |
| Text (ink) | `--text` | `#1f201d` | `#ecebe7` | body text, done cells, primary button fill |
| Muted | `--muted` | `#636361` | `#a3a29d` | labels, sublines |
| Accent (teal) | `--accent` | `#1b6e66` | `#5fb3a8` | the teal list below |
| Danger | `--danger` | `#c4242a` | `#f0706b` | diagram failure path, Reset text |
| On ink | `--on-ink` | `#ffffff` | `#161615` | text on the primary button |

- Teal is the only accent. This list is complete; teal appears nowhere else outside the 3D office scene (the colour criterion in section 12 checks it):
  1. Section strip filled segments (Lesson page).
  2. The next Step on System Design: the world map's next node ring (pulsing) and current world badge ring, and the System Design strip's "next" cell and boss icon on Today.
  3. **Show answer** and **Show model answer** text buttons.
  4. The interview callout's 3 px left rule.
  5. The focus ring on every control.
  6. Diagram main path: the `main` node class and the `mainEdge` class (section 10.5).
  There is no accent tint colour: do not define one.
- No gradients anywhere. No shadows on panels.
- Dark values are starting points derived from the same roles. The scaffold ticket recomputes every ratio below with the WCAG formula and adjusts a value only if a ratio fails.
- Contrast rules (WCAG 2.2 1.4.3 and 1.4.11):
  - Text: at least 4.5:1 against the background it sits on. Computed for the values above: muted on surface 5.43 (light), accent on surface 5.46 (light) and 6.53 (dark), accent on ground 6.05 (light) and 7.33 (dark).
  - Filled progress marks and done-state marks (done cells and strip segments in `--text`, next cell and strip segments in `--accent`, check marks): at least 3:1 against their background. Computed: `--text` on ground 16.37 / surface 14.76 (light), 15.18 / 13.52 (dark); `--accent` on ground 6.05 / surface 5.46 (light), 7.33 / 6.53 (dark).
  - The focus ring (`--accent`, same ratios) and the boundary of any control needed to identify it: at least 3:1 against the adjacent background. The old `--border` fails this (about 1.25:1 on white), so controls use `--control-border`. Computed: light `#8a8984` is 3.50 on ground and 3.16 on surface; dark `#75746f` is 3.87 on ground and 3.44 on surface.
  - Exempt (decorative, no information lost without them): unfilled `--track` cells and strip segments, `--border` row rules and panel separators. Their meaning is also given by text ("6 of 31 Lessons", link names).

### 10.2 Type

- `Newsreader` (400, 500): Today and System Design h1 44 px / 1.15 (34 px under 820 px), Lesson h1 40 px (34 px phones), quest card h2 on Today 24 px / 1.2, world h2 on System Design 22 px, level number in the HUD, toast titles, section h2 22 px / 1.3 weight 500. Nowhere else.
- `Public Sans` (400, 500, 600): everything else, 15 px / 1.55.
- Labels 13 px muted. Pills 12 px. Stage short names under the bar 12 px (prototype used 11 px; raised for legibility).
- Tabular figures (`font-variant-numeric: tabular-nums`) for every count, date and minute value.
- Letter spacing on h1: -0.01em.

### 10.3 Spacing, layout, shape

- Spacing scale (px): 4, 6, 8, 12, 16, 20, 24, 32, 40, 48.
- Page padding: 40 px top, 16 px sides, 120 px bottom. Top bar margin-bottom 48 px.
- Today: centred column max 1100 px, 12-column grid, 16 px gutter. Row 1 spans 8/4, row 2 spans 6/6. Under 820 px every panel spans 12.
- Lesson and Warm-up: 680 px reading column. Section h2 margin-top 40 px.
- Panel: `--surface`, radius 22 px, padding 24 px, no border, no shadow.
- Inner cards (recall, trade-off panels): radius 16 px, padding 16 px 20 px.
- Buttons and pills: fully rounded (999 px), 40 px tall, padding 0 20 px, weight 500.
  - Primary: `--text` fill, `--on-ink` text.
  - Secondary: `--ground` fill, 1 px `--control-border`, `--text` text.
  - Text button: no fill, `--accent` text (Show answer) or `--muted` (Skip today, Change).
- Small pill (difficulty, kind): 12 px text, padding 2 px 8 px, `--ground` fill, `--muted` text.
- Row lists: 12 px vertical padding, 1 px `--border` top rule except the first row.
- Section strip: 4 px tall segments, radius 2 px, 6 px gap, sticky top with `--ground` behind it.
- System Design strip on Today: 8 Stage groups in a 4-column grid, 3 px gap between cells, cells 8 px tall, radius 4 px; bosses as 12-16 px icons.

### 10.4 Components

Shell (top bar + nav + ThemeToggle), Panel, Button (primary/secondary/text), Pill, SectionStrip, RecallCard (question, reveal, marks, Change), TradeoffPanels, InterviewCallout, ProblemRow (NeetCode), Banner (backup / storage / corrupt), LiveRegion (status messages), MermaidDiagram. Game layer (#57): Hud, QuestCard (WarmupQuest, NeetCodeQuest, StepQuest), XpChip, LevelBar, Flame, BadgeIcon, TrophyShelf, RoadmapStrip, MapNode (world map), Rewards (pop + toasts).

### 10.5 Mermaid theme

```ts
mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "base",
  themeVariables: {
    fontFamily: "Public Sans, system-ui, sans-serif",
    fontSize: "14px",
    background: tokens.ground,
    primaryColor: tokens.ground,        // node fill
    primaryBorderColor: tokens.text,    // ink node borders
    primaryTextColor: tokens.text,
    secondaryColor: tokens.surface,
    tertiaryColor: tokens.surface,
    lineColor: tokens.text,             // ink lines
    edgeLabelBackground: tokens.ground,
  },
});
```

Appended to every flowchart before render:

```
classDef main fill:<accent>,stroke:<accent>,color:<on-ink>
classDef fail fill:<ground>,stroke:<danger>,color:<danger>,stroke-dasharray:4 3
classDef mainEdge stroke:<accent>,stroke-width:2px,fill:none
classDef failEdge stroke:<danger>,stroke-dasharray:4 4,fill:none
```

`tokens` are read from the CSS variables at render time. Diagrams re-render when the colour scheme changes. A render error shows the alt text in a muted panel instead of the diagram.

## 11. Testing

- Vitest, in `web/test/`. Pure logic needs only Node. The lesson linter test uses jsdom (for `mermaid.parse`), and so do the component tests, which render a screen or component and read or click it. Each of those files starts with `// @vitest-environment jsdom`.
- Required unit tests (every worked example in section 6 is a test case):
  - `dates`: `addDays` across month and DST boundaries, `weekday`, `isDay` rejects `2026-02-30`.
  - `warmup`: each row of the 6.2 table; cap of 5; `seen` excludes cards answered today; sort order; skipped cards stay due.
  - `nextLesson`: skips Lessons with no file; null when every written Lesson is done (the "All written Lessons done" state with 12 of 31 written, and "No Lessons written yet" with 0 written).
  - `finishLesson`: missed marks create box-0 cards due tomorrow; got marks create nothing; refuses when a mark is missing; mock needs no marks.
  - `streak`: every example in 6.3.
  - `pace` and `schedule`: step dates from a Start date (Sundays skipped, Start date on a Sunday), next Step, every row of the 6.5 table, plus singular wording. `whiteboard`: add, move, delete, undo/redo, serialize and validate. `backup`: round-trip including Start date, ticks and Boards.
  - `neetcode`: `todayPicks` examples in 6.4 (weekday, Saturday, solved-today stays listed, first pick over budget), `currentList` (no auto-advance), `reviewQueue` (2-day and 3-day gaps, max 3, `"before"` counts as old).
  - `validate`: accepts a full valid state; rejects the whole value only for a bad top level (not an object, wrong `version`, missing `solved`); for every other wrong type drops just the bad entry, including the 7.2 worked example (`dropped = 3`); drops unknown slugs; keeps unknown Lesson ids and recall keys.
  - `migrate`: v1 carry-over copies the 4 fields and ignores malformed XP fields; malformed carried field → null; bad top level → copy saved under `-corrupt-` key and `firstRun` used (with a fake `localStorage`); partly bad state → rest kept and raw original saved under `-corrupt-`; `getItem` that always throws → `load()` returns a seed with `storageOk = false`; v1 key unchanged. `storage`: a dispatched `storage` event for `interview-quest-v2` replaces state; an invalid value is ignored.
  - `restore`: the newest safety copy and the current state swap places, older copies stay, and nothing changes when the current state cannot be kept or the restored one cannot be saved.
  - `reset` and `import`: change nothing when no safety copy can be kept, until a second confirm. An import whose progress or Boards cannot be saved is undone.
  - safety copies: a new one is the newest and is kept, even when older ones have a later time.
  - `import`: v2 file replaces all; v1 file keeps `lessons` and `recall`; junk rejected; a `-before-import-` safety copy is written first, and only the newest 3 `-before-` keys remain (also for Reset).
  - `needsBackupReminder`: all three examples in 6.7 (including the one where a review is the oldest dated thing).
  - `neetcode data`: counts in section 8.
- **Lesson linter** (`web/src/content/lint.ts`): runs in `npm run build` and `npm run lint:lessons`, and a Vitest test runs it over `content/lessons/` and fails on any error. Its own tests (`web/test/lessons.test.ts`) cover every error and warning rule in 5.4. Most cases are built inline by editing `web/test/fixtures/lessons/valid-concept.md` (the sample file in 5.5); a few keep their own fixture files in that folder.
- Manual check per UI ticket (orchestrator, in the browser): open `web/dist/index.html` by double-click (`file://`), light and dark, 375 px and 1280 px wide, keyboard only.

## 12. Acceptance criteria

A ticked box is shown by the code, the content, a test or a check in a browser. An unticked box says what is missing.

- [x] `cd web && npm ci && npm run build` produces `web/dist/index.html`, which needs no other files. (The link preview image `og.jpg` is copied next to it, for the hosted site only.)
- [x] Double-clicking `web/dist/index.html` opens the app with no network access and no console errors. (Browser check, 31 December 2026.)
- [x] `npm test` passes, covering every worked example in section 6.
- [x] Build fails on a Lesson file with a missing required field, missing heading or duplicate question id; warns on length limits.
- [x] First run with v1 data present: NeetCode solved, Shaky and reviews match v1; `interview-quest-v1` unchanged.
- [x] First run with no v1 data: NeetCode 250 shows 0 solved, Level 1, 0 XP.
- [x] Today opens on the next action: the Step quest names the first unticked Step; pace line, streak, XP and level are correct.
- [x] Half-read Lesson shows Resume in the Lessons list on System Design and reopens at the saved section with marks kept.
- [x] Finish lesson is disabled until all questions are marked; after Finish the Lesson's node in that list shows done. (The main map on System Design shows Steps, ADR 0003.)
- [x] Missed questions appear in the Warm-up the next day; Got it twice retires them; max 5 per day.
- [x] Warm-up can be skipped; skipped questions stay due.
- [x] NeetCode picks come from the picked list (ADR 0005) and follow rule 6.4 (budget 4 weekdays, 3 weekends), and up to 3 Shaky reviews show.
- [x] Streak counts Step, Lesson, solve or Shaky review days and survives an empty Sunday.
- [x] Export downloads a v2 file; Import accepts v2 and v1 files and rejects junk with "Nothing changed".
- [x] Corrupt `interview-quest-v2` data is copied to a `-corrupt-` key and the user is told; one bad entry does not discard the rest.
- [x] Import and Reset first keep a safety copy (newest 3 kept). Both ask again when they can't.
- [x] Backup reminder shows after 7 days without export and hides on Not today. It stays hidden while Sync works (rule 6.7).
- [x] All 31 Lessons written and lint-clean.
- [ ] Every Stage PR passed the accuracy checklist. Not shown here: those PRs are in the earlier tracker.
- [x] Light and dark modes meet 4.5:1 text contrast and 3:1 for progress marks, focus ring and control borders (section 10.1); no gradients; teal used only in the six places listed in 10.1 and in the 3D office scene.
- [x] On every screen, Tab reaches every control with a visible focus, and nothing scrolls sideways at 375 px. Drawing on the Whiteboard needs a pointer. (Browser check, 31 December 2026.)
- [x] v1 `app/` deleted; README and CLAUDE.md point to `web/`.

## 13. The 20 tickets that built v2

All 20 are done. A ticket whose result was mostly replaced later names the section that is true now. Smaller later changes are not marked here: sections 1 to 11 say how the app works now. Later work is in the [issues](https://github.com/Danie1Le/interview-quest/issues), for example the spec [#26](https://github.com/Danie1Le/interview-quest/issues/26), "progress you can trust, and a better first two days".

1. **Scaffold the v2 web app** — Done. Create `web/` with the pinned stack, `engines.node` `>=22.12.0`, `web/.nvmrc`, `web/.npmrc` with `engine-strict=true` (if Node is older than 22.12.0, tell the user to update Node), the `rollup` peer check, `vite-plugin-singlefile`, bundled fonts, CSS tokens (light + dark, section 10, with the contrast ratios checked), Tailwind theme mapping, shell with top bar and hash router, empty screens for all 6 routes, Vitest set up with one smoke test, root `.gitignore` entries, and `content/roadmap.json` with all 8 Stages and 31 Lesson ids and titles (section 9). Also update the `CLAUDE.md` "Decisions locked" tracker line to say v2 opens from `web/dist/index.html` (`cd web && npm run build`; spec `docs/spec-v2.md`) and v1 from `app/index.html` until removed; this PR does not touch that line, because `web/` does not exist until this ticket. Done when `npm run build` gives a single `index.html` that opens by double-click and shows the shell. Depends on: none.

2. **State, storage and v1 migration** — Done. `logic/dates.ts`, `logic/state.ts` (types 7.1, `seed`, per-entry `validateV2` with the 7.2 worked example), `logic/migrate.ts` (`load`, `firstRun` with guarded v1 read, `carryV1`, corrupt backup), export/import parsing (7.4), reset, safety copies before Import and Reset (7.6), a React state provider that saves on every change and listens to the `storage` event (section 7.1), and the NeetCode data port (section 8). Unit tests per section 11, except the session rules. Depends on: 1.

3. **Lesson loader and linter** — Done. Build-time Vite plugin that reads `content/lessons/*.md`, parses frontmatter (`yaml`) and body (`marked`), splits sections by kind, inlines escape-hatch SVGs, and exposes typed Lesson objects (including `recall` and roadmap `order`); lint rules in 5.4 wired into `build` and `lint:lessons` (jsdom for `mermaid.parse`); fixture tests; the sample Lesson from 5.5 as a fixture. Depends on: 1.

4. **MermaidDiagram component** — Done. `MermaidDiagram` with the theme and class defs in 10.5, `%% alt:` to `aria-label`, re-render on colour-scheme change, render-error fallback to the alt text. Manual check by rendering the 5.5 sample diagram on a throwaway route. Depends on: 1, 3.

5. **Session rules** — Done; Pace now counts Steps (6.5). Pure functions and tests for `finishLesson`, `nextLesson` (with the "all written done" case), Warm-up (6.2), streak and the active-day set (6.3), NeetCode picks and reviews (6.4), pace (6.5), and the backup reminder (6.7, which uses the active-day set). No UI. Depends on: 2, 3.

6. **Today screen** — Done, then replaced by the quest board (4.1). Section 4.1: greeting, pace line, all four panels, every listed state, backup and storage banners, phone layout. Depends on: 2, 3, 5.

7. **Lesson page** — Done. Section 4.2: section strip, kind-specific sections, Recall check cards with marks saved, Say it reveal, mock layout, Finish rule, reading position, re-read mode. Depends on: 2, 3, 4, 5.

8. **Warm-up screen** — Done. Section 4.3: one question at a time, marking per rule 6.2, end and empty screens. Depends on: 2, 3, 5.

9. **Roadmap screen** — Done, then replaced by the map of Steps (4.4); the Stages are now its optional reading. Section 4.4: 8 Stage blocks, Lesson node states, soft lock, not-written state. Depends on: 3, 5.

10. **NeetCode tab** — Done; its Phase switch was later replaced by the list selector (4.5, ADR 0005). Section 4.5: Today block, grouped list with Solved and Shaky, links. Depends on: 2, 5.

11. **Backup screen** — Done. Section 4.6: Export, Import (v1 and v2) with confirm and result messages, Reset, storage, corrupt-key and safety-copy status. Depends on: 2.

12. **Content: Stage 1, Foundations and interview method (L1-5)** — Done. Five `concept` Lessons per section 5 and 9, lint-clean, with the accuracy checklist in the PR body. Depends on: 3.

13. **Content: Stage 2, Edge and application tier (L6-10)** — Done. Includes the sample `load-balancers` Lesson, re-checked against the primer, and the NGINX link opened or removed. Depends on: 3.

14. **Content: Stage 3, Databases (L11-16)** — Done. Depends on: 3.

15. **Content: Stage 4, Caching (L17-18)** — Done. Depends on: 3.

16. **Content: Stage 5, Asynchronism (L19)** — Done. Depends on: 3.

17. **Content: Stage 6, Communication and security (L20-22)** — Done. Depends on: 3.

18. **Content: Stage 7, Interview problems I (L23-26)** — Done. Four `design` Lessons with `## The problem` and `## Estimates`; estimates checked against the primer solutions. Depends on: 3.

19. **Content: Stage 8, Interview problems II and capstone (L27-31)** — Done. Four `design` Lessons and the `mock` Lesson 31. Depends on: 3.

20. **Delete v1 and update docs** — Done. Delete `app/`, `scripts/selfcheck.js`, `scripts/build-schedule.js` and `docs/schedule.md` (all depend on `app/`; the System Design and NeetCode tabs replace the schedule). Update `README.md` (how to build and open v2) and remove the v1 mention from the `CLAUDE.md` "Decisions locked" line (ticket 1 already added the v2 opener). Depends on: 6-11 merged and the user confirming v2 works on real data.
