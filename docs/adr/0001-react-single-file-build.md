# React with a build step, bundled into one HTML file

v2 is written in React + TypeScript + Tailwind and built with Vite. `vite-plugin-singlefile` inlines all JavaScript, CSS, fonts and Lesson content into one file, `web/dist/index.html`, so the app still opens by double-click from disk with no server, like v1. v1 used plain classic `<script>` files with no build, which kept setup at zero but made a growing UI (six screens, 31 Lessons of Markdown, Mermaid diagrams, typed state with migration) hard to change safely. We accept a Node toolchain, a build before every use, and a large file (Mermaid alone was estimated at 1-2 MB; measured 3.2 MB single-file with its optional libraries stubbed, see PR #44) in exchange for components, type checks, unit tests with Vitest, and a build-time linter that rejects broken Lesson files.

## Considered Options

- **Keep v1's no-build classic scripts.** Rejected: Markdown parsing, Mermaid and validation would all ship as hand-loaded globals with no type checks or lint gate.
- **Vite multi-file build (normal `dist/` with chunks).** Rejected: ES module chunks do not load from `file://` in Chromium, so double-click would break.
- **Host the app (GitHub Pages or similar).** Rejected: out of scope; the tracker is local-only by decision. Superseded by ADR 0002, which hosts the same single-file build on GitHub Pages.

## Consequences

- `web/dist/` is a build output. A fresh clone must run `npm install` and `npm run build` in `web/` before the app opens.
- All code must work from `file://`: hash routing only, no `fetch` of local files, no service worker, fonts bundled instead of loaded from Google Fonts.
- Lessons are compiled into the bundle at build time. Editing a Lesson needs a rebuild.
- Progress lives in `localStorage` for the `file://` page. Moving or renaming `dist/index.html`, or opening it in another browser, can show an empty first-run state, and progress made there diverges from the old copy. Open the app from one fixed path in one browser, and use Export and Import to move progress.
- The hosted site (ADR 0002) builds multi-file instead, with `npm run build:pages` (`vite build --mode pages`, relative asset paths). Link scrapers cap how much of a page they read (LinkedIn stops at 3 MB), and the single-file page is over 4 MB. The local single-file copy is unchanged.
- The toolchain needs Node 22.12.0 or newer (`engines.node` and `web/.nvmrc`). That is the tightest engine among the pinned packages (vitest 5.1.0, mermaid 12.3.0, vite 8.3.7).
