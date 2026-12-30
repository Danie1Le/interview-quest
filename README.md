# interview-quest

Interview Quest is a free study app for CS students getting ready for software engineering interviews. For system design it follows a 40-Step Video plan built on free Hello Interview videos, with design-it-yourself days before each mock and a whiteboard to draw on. It is beginner-first: product designs like Bitly, Twitter and Yelp come early, each long mock is split over two days, and the harder infrastructure designs (rate limiter, Top-K) come last as extras. For coding it keeps a NeetCode checklist: pick NeetCode 75, 150 or 250, and a solve counts in every list that holds it. Thirty-one optional reading Lessons, adapted from the [system-design-primer](https://github.com/donnemartin/system-design-primer), sit behind the videos.

Use it at https://danie1le.github.io/interview-quest/

https://github.com/user-attachments/assets/fafe4649-0ac4-48c0-b9f5-f4e9b86c86c9

[Watch the full 60-second film](https://danie1le.github.io/interview-quest/media/interview-quest-film.mp4)

## What's in it

- **Today** shows the next thing to do: a short Warm-up, today's NeetCode problems and one Step of the Video plan. A small 3D office walks you between them.
- **System Design** lays out the Video plan week by week. Everyone gets the same Steps on their own dates. Day 1 is the day you tick your first Step (you can change it on the Backup screen), and study days run Monday to Saturday.
- **Whiteboard** has rectangles, diamonds, ellipses, arrows, lines, text and a pen, with undo, colours and PNG export. Each design-it-yourself and redo Step gets its own board, and there is one free board for anything else.
- **Lessons** are optional reading, linked from the Steps they match.
- **NeetCode** is the problem checklist. If you solved problems before you started, paste their names or neetcode.io links into Import solved problems and they are marked as solved before.
- **Backup** exports and imports your progress, sets your start date and handles sign-in.

The Lessons in `content/` are adapted and rewritten from the [system-design-primer](https://github.com/donnemartin/system-design-primer) by Donne Martin, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes were made.

The method behind the plan, with interview notes and a back-of-the-envelope cheat sheet, is in [docs/study-guide.md](docs/study-guide.md).

## Your progress and privacy

Your progress stays in your own browser unless you choose to sign in with Google. That includes your start date and your whiteboard drawings. The app sets no cookies. The hosted site can count anonymous visits with GoatCounter, but only once a site code is set in the app. It then sends only a count name, with no page path, referrer or personal data.

If you sign in, the app stores your email and a copy of your progress with Supabase so your devices can share it. You can delete both from the Backup screen.

The hosted site and a copy you run locally keep separate progress. To move progress between them, drawings included, use Export and Import on the Backup screen.

## Use it on two devices

Sign in with Google on the Backup screen of the hosted site. Your progress then follows you between devices, and when both devices changed something, the newest change to each item wins. Sign-in does not work in a copy opened from a file.

Without signing in, you can still Export on one device and Import on the other.

## Run it locally

Use the Node version in `web/.nvmrc` (22.12 or later).

```
cd web
npm ci
npm run dev
```

To build a single file you can open from disk:

```
cd web
npm ci
npm run build
```

Then double-click `web/dist/index.html`. It needs no server, and a local copy sends no visit counts. Open it from the same path in the same browser each time, because a browser keeps the storage for local files per path.

## Where content lives

The Video plan's Steps are in `content/videos.json`, and `npm run lint:lessons` checks them with `checkVideos`. Lessons are Markdown files in `content/lessons/`.

For the reasoning behind the app, see [docs/spec-v2.md](docs/spec-v2.md) for the design spec, [GLOSSARY.md](GLOSSARY.md) for domain terms, [ADR 0003](docs/adr/0003-video-plan-replaces-lesson-path.md) for why the Video plan replaced the Lesson path, [ADR 0002](docs/adr/0002-github-pages-anonymous-counts.md) for hosting and visit counts, and [ADR 0004](docs/adr/0004-optional-google-sign-in-sync.md) for Google sign-in and how two devices merge.
