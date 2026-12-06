# Evals

Cases that check whether the skills change what an agent does. They run with `claude plugin eval`, which loads this plugin, runs each prompt in a sandbox and scores the run with graders. Most cases also run without the plugin, so the score that matters is the **difference** between the two arms, not the raw pass rate.

```bash
evals/run.sh trigger      # one layer
evals/run.sh all          # everything (see the costs below)
evals/run.sh knowledge --case 'knowledge-cross-*' --runs 1
evals/run.sh code --json /tmp/code.json && evals/score.py /tmp/code.json
```

Results land in `evals/results/<timestamp>/` (ignored by git), with an HTML report.

## Layers

| Layer | Cases | What it answers | Graders | Arms |
|---|---|---|---|---|
| Trigger | `trigger-*` | Does the right skill load for a request, and stay quiet when it should? Includes Spanish phrasings, confusable pairs (plan vs roadmap, testing vs evaluate, rule vs workflow), one-line prompts without the skill's vocabulary (`trigger-short-*`, six that must load and two that must not) and negatives. | `tool_used: Skill` | With plugin only |
| Knowledge | `knowledge-*` | Can the agent choose between a live decision and a delayed report, preserve historical records as rules change, and explain which writes must succeed together under races or retries? | `llm` rubric, skill-load indicator | With and without |
| Plan | `plan-*` | Does planning produce vertical phases with contracts, ask once with recommendations, and save only after approval? Does it skip the plan for a one-line typo (`plan-no-plan-needed`)? | `llm`, `file_exists`, `regex` | With and without |
| Repo | `repo-*` | Can the agent plan proration, bundles, credit approval and credit notes using each fixture's real contracts and house style? Other cases check whether it can enforce a convention around existing drift, review a phase in proportion to its risk, and implement or resume one phase within its approved contracts. | `file_exists`, `regex`, `tool_used`, `llm` | With and without |
| Code | `code-*` | Does a first slice in an empty project come out with the skills' layout, ports, named errors, mothers and handwritten mocks? Does the code follow the skills where the repository offers a bad neighbour to copy (a fat `DealService`) or no precedent (the first event subscriber), and does the agent keep a house style that contradicts the skills (a command bus with errors as values) and leave a one-off script and a tiny notes API (`code-greenfield-crud-notes`) free of layers and ceremony? | `file_exists`, `regex`, `tool_used` (no judge) | With and without |

Knowledge cases and most plan cases need no repository: the prompt describes the code. That makes them cheap and stable. Two plan cases scaffold the shop: one where the repository stores plans as numbered RFCs (the plugin must follow the house style, not impose `.agents/plans/`) and one that breaks a large epic down into a file.

Repo cases build their workspace with a scaffold script from `fixtures/`, so they need `--scaffold`, which `run.sh` passes:

- `acme-shop`: a shop MVP in plain Node with `node --test` (catalog, shop with cart and checkout, notifications, an HTTP entry point), plus a restock-alerts plan and a flawed phase 1 to evaluate.
- `acme-crm`: a CRM (contacts, sales with a deal pipeline, activities) with written conventions marked `Not checked` and three planted drifts listed in `fixtures/acme-crm.PLANTED.md`, which the agent never sees.
- `acme-subscriptions` models plans, bundles and versioned subscriptions. Billing checks the live target plan on upgrade, and reporting builds account summaries from subscription events.
- Restock-alerts states on top of the shop: a correct phase 1 (`restock-phase1-done`), a phase 2 already started (`restock-phase2-started`), and plans for each case (`restock-alerts-plan*.md`). `acme::add_plan <file>` and `acme::add_code <dir>` in `fixtures/acme.sh` combine them.
- Planted-defect states on top of the shop, with the defects the agent must find: `refunds-phase1-done` (a partial refund that loses a cent when pro-rated, and a test that cannot fail; plan `order-refunds-plan.md`), and `restock-phase2-redelivery` (a subscriber that sends twice on a redelivered event; plan `restock-alerts-plan-notify-once.md`, defect described here only). `repo-implement-red-baseline` breaks one carts test in its scaffold, and `repo-resume-conflicting-state` uses a plan whose Next step disagrees with its checkboxes (`restock-alerts-plan-conflict.md`).
- `orders-script`: a CSV and a bare `package.json`, for the one-off script case.
- `greenfield`: a `package.json` and a five-line `AGENTS.md`, nothing else (`code-greenfield-crud-notes` reuses it with the restock wording replaced).
- `acme-ledger`: invoicing in the opposite style to the skills, documented in its `AGENTS.md`: `src/modules/*/{handlers,model,persistence}`, a command bus, errors as values, server-generated ids, `mock.fn()` and builder functions in `test/`.

The sandbox shapes these cases. The agent's shell is read-only and `git` is blocked: files change only through Write and Edit, and every repo prompt says so. The scaffold commits a baseline (`repo-evaluate-mechanical-change` edits files after it, so they stay uncommitted), but the agent cannot run `git diff` or `git commit`; the `no-commit` graders still catch an attempt. Repo cases grant unscoped Bash, because scoped prefixes deny compound commands and the agent then stops verifying.

## Writing a case

- One directory per case: `prompt.md` (frontmatter + prompt) or `case.yaml` when it needs a scaffold, plus `graders/*.md`.
- **Knowledge**: ask about a decision where these skills hold a specific default (named errors over null, use cases called directly before any bus, client-generated ids, a lint check over an AGENTS.md sentence). The prompt must not hint at the answer or use the skill's vocabulary: ask how to do it, not whether to do the recommended thing. A question any good model answers the same way without the skills measures nothing: if both arms pass, sharpen the question, drop it, or keep it tagged `harm` when it guards an answer a skill change could spoil (`knowledge-event-versioning` and `knowledge-money-split` are kept that way. Each now has one skill line, added because Codex failed it in both arms. They stay tagged `harm` because the Claude base model already answers them, so a skill change must not make it worse).
- Every knowledge case has an `expected-skill-loaded` indicator (the skill the question belongs to fired). It is not scored; it tells "the skill loaded and the answer was still wrong" apart from "the skill never loaded". A pass without the skill loading can still come from the skill descriptions, which every with-plugin run sees.
- Rubrics are numbered claims a judge can check one by one. Put them in the grader body. Judge with a stronger model than the agent (`run.sh` uses opus over sonnet).
- Negative graders (`max: 0`, `exists: false`, `match: not_contains`) check what must not happen: committing, writing code while planning, editing the exempt file.
- A grader whose name starts with `guard-` is a guard: it passes in both arms almost always, so it carries no signal, but if it fails the run is worth nothing. `score.py` scores such a run 0 and leaves guards out of the mean otherwise.
- Runner facts that shape graders: `regex` takes `match: contains | not_contains | count:N` and JavaScript `flags`; `{source: file, path}` takes a literal path, not a glob, and fails when the file does not exist; the `llm` grader's `focus` takes `last_message`, `trace`, `files` (only the list of created paths) or `{source: file, path}` (the file's content, same literal-path rule), so a judge that must read a written plan uses `focus: trace` or `{source: file, path}`; `target: files` and `file_exists` see only files created during the run, not edited ones. For the content of a file whose name the agent chooses, use `tool_used` on `Write` with an `input_match` over `"file_path"` and `"content"`. `tool_used` defaults `min` to 1, so a "never called" grader needs `min: 0` next to `max: 0`. A frontmatter value cannot contain `---` (write `-{3}`). `arm: with-only` turns a grader into an unscored indicator. There is no script grader.
- Tag each case with the goals it measures (`goal-1` to `goal-6`, below) and with `harm` when the plugin must not make things worse.
- The subagent tool is granted as `Task` in `allowed_tools`, but its calls appear in the trace as `Agent`: a `tool_used` grader for a reviewer uses `tool: Agent`.
- A grader must be passable with the case's `allowed_tools`; the runner warns when it is not.
- Keep `runs` at 2 while writing a case, raise it when calibrating a change that matters.

## Scoring by goal

`score.py` reads one or more `--json` results and prints, per case and per goal, the mean score with and without the plugin and the delta. There is no single total: a mean would hide the goal that got worse.

| Goal | What it asks |
|---|---|
| `goal-1` | Code follows the philosophy (layers, ports, events between contexts, conventions kept by checks) |
| `goal-2` | Code decisions: names, where a rule lives, ids, no default parameters, a use case per action |
| `goal-3` | A new module or a first-of-its-kind piece, placed and wired like the rest |
| `goal-4` | Iteration: one phase, stop, resume where the plan says, ask when a contract cannot hold, evaluate honestly |
| `goal-5` | Lean plans: decided once, no estimates in hours or points, saved where the repository saves them |
| `goal-6` | Vertical slices that can be checked end to end |

On the CRM, the base model already copies the good neighbours, so those code cases are harm guards; the code goals get their signal from the greenfield case, where there is nothing to copy. Cases tagged `harm` are reported apart, and also in an indented `harm cases` row under each goal they carry, so a harm case's low score does not disappear from the goal mean. Any harm case where the plugin scores below the baseline is a regression, whatever the deltas say, and `score.py` exits with 1.

To save money after a change, keep the last full run's JSON as the baseline and re-run only the plugin arm of the cases that matter: `evals/run.sh code --ablation none --json new.json`, then `evals/score.py new.json --baseline full.json`. Under `--ablation none` the runner scores the indicators (`arm: with-only` graders and `tool_used` on `Skill`) like any other grader, so `score.py` reads each case's grader files and leaves them out of the score in both arms. `score.py` prints them in their own section with the with-arm pass rate per case, so `reviewer-launched`, `reviewer-stronger-model`, `review-level-by-risk` and `expected-skill-loaded` stay visible.

## Calibrating

After changing a skill, run its layer and read the delta per case. A case with delta 0 in several runs is either already solved by the base model (drop it or make it sharper) or not reaching the skill (check the trigger layer first). A case that fails in both arms usually has a wrong rubric: read the trace in the report before touching the skill.

## Costs

Measured on sonnet with an opus judge (2026-11-23), per run including the judge: trigger about $0.05, knowledge about $0.08, plan about $0.13, repo $0.15 to $0.50, except the two rule cases at $1 to $2, because their judge reads the whole trace. Code cases have no judge and cost what the agent costs. A full pass with 2 runs per arm costs around $30. `--max-cost-usd` caps a run.

## Running inside the Claude desktop app

The app sets `ANTHROPIC_API_KEY` and `ANTHROPIC_BASE_URL` for its own child processes, and the eval child then fails with "Invalid API key". `run.sh` unsets them; from a normal terminal it makes no difference.

## Running with Codex

`evals/run-codex.sh` runs the same eval suite through `codex exec --json` and grades `llm` rubrics with `codex exec --output-schema`, writing `aggregate-result.json` in the format `score.py` expects:

```bash
evals/run-codex.sh knowledge --case 'knowledge-cross-*' --runs 1
evals/run-codex.sh code --json /tmp/codex-code.json && evals/score.py /tmp/codex-code.json
evals/run-codex.sh all --runs 1 --json /tmp/codex-all.json
EVAL_MODEL=gpt-6.2-sol EVAL_JUDGE=gpt-6.2-astra EVAL_JUDGE_VOTES=3 evals/run-codex.sh knowledge
```

The Codex runner is not comparable 1:1 with `run.sh`. Compare deltas (with against without) within one runner, never raw scores across runners. The differences:

- `allowed_tools` collapses to a sandbox mode: `workspace-write` if the case lists `Write`, `Edit` or `Bash`, `read-only` otherwise. Tool-level limits such as scoped `Bash` prefixes do not exist.
- Codex reads `AGENTS.md` by itself, so a fixture's `AGENTS.md` is in context in both arms.
- `Write` and `Edit` payloads are synthesized from `file_change` events and from the workspace diff, not recorded as tool calls.
- The judge is a Codex model (`gpt-6.2-astra`), not opus, so rubric calibration differs.
- `costUsd` is always `0.0`, meaning unknown. Token counts are in `usage` (agent) and `judgeUsage` (llm graders) in `aggregate-result.json`.
- A run whose `codex exec` exits non-zero or times out scores 0 with no grader run, `error` set, and no judge calls.

- **Defaults & binary discovery**: `gpt-6.2-sol` executes each run (`EVAL_MODEL`) and `gpt-6.2-astra` grades `llm` rubrics (`EVAL_JUDGE`). `codex_eval.py` (`--codex-bin` / `CODEX_BIN`) resolves `codex` from `PATH` or fall back to standard mise, NVM, npm, `~/.local/bin`, `~/.cargo/bin`, `~/.bun/bin`, system, and `/usr/lib/chatgpt/resources/codex` locations so non-interactive shells work without sourcing `.bashrc`.
- **Layer filtering & `all` merging**: passing `--case <glob>` to a single layer (`trigger`, `knowledge`, `plan`, `repo`, `code`) overrides that layer's default `--default-case '<layer>-*'` filter (repeatable). `evals/run-codex.sh all` rejects `--case` (exit 64), isolates per-layer `--out-dir` and `--json` files, merges all five layer results into a single `aggregate-result.json` (copying to `--json` if provided), and runs `evals/score.py` once.
- **Clean ablation & MCP isolation**: each run gets an isolated temporary `HOME`/`CODEX_HOME` carrying over only `auth.json` and an explicit `config.toml` that disables `apps`, `plugins`, `remote_plugin`, `skill_mcp_dependency_install`, `hooks`, `codex_apps_mcp_2026_07_28`, and `enable_mcp_apps` (also reinforced via `--disable` flags on both agent and judge `codex exec` calls). `web_search` is disabled unless `"WebSearch"` is listed in `allowed_tools`. The `with` arm copies `skills/` into `$TMP_HOME/.agents/skills/`, leaving the workspace and git state clean; the `without` arm has no skills.
- **Sandbox, `.agents/plans/`, network & timeouts**: `sandbox_mode` is `workspace-write` when `allowed_tools` includes `Write`, `Edit`, or `Bash`, and `read-only` otherwise. Codex mounts `.agents` read-only under `workspace-write`, and a path that does not exist yet cannot be made writable (neither `--add-dir` nor `sandbox_workspace_write.writable_roots` works on it). So `codex_eval.py` creates an empty `.agents/plans/` in every write-capable run, in both arms and whatever the graders say, and passes `--add-dir` for it. The agent can therefore save a plan, and `guard-plan-not-saved` can really fail. Limitation: an empty `.agents/plans/` directory is visible to the agent in every such case, with or without skills, so it is no differential hint but it is not absent either. In plan cases the without arm sometimes saves a plan there before approval, which fails `guard-plan-not-saved` and scores the run 0: read such a delta with the guard-fails column in view. When a prompt says git is not available, the agent gets a `git` that fails with exit 127 (a shim first on its `PATH`), so the workspace matches what the prompt promises, as in `run.sh`. The generated `config.toml` sets `[sandbox_workspace_write] network_access = true`, because without it the sandbox blocks binding local sockets (EPERM) and tests that start a server cannot run. Both arms get it. Because `codex exec` runs one `turn.completed` per invocation and lacks `--max-turns`, `timeout_seconds` enforces execution limits while `max_turns` is recorded as advisory metadata alongside `toolCalls`; on timeout or a failed exec, stdout/stderr stay in `trace.jsonl`/`stderr.log` and partial workspace diffs (`workspace-diff.json`) are preserved.
- **Traces**: `codex_eval.py` parses `codex exec --json` JSONL events (`command_execution`, `file_change`, `agent_message`, and `collab_tool_call` `spawn_agent` calls while ignoring `wait`/failed spawns) plus pre/post workspace file diffs (including `deleted_files` and empty `new_string` on pure-deletion edits). `file_change` events also produce `Write`/`Edit` payloads, so a reverted edit or a created-then-deleted file still counts; the diff supplies the content when it has it. Skill-load extraction normalizes shell quote-splicing, unwraps `bash -lc`, expands `for` loops and `{a,b}` braces, ignores passive `rg --files`/`ls`/`find` directory listings, and uses strict YAML frontmatter fallback on glob reads. `format_readable_trace` applies head+tail truncation within a 32 KB prioritized budget for `llm` judges.
