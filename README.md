# Baumann — product catalog (preview)

[![CI](https://github.com/EugenMoser/baumann-project/actions/workflows/ci.yml/badge.svg)](https://github.com/EugenMoser/baumann-project/actions/workflows/ci.yml)

> **Client project in development (preview).** This is not the official website
> of Tilo Baumann Spritzgussteile e.K. The preview is not indexed by search engines.

Rebuild of the product catalog of an injection-moulding manufacturer (parts for
the caravan industry, ~126 product groups / ~283 articles) as a dynamic
Next.js + Supabase web app with an admin area and an AI text assistant. It is a
public reference project, built with AI coding agents in a spec-first,
test-first workflow. The code is written by AI coding agents (Claude Code);
the maintainer owns goals, scope, architecture decisions
([ADRs](docs/decisions/)), acceptance and operations.

## Status

All MVP features are built and deployed: the public catalog, content pages
with the privacy policy, inquiry form, admin area and AI text assistant. The
manual click-through of the preview (roadmap feature 7a) is still open.

Preview: [baumann.eugen-moser.com](https://baumann.eugen-moser.com) (real catalog
data, not indexed, inquiries are discarded)

Features, estimates and decisions: [docs/roadmap.md](docs/roadmap.md)

## Features

- Public catalog: category pages, product pages with an image gallery (a
  slider when there are several images) and an article and colour selection
  that shows the resulting order number and passes it to the inquiry form,
  related products, `ProductGroup` JSON-LD, search by name and article number
- Quality page with certificates and a privacy policy page (in German,
  linked from the footer and the inquiry form, its facts pinned by tests);
  inquiry form prefilled with the order number, which validates and then
  discards the request (preview only)
- Admin: e-mail/password login, CRUD for products, articles, categories,
  colours, materials and accessories, image upload with alt text; changes are
  live without a redeploy
- Editor for non-technical users: slugs generated from the product name, SEO
  fields in an optional section with the automatic value as placeholder,
  colour and image order by drag and drop with mouse and touch plus a
  non-drag alternative
- AI text assistant in the product editor: suggests the description, SEO
  title and SEO description from the product data; the editor accepts or
  discards each suggestion, and accepted text stays labelled as AI-generated,
  also on the public product page
- Importer for the legacy catalog with a report of unparsed values, a removal
  script for all customer data, and a handover snapshot of database and
  Storage with a tested restore
- Demo notice on every page; `noindex` via meta tag, `X-Robots-Tag` and
  `robots.txt`

## Stack

- Next.js 16 (App Router), React 19, TypeScript (`strict`), Tailwind CSS 4,
  shadcn/ui, dnd-kit
- Self-hosted Supabase: PostgreSQL, Auth, Storage
- Zod for env, forms, external data and model output
- Vercel AI SDK with OpenRouter (free models), Anthropic SDK (paid fallback)
- Vitest + Testing Library, Playwright + axe, pgTAP
- GitHub Actions, Docker, Coolify on a VPS

## Architecture

- Server Components read through a typed data access layer on supabase-js, no
  ORM. Authorization lives in PostgreSQL: RLS on every table, storage policies
  and admin write policies; writes that span several tables run as SQL
  functions in a single transaction
  ([ADR 0001](docs/decisions/0001-data-access.md)).
- Public pages use ISR; every admin write revalidates them on demand.
  `proxy.ts` answers unknown catalog URLs before ISR writes a cache entry for
  them.
- The admin is protected three times: `proxy.ts`, a server-side role check and
  RLS. Sign-ins are rate-limited per client IP, the app at the reverse proxy.
- The AI assistant runs server-side only. An app-side counter limits requests
  per hour and admin and per month. The model chain tries up to two free
  OpenRouter models for published products, then Claude Haiku through the
  Anthropic SDK; drafts go to Anthropic only. Every output is validated with
  Zod and checked for cut-off text and numbers that are not in the product
  data. Nothing is saved until a human accepts the suggestion and saves
  ([ADR 0004](docs/decisions/0004-ai-provider.md)).
- CI runs lint, typecheck, unit tests, build, pgTAP and E2E on every pull
  request. A push to `main` applies migrations through an SSH tunnel, triggers
  the deploy and runs a smoke check
  ([ADR 0002](docs/decisions/0002-deploy.md),
  [ADR 0005](docs/decisions/0005-production-migrations.md)).

Main path of an admin write: every Server Action goes through `runWrite`, and
each write function decides between a direct write and an SQL function.

```mermaid
flowchart TD
  form["Editor form, Server Action"] --> run["runWrite, adminWrite"]
  run --> check["checkAdmin: app_metadata.role"]
  check --> who{"admin?"}
  who -->|"no"| err["login redirect or error state"]
  who -->|"yes"| multi{"several tables?"}
  multi -->|"no"| rls["supabase-js, RLS decides"]
  multi -->|"yes"| sql["rpc admin_*, one transaction"]
  rls --> okq{"write ok?"}
  sql --> okq
  okq -->|"no"| err
  okq -->|"yes"| reval["revalidatePath, knownSlugs.invalidate"]
  reval --> isr["ISR pages rebuilt on next request"]
```

Main path of the AI text assistant: it only suggests, and the product changes
when a human accepts the suggestion and saves.

```mermaid
flowchart TD
  start["Mit KI vorschlagen: POST route, checks"] --> limit{"reserve_ai_request: within limits?"}
  limit -->|"no"| err["JSON error"]
  limit -->|"yes"| pub{"published?"}
  pub -->|"yes: up to 2 free models, then Haiku"| attempt["runChain: call next model"]
  pub -->|"no: Claude Haiku only"| attempt
  attempt -->|"answer"| check{"checkCopy passed?"}
  attempt -->|"error or timeout"| more{"more models?"}
  check -->|"no"| more
  more -->|"yes"| attempt
  more -->|"no"| err
  check -->|"yes"| rows["ai_generation rows, finishRequest"]
  rows --> accept["KI-Vorschlag: Übernehmen, Speichern"]
  accept --> save["saveProduct: loadAccepted"]
  save --> mark["markAccepted: accepted_at"]
```

All decisions: [docs/decisions/](docs/decisions/)

## How it is built

Every feature runs through the same steps: roadmap → spec with FR/SC IDs →
plan → failing tests first → implementation by agents on a feature branch →
code and security review → pull request, merged by a human. Specs and plans are
public in [docs/specs/](docs/specs/) and [docs/plans/](docs/plans/); roles and
guardrails are described in [docs/ai-workflow.md](docs/ai-workflow.md).

As of 2026-12-08 the test suite has 142 Vitest files (126 unit and component,
16 integration), 18 Playwright specs and 13 pgTAP suites. Pre-commit hooks run
gitleaks, ESLint, Prettier, typecheck and tests.

## Known limitations

- There is no scheduled backup: the handover snapshot of database and Storage
  is taken by hand ([scripts/ops/vps-backup.sh](scripts/ops/vps-backup.sh),
  [docs/deploy.md](docs/deploy.md#10-handover-snapshot-and-restore)).
- The inquiry form validates every request and then discards it; nothing is
  sent or stored ([content and inquiry spec](docs/specs/2026-10-09-content-inquiry-design.md)).
- The manual click-through of the preview is still open
  ([roadmap, feature 7a](docs/roadmap.md)).
- The site is German only; an English translation is a later item
  ([roadmap](docs/roadmap.md#later)).

## Customer data

The repo contains no customer data. The seed is synthetic; the real catalog is
imported into the preview from exports kept outside the repo
([docs/import.md](docs/import.md)) and can be removed with one command
([docs/revocation.md](docs/revocation.md)).

## Local setup

Requires Node 22, pnpm 10 and Docker.

```bash
pnpm install
pnpm db:start && pnpm db:reset   # local Supabase with synthetic seed data
cp .env.example .env.local       # fill in before the next step, see below
pnpm exec next typegen
pnpm dev
```

`.env.local` needs `NEXT_PUBLIC_SITE_URL=http://localhost:3000`, plus
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from
`API_URL` and `ANON_KEY` in `pnpm exec supabase status -o json`. The anon key
is the legacy JWT format that production and CI use; the `sb_publishable_` key
works too but skips the JWT check.

The AI assistant stays off without AI variables; they are listed in
[docs/deploy.md](docs/deploy.md#14-ai-text-assistant) (section 14).

Checks: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm db:test`, `pnpm e2e`.
All commands are listed in [CLAUDE.md](CLAUDE.md).

## License

No license is granted: the code is public as a reference, all rights
reserved. The customer's name, brand and catalog data belong to the customer
and are used with permission.
