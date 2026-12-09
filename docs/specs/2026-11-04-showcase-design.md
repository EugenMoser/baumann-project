# Feature 8 — Showcase

- **Status:** approved (2026-11-05); addendum of 2026-12-08 at the end
  (A1–A10), approved with the `/goal` of that run
- **Roadmap:** feature 8 ([roadmap](../roadmap.md))
- **Estimate:** 7 h (roadmap 4 h, plus the capture script in D5, the GIF in
  D4 and the docs test in FR-1)
- **Builds on:** all MVP features; the AI assistant of feature 7 must be
  configured on the preview (D9)

## Goal

The repository is the project's public face for prospective clients and
employers. Today the README still says "6 of 8 features done", lists neither
the product page selection (4b), the editor usability work (6c) nor the AI
assistant (7), and shows no picture of the app. The preview sits behind basic
auth, so a visitor can see neither the public catalog nor the admin.
`docs/ai-workflow.md` is a 36-line skeleton that does not say how the
project was actually built.

After this feature a visitor understands from the README alone what the app
does and how it looks: screenshots of the public catalog and the admin, and a
short animation of the AI assistant. `docs/ai-workflow.md` describes the
workflow as it really ran, from roadmap to merged pull request. The
screenshots come from a committed script, so they can be taken again.

## Background: what exists today

| Place                 | Today                                                                                                               |
| --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `README.md`           | Status "6 of 8", features up to 6b, test counts from 2026-10-19, "Vercel AI SDK + OpenRouter (feature 7)", no image |
| `docs/ai-workflow.md` | Roles table, one-line flow, artifacts table, three guardrails                                                       |
| Preview               | Real catalog (import of 2026-10-19), basic auth on, AI variables not yet set (feature 7 follow-up)                  |
| Screenshots           | None in the repo; the project rule forbids committing images                                                        |
| Repo page on GitHub   | No description, no topics, no website                                                                               |

## Scope

In scope:

- README rewrite (D1, D2)
- Screenshots of public pages and the admin, and a GIF of the AI assistant,
  taken from the preview with real data and committed (D3, D4)
- Capture script `pnpm showcase:capture` with guards (D5)
- Exceptions in two project rules, revocation runbook and a deploy runbook
  section for the capture (D6)
- `docs/ai-workflow.md` complete (D7)
- A ready `gh repo edit` command in the Gate 2 report (D8)

Out of scope:

- A public demo link and switching basic auth off (D2)
- Metrics, lessons learned or copies of the agent definitions in the repo
  (decided against by the developer)
- Changes to app code or UI
- A video with sound or narration
- The open review follow-ups of earlier features

## Decisions

### D1 — README structure

Sections in this order, all in English:

1. Title, CI badge and the existing preview notice (blockquote, unchanged
   wording)
2. Intro paragraph (what it is, for whom, how it is built)
3. **Status**: MVP complete, all roadmap features done; the preview is not
   public yet and the link follows (D2); link to the roadmap
4. **Screenshots**: the images and the GIF from D3 and D4 with one-line
   captions; the caption of the GIF says that the waiting time for the model
   is shortened and that the text is AI-generated
5. **Features**: the current list, extended by the product page gallery and
   article/colour selection (4b), the editor usability work (6c), the AI text
   assistant (7) and the handover snapshot (3a)
6. **Stack**: as today, without "(feature 7)"
7. **Architecture**: as today, plus one bullet on the AI assistant
   (server-side only, rate limit and monthly cap, model chain, human accepts
   every suggestion, AI origin stays labelled; link to ADR 0004)
8. **How it is built**: short summary and link to `docs/ai-workflow.md`;
   test counts recounted and dated ("As of 2026-11-…"): Vitest files, Playwright
   specs, pgTAP suites
9. **Customer data**: as today, plus one sentence that the screenshots show
   real catalog data with the customer's consent (D6)
10. **Local setup**: as today, plus one sentence that the AI assistant is off
    without AI variables and pointing to `docs/deploy.md` section 14
11. **License**: unchanged

No demo URL appears in the README.

### D2 — No demo link yet

The preview stays behind basic auth until the developer's privacy policy is
done. The Status section says the link follows. Adding it later is a small
task outside this feature.

### D3 — Screenshots

Decided by the developer: real data from the preview, committed to the repo.

| File                                  | Page                                                                             | Viewport   |
| ------------------------------------- | -------------------------------------------------------------------------------- | ---------- |
| `docs/screenshots/home.png`           | Home                                                                             | 1440 × 900 |
| `docs/screenshots/category.png`       | Category page of the showcase product                                            | 1440 × 900 |
| `docs/screenshots/product.png`        | Showcase product: gallery and selection block                                    | 1440 × 900 |
| `docs/screenshots/product-mobile.png` | Same product                                                                     | 390 × 844  |
| `docs/screenshots/admin-products.png` | Admin product list                                                               | 1440 × 900 |
| `docs/screenshots/admin-editor.png`   | Product editor of the showcase product: name, address line, "Mit KI vorschlagen" | 1440 × 900 |
| `docs/screenshots/admin-sorting.png`  | Same editor, colour and image lists with positions and handles                   | 1440 × 900 |

- **Showcase product:** one published product with at least two large
  images (slider), at least two articles and at least two colours, preferably
  with a real description. The plan starts with an exploration step that
  reads the preview with the same env file (`GET` only, no AI request) and
  picks the product; its category slug, product slug and admin id are
  constants in the capture script. The capture never picks a product at run
  time. The developer may name a different product at Gate 1 or Gate 2; a
  recapture then costs one more AI request.
- Viewport screenshots, not full pages; the script may scroll to a section
  first. Device scale factor 1, PNG.
- Size: each PNG at most 600 KB, `docs/screenshots/` at most 8 MB in total.
- The demo notice stays visible; nothing on the page is hidden or edited for
  the picture.
- The admin header shows the address of the showcase admin account (D9), not
  a personal address.
- If the preview shows leftover test records (products or colours named
  "Test…") in a screenshot, the capture is not committed; the Gate 2 report
  names them, and the developer removes them and runs the capture again.

### D4 — GIF of the AI assistant

`docs/screenshots/ai-assistant.gif`, recorded by the capture script on the
preview with the real model chain:

1. Product editor of the showcase product, scrolled to the AI button
2. Click "Mit KI vorschlagen"; the pending state is visible
3. The three suggestion boxes ("KI-Vorschlag: …") appear
4. Click "Übernehmen" on the description; the field shows the text, the SEO
   boxes labelled "KI-Vorschlag" stay visible
5. End. "Speichern" is never clicked.

The AI labelling the GIF shows is the "KI-Vorschlag" heading of the boxes.
The badge with the saved origin appears only after saving, which the
capture never does; no app code changes for the GIF.

- Recorded as Playwright video at 1280 × 800, converted with `ffmpeg`
  (palette pass), about 10 fps, width 960 px, at most 25 s and 5 MB.
- The wait for the model is cut down to about one second of the pending
  state; the README caption says so (D1).
- Exactly one AI request per run. If the suggestion fails, the run fails and
  writes no GIF.

### D5 — Capture script

`pnpm showcase:capture` runs Playwright with its own config
(`playwright.showcase.config.ts`, test files under `scripts/showcase/`), so
`pnpm e2e` and CI never run it. It writes the D3 files and the D4 GIF and
overwrites earlier ones.

- **Environment** from `.env.showcase` in the repository root, or from the
  file named by `SHOWCASE_ENV_FILE` (needed in a worktree). The file is
  covered by the existing `.env*` ignore rule. Variables:
  - `SHOWCASE_BASE_URL` (required, `https://` only)
  - `PREVIEW_BASIC_AUTH` (`user:password`, optional; same format as the
    smoke check)
  - `SHOWCASE_ADMIN_EMAIL`, `SHOWCASE_ADMIN_PASSWORD` (required)
- **Validation** before the browser starts: a missing variable, a
  non-`https` base URL or a malformed `PREVIEW_BASIC_AUTH` ends the run with
  exit code 2 and a message that names the variable but never prints a value.
- **Basic auth** is bound to the origin of `SHOWCASE_BASE_URL`; it is never
  sent to another host.
- **Write guard:** every request that is not `GET` or `HEAD` is aborted and
  fails the run, except the login server action on `/admin/login` and one
  `POST /admin/produkte/<id>/ki-vorschlag`. So nothing in the catalog can be
  saved, even by a wrong click. The decision is a pure function with unit
  tests.
- **Output** is written only after the whole run succeeded (temporary
  directory, then move), so a failed run leaves the committed files as they
  were.
- Nothing the script prints contains credentials, cookies or full request
  headers.
- `ffmpeg` must be on the `PATH`; without it the run fails with a clear
  message before the browser starts.
- **Order and commit:** the capture runs late in the plan, in the feature
  worktree. The agent checks the output against D3 and D4 (it views every
  image), then commits the media and the README section "Screenshots"
  together in one commit on the feature branch. The developer sees them in
  the Gate 2 report and the pull request before anything is merged. Until
  that commit the README has no "Screenshots" section and
  `docs/screenshots/` does not exist, so the docs test stays green at every
  commit. If the capture is blocked (D9) or rejected (D3), the branch stays
  in that state and the Gate 2 report lists the capture as open.

### D6 — Rule exceptions and revocation

Two project rules in `CLAUDE.md` get an explicit exception:

- Images: "Never commit source exports, DB dumps or catalog images … The only
  exception are the README screenshots in `docs/screenshots/` (feature 8),
  which show real catalog data with the customer's consent."
- Preview database: agents never submit admin forms against it, "except
  `pnpm showcase:capture`, which logs in and requests one AI suggestion; its
  write guard blocks everything else."

`CLAUDE.md` also lists the new command.

`docs/revocation.md`:

- Step 4 (branding, by day 3) also deletes `docs/screenshots/` and the
  README section "Screenshots" in the same PR.
- "What is not affected" says that older commits keep the screenshots, as
  they keep the branding texts.

`docs/deploy.md` gets section 15 "Showcase capture": prerequisites (D9), the
env file, the command, what the run writes on the preview (one `ai_request`
row and the suggestion log, counted against the monthly cap; no catalog
change) and how to check the output before committing it.

### D7 — `docs/ai-workflow.md`

Describes the workflow as it ran in this project. No metrics, no lessons
learned. Sections:

1. **Overview**: built with Claude Code; the human decides scope, approves
   and merges, agents plan, build and review; state lives in files, not in a
   chat
2. **Roles**: the existing table, corrected (questions are bundled, not one
   at a time; the plan needs no approval after feature 1; the reviews named
   in step 4)
3. **Gates**: Gate 0 (roadmap), Gate 1 (spec plus a `/goal` condition that
   becomes the contract for the autonomous run), Gate 2 (report with
   commands and exit codes, merge and push only by the human)
4. **One feature, step by step**: questions and spec with FR/SC IDs → plan
   with model and effort per task → worktree and feature branch → one
   subagent per task (test-writer first, then the implementer, then a
   review per task) with WIP commits → final check: verification commands,
   code-reviewer, security review when the diff needs it, UI check with
   screenshots when the diff touches UI → Gate 2 report → pull request,
   merged by the human
5. **Models and effort per role**: the table of roles (main session, delicate
   logic, normal implementation, tooling and E2E, per-task review, final
   review, mechanical work) with model and effort
6. **Agents and tools**: the custom agents (test-writer, code-reviewer,
   ui-checker) and the skills used (brainstorming, writing plans,
   subagent-driven development, final check); their definitions live in the
   developer's global Claude Code configuration, not in this repo; the
   project-level parts are `CLAUDE.md` and `.claude/settings.json`
7. **State between sessions**: one fresh session per feature; roadmap, spec,
   plan and the status line in `CLAUDE.md` carry the state; review
   follow-ups are collected outside the repo and pulled into features on
   request
8. **Guardrails**: pre-commit hooks, CI on every PR, hooks that stop commits
   to `main`, force pushes and destructive commands without approval; tests
   run on the local seed only; agents never read secret files; AI calls
   server-side only
9. **Example**: feature 7 with links to its spec, its plan and PR #17
10. **Artifacts**: the existing table, plus `docs/screenshots/`

No internals: no host names other than the public preview domain, no IP
addresses, no secrets, no private paths.

### D8 — Repo page

The Gate 2 report contains one ready `gh repo edit` command for
`EugenMoser/baumann-project` with a description (one sentence, English) and
topics (e.g. `nextjs`, `supabase`, `typescript`, `tailwindcss`, `playwright`,
`ai-assisted-development`). No website link (D2). The developer runs it
after the merge.

### D9 — Prerequisites by the developer

Before the capture runs (the plan puts it late, so the other tasks can run
first):

1. **AI on the preview:** the variables of `docs/deploy.md` section 14 set in
   Coolify, redeploy, provider limits and the 90 s proxy timeout checked.
   Recommended after the 2026-11-03 trial: `AI_FREE_MODELS` empty, so the
   suggestion comes from the paid fallback model at once.
2. **Showcase admin account** on the preview with a neutral address, created
   with `pnpm admin:create` (`docs/deploy.md`).
3. **`.env.showcase`** in the main checkout with the D5 variables.

If one is missing when the capture task starts, the autonomous run finishes
all other tasks and lists the capture as an open blocker in the Gate 2
report.

## Requirements and success criteria

| ID   | Requirement                           | Success criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-1 | README per D1 and D2.                 | **SC-1** (unit, docs test): the README has the D1 headings in order ("Screenshots" may be missing only while `docs/screenshots/` does not exist), the unchanged preview notice, no URL of the preview host, and every image has alt text; every relative link and image in `README.md` and `docs/ai-workflow.md` resolves to an existing file; (review): the content matches the code base (features of 4b, 6c, 7 and 3a listed, AI bullet in Architecture, test counts recounted on the date given). |
| FR-2 | Screenshots and GIF per D3 and D4.    | **SC-2** (run): `pnpm showcase:capture` against the preview exits 0 and writes the seven PNGs and the GIF; (unit, docs test): every file in `docs/screenshots/` is referenced in the README and every image the README references there exists; each PNG is at most 600 KB, the GIF at most 5 MB, the folder at most 8 MB; (review): demo notice visible, no personal address, no leftover test records, the GIF shows the steps of D4 and the "KI-Vorschlag" labels, no "Speichern".                 |
| FR-3 | Capture script guards per D5.         | **SC-3** (unit): env validation returns exit code 2 for each missing variable, a non-`https` URL and a malformed `PREVIEW_BASIC_AUTH`, and the message contains no value; the write guard allows `GET`/`HEAD`, the login action and the first AI route call, and rejects a second AI call, a server action on an editor page and a `POST` to the Supabase host; basic auth is configured with the preview origin; (review): no credential is printed or written.                                      |
| FR-4 | `docs/ai-workflow.md` per D7.         | **SC-4** (unit, docs test): links resolve (SC-1); (review): the ten D7 sections exist, the feature 7 example links to its spec, plan and PR #17, no internals.                                                                                                                                                                                                                                                                                                                                        |
| FR-5 | Rules, revocation and runbook per D6. | **SC-5** (review): both `CLAUDE.md` rules carry the D6 exceptions and the command is listed; `docs/revocation.md` step 4 and "What is not affected" are updated; `docs/deploy.md` section 15 exists.                                                                                                                                                                                                                                                                                                  |
| FR-6 | Docs and handover per D8.             | **SC-6** (review): the roadmap shows feature 8 done with a link to this spec; the `CLAUDE.md` status says the MVP is complete; the Gate 2 report contains the D8 command.                                                                                                                                                                                                                                                                                                                             |

## Structure

```
README.md                          rewritten (D1)
docs/ai-workflow.md                rewritten (D7)
docs/screenshots/                  7 PNG + 1 GIF (D3, D4)
docs/deploy.md                     section 15 (D6)
docs/revocation.md                 step 4, "What is not affected" (D6)
CLAUDE.md                          two rule exceptions, command (D6)
docs/roadmap.md                    row 8
playwright.showcase.config.ts      own config, testDir scripts/showcase
scripts/showcase/                  capture spec, env validation, write guard, GIF conversion
tests/docs/                        docs test (SC-1, SC-2, SC-4)
package.json                       "showcase:capture"
```

## Data flow

The capture reads public pages and the admin of the preview with the browser.
Its only writes on the preview are the login session and one AI request
(`ai_request` row, suggestion log). The images and the GIF go into the
working tree; the agent commits them on the feature branch after its check
(D5), and nothing reaches `main` before the developer's merge. No new tables,
columns or migrations.

## New dependencies

None. `@playwright/test` is installed; `ffmpeg` is a system tool on the
developer machine and is not added to the project.

## Error handling

| Case                                    | Behaviour                                                      |
| --------------------------------------- | -------------------------------------------------------------- |
| Variable missing or malformed           | Exit 2, message names the variable, no value printed           |
| `ffmpeg` not found                      | Exit 2 before the browser starts                               |
| Preview unreachable or 401 after login  | Run fails, committed files unchanged                           |
| Login fails                             | Run fails with "login failed", no screenshot of the error page |
| AI suggestion fails or exceeds 90 s     | Run fails, no GIF, no further AI request                       |
| Blocked write (guard)                   | Run fails and names method and path (no body, no headers)      |
| Showcase product missing or unpublished | Run fails and names the slug constant                          |

## Risks

- **Preview down:** the preview database answered 503 on 2026-11-03. The
  capture then fails; run it again later.
- **Data changes:** the preview database may change freely; the screenshots
  are a snapshot of the capture date and are not kept in sync.
- **History keeps customer data:** decided by the developer; covered in the
  revocation runbook (D6).
- **Repository size:** about 8 MB of binaries; each new capture adds a new
  version to the history. Recapture only when the UI changes.
- **Model output:** the GIF shows whatever the model writes on that run;
  the agent checks it before the commit, the developer before the merge.
- **Next.js 16 conventions:** the capture only drives the browser; no app code
  changes.

## Deviations

- D5 says `https://` only. The plan also accepts `http://` for the loopback
  hosts `127.0.0.1` and `localhost`, plus two overrides for trial runs:
  `SHOWCASE_PRODUCT` (`<category>/<slug>/<admin id>`) and `SHOWCASE_OUT_DIR`.
  This lets the capture be tried against the local production build with the
  fake model before it spends an AI request on the preview; credentials for
  a loopback host never leave the machine.
- D2 and D8 (decided by the developer on 2026-11-10, after the privacy policy
  page of feature 5b was merged): the demo link still does not go into the
  README. It goes into the website field of the repository's About section,
  set by the developer with the D8 command once basic auth is off. The README
  status points there.
- The roadmap row says "screenshots/video of the admin". This spec also
  captures public pages, because without a demo link the README is the only
  place a visitor sees them, and uses a GIF instead of a video, because
  GitHub shows a GIF inline from the repository.

## Addendum (2026-12-08)

Plan tasks 1–4 were done on `feat/showcase` between 2026-11-05 and
2026-11-10; task 5 (capture on the preview) is open. Since then `main` has
moved on by 14 commits: the privacy policy (5b), security fixes, rate limits
for sign-in and the app, a README update for features 3a to 7 (2026-11-24),
admin UI tweaks and roadmap row 7a. The addendum brings the spec to that
state and adds what a reader of the README needs to know. Where it differs,
it overrides D1, D2, D9, FR-1 and the 2026-11-10 deviation.

A reader of the README has three questions: what was built and why, how data
moves through the system, and what does not work yet. The README answers all
three without a click into another file.

### A1 — Merge `main` first

The branch merges `main` before any other change. `README.md` and
`docs/roadmap.md` conflict; the resolution keeps the newer facts from `main`
(features 3a to 7, 5b, rate limits, row 7a) inside the D1 structure.

### A2 — Demo link in the README (replaces D2 and the 2026-11-10 deviation)

Basic auth on the preview has been off since 2026-11-11; the preview answers
without credentials. Decided by the developer on 2026-12-08:

- The Status section links the preview once:
  `https://baumann.eugen-moser.com`. No other place in the README names the
  preview host.
- The D8 command also sets that address as the repository's website.
- The Status section says that all MVP features are built and deployed and
  that the manual click-through (roadmap 7a) is still open. Once 7a is done,
  updating that sentence is a small task outside this feature.
- `PREVIEW_BASIC_AUTH` stays optional in the capture (D5); without basic auth
  the variable is left out.

### A3 — Who does what

One sentence in the intro paragraph: the code is written by AI coding agents
(Claude Code); the maintainer owns goals, scope, architecture decisions
(ADRs), acceptance and operations. The roles in `docs/ai-workflow.md` (D7)
say the same; if they differ, both files are brought in line.

### A4 — Two data flow diagrams in "Architecture"

Two Mermaid flowcharts after the Architecture bullets, each with a one-line
lead-in. They show only what the code does; node labels use the names from
the code. The builder checks every node against the code before the commit.
State of the code on 2026-12-08:

**(a) Admin write path.** Editor form → Server Action
(`app/admin/(protected)/…/actions.ts`) → `runWrite` → `adminWrite` with
`checkAdmin` → either supabase-js on the signed-in session (RLS and admin
write policies decide) or, for writes that span several tables, a SQL
function in one transaction (`admin_save_article`,
`admin_set_product_colors`, `admin_set_product_media`, … via `rpc`) →
`revalidatePath("/", "layout")` and `knownSlugs.invalidate()` → public ISR
pages are rebuilt on the next request.

**(b) AI text assistant.** "Mit KI vorschlagen" →
`POST /admin/produkte/[id]/ki-vorschlag` → `generateCopy` →
`reserveRequest` (`reserve_ai_request`: hourly and monthly limits, one
`ai_request` row) → `runChain`: for a published product up to two free
OpenRouter models first, then Claude Haiku through the Anthropic SDK; for a
draft Anthropic only → each answer goes through `checkCopy` (Zod schema,
cut-off text, numbers that are not in the product data); a failed answer
moves on to the next model → one `ai_generation` row per field (the
suggestion) and `finishRequest` closes the `ai_request` row → the editor
shows the "KI-Vorschlag" boxes → the human clicks "Übernehmen" and then
"Speichern" → `saveProduct` checks the suggestion with `loadAccepted` (same
product and field, not expired, not accepted before), saves the text with
AI origin and `markAccepted` sets `ai_generation.accepted_at`.

Unlike the first sketch, `ai_generation` is written when the suggestion is
made, not on save; saving marks it accepted.

### A5 — "Known limitations"

A new section between "How it is built" and "Customer data". Short and
plain, at most six bullets, each with at least one relative link to a public
file in the repository (never to `.claude/`). At least:

- No scheduled backup: the handover snapshot of database and Storage runs by
  hand (`scripts/ops/vps-backup.sh`, `docs/deploy.md` section 10).
- The inquiry form validates and then discards every request in the preview
  (`NoopInquirySender`, spec of feature 5).
- The manual click-through of the preview (roadmap 7a) is still open.

The builder may add items a visitor of the preview would notice (e.g.
German only), taken from the roadmap ("Out of scope", "Later"). There is no
item on restricted preview access (A2).

### A6 — Test counts

Recounted after the merge of `main` and dated with the day of the count:
Vitest files, Playwright specs, pgTAP suites.

### A7 — Capture stays repeatable

The capture script (D5) is required, not optional: the developer may take
the pictures again after the click-through (7a). `docs/deploy.md`
section 15 describes a recapture, including how to keep the showcase
product or pick another one. A recapture after this feature is a small task
with one commit of the media.

### A8 — Mermaid check on GitHub

GitHub renders Mermaid only in its own viewer, so the diagrams are checked on
GitHub: the builder pushes `feat/showcase` (the branch only; no pull request,
no merge) and opens the README of the branch on GitHub in a browser. Both
diagrams must render without a syntax error. The push is approved with the
`/goal` of this run.

### A9 — Out of scope (in addition)

- Changes to app code or UI. The admin alignment work of 2026-11-19 lives on
  its own branch and is not part of this feature; the screenshots show the
  admin as deployed on the day of the capture.
- A scheduled backup (a small item of its own, if time allows).
- The open review follow-ups of earlier features.
- The click-through 7a itself (done by the developer).

### A10 — Requirements and success criteria (changes)

| ID   | Change                                                                                                                                                                                                                                                                                                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-1 | **SC-1** (unit, docs test) now expects the headings Status, Screenshots, Features, Stack, Architecture, How it is built, Known limitations, Customer data, Local setup, License; exactly one URL of the preview host, inside "Status"; two ` ```mermaid ` blocks inside "Architecture"; every bullet of "Known limitations" with at least one relative link that resolves. |
| FR-1 | **SC-1** (review) also: the intro has the A3 sentence; the diagrams match the code (A4); the test counts are recounted (A6).                                                                                                                                                                                                                                               |
| FR-7 | Diagrams render on GitHub. **SC-7** (run): both Mermaid diagrams render on the README of the pushed branch `feat/showcase`, checked in a browser with a screenshot in the Gate 2 report.                                                                                                                                                                                   |
| FR-6 | **SC-6**: the roadmap shows feature 8 done; the `CLAUDE.md` status says all MVP features are done except the click-through 7a.                                                                                                                                                                                                                                             |
