# Plan stored as issues

Use this when the team tracks work in an issue tracker (GitHub, GitLab, Linear, Jira or any other). The tracker is an adapter: the plan keeps the same shape, only its storage changes.

## Shape

- **Parent issue**: the plan. Title: the task. Body: Goal, Context, Decisions, Next step, and a **Phases** checklist with one line per child issue, in order.
- **Child issue per phase**: title `<Phase N>: <what the user can do>`. Body: a reference to the parent, the wave and `Blocked by`, the contracts, the task checklist and the "done when" checks.
- Hard dependencies use the tracker's native "blocked by" relation when it has one, otherwise a `Blocked by:` line.

The current phase is the earliest unfinished child issue in the parent's checklist. Use dependencies and the review state to identify which phases are ready.

## Rules

- Create issues only after the user accepted the plan. Search for duplicates first.
- Use the tracker as the team uses it: its templates, labels and states. Add no field, state or label.
- Resolve the repository or project from the local checkout or the user's words, never from a guess. If the issue the user gave belongs to another repository, stop and say so.
- The project or harness determines delivery and when an issue is closed. If publication permissions are unspecified, ask before publishing.

## Typical commands

Adapt them to the tracker the project uses:

| Action | GitHub (`gh`) | GitLab (`glab`) |
|---|---|---|
| Read an issue | `gh issue view <n>` | `glab issue view <n>` |
| Create an issue | `gh issue create --title … --body-file …` | `glab issue create --title … --description …` |

For trackers with an MCP server or an API instead of a CLI, use the same steps through it.
