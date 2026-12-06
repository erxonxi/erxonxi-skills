# Brief for a worker that implements a phase

The worker knows only what the brief says. Write it so it could do the phase without this conversation, and so its report can be checked against it.

```
Goal
  <what the user can do when this phase ends, one sentence>

Contracts (verbatim from the plan, do not change them)
  <use case signatures, events, test suites with their cases, schema, copy>

Files you own
  <paths you may create or edit>. Touch nothing else.
  If you need to touch another file, stop and report why.

Pattern to copy
  <existing file or class to imitate, and what to take from it>

Conventions
  <the docs that apply, by path>. Read only these.

Tasks
  <the phase tasks, in order>

Done when
  <the verification command> is green, and <the phase's observable checks>.

Limits
  - Delivery permissions: <what the project or harness authorizes>. If unspecified, ask before publishing.
  - Do not edit checks, their configuration or their exemption lists.
  - Do not change a contract. If one cannot hold, stop and explain.

Report
  - files changed, one line each
  - the verification command and its real output, trimmed
  - what you could not check, and why
  - anything that contradicts the plan or the docs
```

## Rules

- For parallel phases, identify the disjoint files each phase owns.
- Paste the contracts, do not summarize them: a summary drifts.
- Include the contracts and the pattern to copy. Leave implementation decisions open where the plan does.
- Treat the report as a claim to verify, not as proof. Steps 5 to 7 of the skill check it.
