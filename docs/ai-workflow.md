# AI-assisted workflow

How this project is planned, built and reviewed with AI agents, and what stays
a human decision.

## Overview

The project is built with Claude Code. Process skills from the superpowers plugin
(brainstorming, writing plans, subagent-driven development) structure each feature;
a wrap-up skill runs the final check. Three custom agents do focused work:
`test-writer`, `code-reviewer` and `ui-checker`. Their definitions live in the
developer's global Claude Code configuration, not in this repo. The project-level
rules the agents follow are in [`CLAUDE.md`](../CLAUDE.md).

The developer decides at three gates. Between the gates the agents work without
further approvals.

## Roles

| Step           | Human                                            | AI                                                                                             |
| -------------- | ------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Roadmap        | Sets goals, scope, priorities; approves (Gate 0) | Decomposes, estimates, lists risks                                                             |
| Spec           | Answers questions, approves (Gate 1)             | Asks bundled questions, proposes approaches, writes the spec with FR/SC IDs                    |
| Plan           | Approves (feature 1 only)                        | Writes a task-by-task plan with model and effort per task                                      |
| Implementation | —                                                | Test-writer writes failing tests; implementer makes them pass; WIP commits on a feature branch |
| Review         | Final review, merge decision (Gate 2)            | Code-reviewer, security review and UI check as needed                                          |

## Gates

- **Gate 0:** the developer approves the roadmap.
- **Gate 1:** the developer receives the spec and a proposed `/goal` condition.
  Starting `/goal` approves the spec, its dependencies and the plan that follows.
  Feature 1 alone needed an explicit plan approval.
- **Gate 2:** the agents deliver a report with the verification commands and their
  exit codes, the review results and a merge proposal. Merge, push and docs happen
  only after approval. The developer merges the pull request.

## One feature, step by step

1. **Spec.** Questions are bundled into one round; nothing is asked that code or
   files answer. The spec has FR/SC IDs and goes to `docs/specs/`.
2. **Plan.** The plan goes to `docs/plans/` with model and effort per task.
3. **Worktree.** Work happens in a git worktree on a feature branch.
4. **Implementation.** One fresh subagent per task. The `test-writer` agent writes
   failing tests first. Each task gets its own review, and WIP commits are made on
   the feature branch.
5. **Final check.** Typecheck, lint, tests, build and E2E run. Then `code-reviewer`
   reviews the diff, a security review runs when the diff needs it, and
   `ui-checker` takes screenshots at desktop and mobile widths when the diff
   touches UI.
6. **Gate 2.** The report goes to the developer (see Gates).

## Models and effort

| Role                                                          | Model  | Effort |
| ------------------------------------------------------------- | ------ | ------ |
| Main session (spec, plan, steering the run)                   | Opus   | high   |
| Delicate logic (security, access, date and money calculation) | Opus   | high   |
| Normal implementation                                         | Sonnet | medium |
| Tooling, build, E2E, integration                              | Sonnet | high   |
| Per-task review                                               | Sonnet | high   |
| Final code review                                             | Opus   | high   |
| Mechanical work (texts, configuration)                        | Haiku  | low    |

## Agents and tools

| Name               | Purpose                                                          |
| ------------------ | ---------------------------------------------------------------- |
| Claude Code        | Main tool for all sessions                                       |
| superpowers skills | Brainstorming, writing plans, subagent-driven development        |
| Wrap-up skill      | Final check: verification, review, commit proposal               |
| `test-writer`      | Writes failing tests before the implementation                   |
| `code-reviewer`    | Reviews the diff for correctness, type safety and security       |
| `ui-checker`       | Checks changed UI in the browser against the acceptance criteria |

## State between sessions

Each feature gets a fresh session. The state lives in files, not in the chat: the
roadmap, the spec, the plan and the status line in `CLAUDE.md`. Review follow-ups
are collected outside the repo and pulled into a feature on request.

## Guardrails

- Pre-commit: gitleaks, lint-staged, typecheck, tests.
- CI on every PR and on pushes to `main`.
- A hook asks before commits to `main` and blocks force pushes, hard resets and
  deletions outside throwaway paths.
- Tests run on the local seed only, never against the preview database.
- Agents never read secret files.
- AI calls are server-side only, with a rate limit and a monthly cap.
- Agents make WIP commits on feature branches; push, merge and commits to `main`
  require human approval.

## Example: feature 7

Feature 7 is the AI text assistant for product copy.

- Spec: [`specs/2026-11-01-ai-text-assistant-design.md`](specs/2026-11-01-ai-text-assistant-design.md)
- Plan: [`plans/2026-11-03-ai-text-assistant.md`](plans/2026-11-03-ai-text-assistant.md)
- Pull request: [#17](https://github.com/EugenMoser/baumann-project/pull/17)

## Artifacts

| Artifact            | Location                               |
| ------------------- | -------------------------------------- |
| Roadmap             | `docs/roadmap.md`                      |
| Data model          | `docs/data-model.md`                   |
| Specs               | `docs/specs/`                          |
| Plans               | `docs/plans/`                          |
| Decisions           | `docs/decisions/`                      |
| README screenshots  | `docs/screenshots/`                    |
| Agent configuration | `CLAUDE.md`, `.claude/`                |
| Review results      | Pull request descriptions and comments |
