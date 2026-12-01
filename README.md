# interview-quest

A study tool for CS students preparing for interviews: a 27-step Video plan for system design (free videos, design-it-yourself days and redos) plus a NeetCode checklist. 31 optional reading Lessons, adapted from the [system-design-primer](https://github.com/donnemartin/system-design-primer), back it up.

**Use it:** https://danie1le.github.io/interview-quest/

## What it is

- **Today**: what to do next: a warm-up, NeetCode problems and one Video plan step.
- **Roadmap**: the Video plan by week. The same steps for everyone, each on your own dates. Day 1 is the first day you open the app. You can change it on Backup. Study days are Monday to Saturday.
- **Whiteboard**: draw your own designs, with shapes, lines, text and a pen. Each design-it-yourself and redo step has its own board, and one board is free for any use.
- **Lessons**: optional reading linked from the steps.
- **NeetCode**: Blind 75 and NeetCode 150 checklist.
- **Backup**: export and import your progress.

Credit: the Lessons in `content/` are adapted and rewritten from the [system-design-primer](https://github.com/donnemartin/system-design-primer) by Donne Martin, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes were made.

Method and interview notes: [docs/study-guide.md](docs/study-guide.md).

## Your progress and privacy

Progress is saved in your own browser and never leaves it, unless you choose to sign in with Google (see below). Signing in is optional. No cookies. The hosted site counts anonymous visits with GoatCounter (a count name only: no page path, referrer or personal data). Your start date and whiteboard drawings are saved the same way. Use the Backup screen (Export / Import) to move progress, drawings included, to another browser or computer. The hosted site and a local copy keep separate progress. If you sign in, we store your email and a copy of your progress so your devices can share it. You can delete both on the Backup screen.

## Use it on two devices

- **Sign in with Google** on the hosted site, on the Backup screen. Your progress then follows you between devices. If both changed, the newest change to each item wins. Sign-in is not available in a copy opened from a file.
- **Or Export and Import** on the Backup screen, by hand.

## Run it locally

Use the Node version in `web/.nvmrc` (at least 22.12).

```
cd web
npm ci
npm run dev
```

Or build one file you can open from disk:

```
cd web
npm ci
npm run build
```

Then double-click `web/dist/index.html`. No server needed, and a local copy sends no counts.

- Open it from one fixed path in one browser; storage for local files is per browser and per path.

## Where content lives

Lessons are Markdown files in `content/lessons/`. The Video plan is described in the spec and in [ADR 0003](docs/adr/0003-video-plan-replaces-lesson-path.md). Domain terms: [GLOSSARY.md](GLOSSARY.md). Design spec: [docs/spec-v2.md](docs/spec-v2.md). Hosting decision: [docs/adr/0002-github-pages-anonymous-counts.md](docs/adr/0002-github-pages-anonymous-counts.md). The Video plan's Steps live in `content/videos.json`, checked by `checkVideos` in `npm run lint:lessons`.
