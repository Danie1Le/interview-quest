# interview-quest

A study tool for CS students preparing for interviews: a system design Roadmap of 31 Lessons (adapted from the [system-design-primer](https://github.com/donnemartin/system-design-primer)) plus a NeetCode checklist.

**Use it:** https://danie1le.github.io/interview-quest/

## What it is

- **Today**: what to do next.
- **Roadmap**: 31 system design Lessons in a fixed order.
- **NeetCode**: Blind 75 and NeetCode 150 checklist.
- **Backup**: export and import your progress.

Credit: the Lessons in `content/` are adapted and rewritten from the [system-design-primer](https://github.com/donnemartin/system-design-primer) by Donne Martin, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes were made.

Method and interview notes: [docs/study-guide.md](docs/study-guide.md).

## Your progress and privacy

Progress is saved in your own browser and never leaves it. No sign-up, no cookies. The hosted site counts anonymous visits with GoatCounter (a count name only: no page path, referrer or personal data). Use the Backup screen (Export / Import) to move progress to another browser or computer. The hosted site and a local copy keep separate progress.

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

Lessons are Markdown files in `content/lessons/`. Domain terms: [GLOSSARY.md](GLOSSARY.md). Design spec: [docs/spec-v2.md](docs/spec-v2.md). Hosting decision: [docs/adr/0002-github-pages-anonymous-counts.md](docs/adr/0002-github-pages-anonymous-counts.md).
