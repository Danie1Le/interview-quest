# interview-quest

Personal interview prep app: a system design Roadmap of 31 Lessons (adapted from the [system-design-primer](https://github.com/donnemartin/system-design-primer)) plus a NeetCode checklist.

Goal: interview-ready by **2026-12-14** (later is fine). Start: 2026-11-09.

## What it is

- **Today**: what to do next.
- **Roadmap**: 31 system design Lessons in a fixed order.
- **NeetCode**: Blind 75 and NeetCode 150 checklist.
- **Backup**: export and import your progress.

Credit: the Lessons in `content/` are adapted and rewritten from the [system-design-primer](https://github.com/donnemartin/system-design-primer) by Donne Martin, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes were made.

Method and interview notes: [docs/study-guide.md](docs/study-guide.md).

## Build and open

Needs Node >= 22.12.

```
cd web
npm install
npm run build
```

Then double-click `web/dist/index.html`. No server needed.

- Open it in the same Chrome or Edge you used before, so old progress carries over.
- Firefox works for new use, but its storage for local files is separate from Chrome/Edge, so old progress will not appear there.
- Use the Backup screen (Export / Import) to back up progress or move to another computer.

## Where content lives

Lessons are Markdown files in `content/lessons/`. Domain terms: [GLOSSARY.md](GLOSSARY.md). Design spec: [docs/spec-v2.md](docs/spec-v2.md).
