# Host on GitHub Pages with anonymous counts

Interview Quest is published as a public website on GitHub Pages, built from the public mirror repo by a workflow that runs only there. The hosted copy sends anonymous counts to GoatCounter so the owner can report measured numbers (Weekly users and Returning users, see `GLOSSARY.md`) instead of estimates. The app calls GoatCounter's count endpoint itself with only a count name (`new`, `week-YYYY-Www`, `return-7d`), each at most once per browser per period. No GoatCounter script, cookie, page path or referrer is involved, and progress never leaves the browser. The local copy opened from disk or the dev server sends nothing and still works offline. This supersedes the "Host the app" rejection in ADR 0001. The same app code runs hosted and from disk; the hosted site is a multi-file build (see ADR 0001).

## Considered Options

- **GoatCounter's own script.** Rejected: loads third-party code into the page and sends path, referrer and screen size, which is more than the numbers need.
- **GoatCounter's built-in visitor numbers.** Rejected: they count page loads and sessions, not "first open in a week" or "back after 7 days".
- **Auto-deploy from the dev repo with a token.** Rejected: needs a stored secret, and the public mirror is re-published by hand with a history clean-up.
- **Do not host.** Rejected: nobody else can use the app, and the project has no measured users.

## Consequences

- ADR 0004 adds opt-in sign-in, so "no personal data" now holds only for signed-out users.
- Counts are per browser, not per person. One student on two devices counts twice, and clearing site data counts as new.
- Counts are off until the GoatCounter site code in `web/src/logic/counter.ts` is set, so any numbers before then are incomplete.
- GoatCounter treats the same IP and user agent within 8 hours as one visit, so reloads and tabs in that window are not counted twice on its side either. Neither is stored.
- The hosted and local copies keep separate progress, moved with Export and Import.
- The site updates only when the dev repo is re-published to the public mirror.
- Every project site under the account shares the `github.io` origin, and its `localStorage` with it. Interview Quest's keys are prefixed `interview-quest-v2*` so they do not collide.
- GitHub Pages cannot send CSP or frame headers, and a meta CSP is not added for now.
- ADR 0003 shows Pace in every copy, so it is no longer hosted-only or local-only.
