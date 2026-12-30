# The Video plan replaces the Lesson path

System design on Today and the Roadmap is now the Video plan (see `GLOSSARY.md`): 27 Steps built from the free Hello Interview videos, with design-it-yourself days before each mock video. It replaces the 31-Lesson path for everyone, hosted and local, because the Lessons no longer match how the owner studies and a single plan is simpler to teach and test.

Everyone gets the same Steps on their own dates. A learner's Start date is the day they tick their first Step, and they can set it on the Backup screen. (Until #28 it was the first day their browser opened the app, so someone who only looked in was behind before starting.) Study days stay Monday to Saturday. Every Step starts unticked, Today shows the first unticked Step, and Pace compares Steps ticked with Steps due by that learner's dates. No fixed target date is built into the app.

The Lessons stay as optional reading. Each Step links to up to two related Lessons. Lesson pages, Recall checks and the Warm-up work as before.

Design Steps open a built-in Whiteboard. Each Step has its own saved Board, and a Whiteboard tab holds one free Board. Boards are stored as shape data in the browser and travel in Export and Import backups.

## Considered Options

- **Keep the Lessons as the path.** Rejected: the Roadmap, the Lesson quest and Pace would track work the owner no longer does, and there is nowhere to draw a mock design.
- **A Video plan for the owner only.** Rejected: the hosted site would still teach a path nobody follows, and there would be two flows to build and test.
- **Link to Excalidraw or embed it.** Rejected: an embed is a large dependency, a link sends the learner away and leaves the drawing outside the app and its backups. The built-in Whiteboard adds no dependency and keeps the data in the browser.

## Consequences

- Dates are per browser. A second browser or a cleared one starts its own plan, with its own Start date, unless the learner imports a backup.
- The Start date is stored only in the learner's browser and in their exports. No date is kept in the repo.
- Past Steps are ticked by the learner. The app does not infer them.
- Pace shows in every copy, so ADR 0002's hosted-only rule for it is gone.
- The Whiteboard does less than Excalidraw: shapes, lines, text and a pen, with colours, resizing, undo, redo and PNG export.
- Boards are bigger than the old progress data, so exports grow with drawings.
