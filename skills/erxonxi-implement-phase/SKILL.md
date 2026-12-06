---
name: erxonxi-implement-phase
description: "Use when asked to implement, continue or resume a phase of an approved plan. Identify the current phase, keep its contracts, verify its outcome and record the evidence and next step."
---

# Implement a phase

Each phase has its own scope, contracts and completion criteria. A change to an approved contract needs a decision before the affected work proceeds.

## Rule zero

The plan and the project's conventions win over this skill. When the plan says to copy a file, its shape wins over any default from the other skills.

The project or harness decides how work is delegated and delivered. If neither specifies publication permissions, ask before publishing.

## Steps

### 1. Find the phase

- Ask for the plan if the user did not name it. Look in `.agents/plans/` or the tracker the plan uses. If more than one plan matches, pick none: list them with their status and date, leave out `status: done`, and ask.
- The current phase is the first one with an unchecked task. If Next step says otherwise, the checkboxes win: say so and correct Next step. When the plan has no checkboxes (an RFC, a design doc), check each step's "done when" against the code, report what you found and ask where to start; do not add checkboxes to their document. When the plan lives in issues, the rule is in `erxonxi-plan`, file `resources/plan-in-issues.md` of that skill.
- If the current or the named phase is blocked by one that is not done, say which, and offer a phase that is not blocked, or stop.
- If every phase is done, there is nothing left to do: say so and stop.

Done when you can name the phase, its contracts, its tasks and its "done when".

### 2. Load only what the phase needs

Read the phase, the files it says to copy and the convention docs listed in the plan's Context. Nothing else at the start. Check the working tree: if it holds unrelated changes, say so before touching anything.

Run the verification command before changing anything. Record any pre-existing failure. Resolve the baseline separately or obtain a decision to proceed with that failure recorded before starting the phase. Never fix, skip or silence it inside the phase.

### 3. Define the scope of the phase

Keep the approved contracts, affected files and observable checks together. When handing off a phase, `resources/worker-brief.md` lists the information needed to implement and verify it independently. Phases in the same wave have disjoint files and can each be evaluated on their own.

### 4. Implement

- Set the plan's `status` to `in-progress` if it was `approved`.
- Do the tasks in order and check each one in the plan as it is done. Steps 5 to 7 cover verification, evaluation and the plan update.
- Minimal, focused changes. Copy the pattern of the neighboring feature.
- Keep the contracts exactly as approved: names, signatures, event attributes, test case names, copy.
- Keep refactors and behavior changes separately reviewable.
- Update the docs the phase affects (data model, HTTP contract, screens) in the same phase.

**Raise a decision** when:

- a task is unclear,
- a contract cannot hold as written, or the implementation reveals a design problem,
- the work needs something beyond the plan or the spec,
- a check fails and the only way to pass it would be editing the check or its exemption list,
- the phase turns out larger than one review: stop at the first green point that stands alone and propose the split.

If an approved contract cannot hold with the interfaces that exist, leave the affected contract and its producer unchanged. Describe the incompatibility, the viable alternatives and your recommendation. Record the approved decision in the plan before implementing it.

### 5. Verify

Run the project's verification command (types, lint, tests). Fix what fails and run it again. "Done" requires it green, plus the phase's "done when" checks, and, when the phase changes behavior and has an entry point, a check in the running application with the seed data. Without an entry point, say that nothing can be run yet.

### 6. Evaluate

Evaluate the phase against its approved contracts using `erxonxi-evaluate`. A green test run covers verification. Evaluation also covers scope, the required review and evidence. Fix confirmed findings inside the phase and list the rest.

This step is not optional because the phase was small, the tests passed or you already know of a problem. If the skill cannot be loaded, do not improvise the evaluation: say so, leave the evaluation task unchecked and close as "not evaluated".

Leave the evaluation task unchecked while a required review is outstanding.

### 7. Record the outcome and next step

- Report what changed, the verification command and its real result, each approved contract checked against the code, the evaluation, and what you could not check.
- Update the plan: checked tasks, `updated`, `implemented_by` if the project records provenance, **Next step**, and `status: done` after the last phase. The plan ends in one of two states, never in between:
  - **evaluated**: every task of the phase checked, including verify and evaluate; Next step names the following phase, with the open points that do not block in the same line ("Phase 2, after you decide: <points>");
  - **not evaluated**: the evaluate task (and verify, if it is not green) left unchecked; Next step says "Phase N: finish verification/evaluation", so the next run resumes this phase and not the next one.
- Only if the user corrected you during the phase, list each correction as a candidate for `erxonxi-rule`. Otherwise say nothing about rules.

## What is not done

- Expanding the agreed scope or bypassing the project's delivery protections.
- Changing a contract, a test name or the copy silently.
- Editing a check, its configuration or its exemption list so the change passes.
- Reporting a check as passed that was not run.

## Checklist

- [ ] Is this the current phase, and are its dependencies done?
- [ ] Did I load only the phase, its files to copy and its docs?
- [ ] If I delegated, did the brief carry the contracts verbatim and the files owned?
- [ ] Are the contracts exactly as approved?
- [ ] Is the verification command green, and did I check the "done when"?
- [ ] Did I evaluate the phase at the required review level and record the evidence?
- [ ] Does the plan show what is complete and what comes next?
