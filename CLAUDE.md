# interview-quest

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues (public), managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Workflow

- Main session = orchestrator. Never edits main directly.
- Per task: builder subagent (own worktree, feature branch, opens PR) -> reviewer subagent runs `/code-review`, posts ONE GitHub review with inline comments -> fixer subagent fixes, replies in-thread, resolves threads -> orchestrator verifies (diff + tests/browser) -> `gh pr merge --squash`. One squash commit per PR on main.
- Orchestrator picks model + effort per task by size:
  - docs/small: Sonnet, low-medium.
  - large UI/logic: Opus, high.
  - review: Sonnet medium; Opus for big diffs.
- Output style: caveman + ponytail.
- This repo is public and is the only repo: commits and PRs credit Daniel only (noreply author), with no `Co-Authored-By` or "Generated with" lines.
- Decisions locked:
  - Tracker is local-only. v2 opens from `web/dist/index.html` (`cd web && npm run build`; spec `docs/spec-v2.md`).
  - NeetCode sync is manual.
  - No scheduled daily check-in.
