# Deploy runbook

Operational guide for the preview at `https://baumann.eugen-moser.com`
(non-indexed demo). Decisions: ADR 0002 (deploy) and ADR 0005 (production
migrations). Placeholders in angle brackets (`<vps-host>`) are never committed
with real values.

## 1. Overview

```
push to main
  -> GitHub Actions
       app (lint, typecheck, test, build, e2e) ─┐
       db  (pgTAP, integration, types check)   ─┴─> deploy
                                                      1. SSH tunnel (local port 54329) -> Postgres on the VPS
                                                      2. supabase db push (migrations)
                                                      3. head guard: skip 4 and 5 if main moved on
                                                      4. Coolify deploy webhook -> build on VPS -> container
                                                      5. smoke check: scripts/smoke-check.mts <preview-url> <sha>
```

- The `deploy` job only runs on pushes to `main` and only after `app` and `db`
  are green. Deploys are serialized (`concurrency: deploy-preview`,
  `cancel-in-progress: false`), so a later push never kills a running deploy.
- The Coolify webhook deploys the branch head, not the pushed commit. Before
  calling it, the job compares `git ls-remote origin refs/heads/main` with
  `GITHUB_SHA`. If main has moved on, the webhook and smoke check are skipped
  (a `::notice::` says so) and the newer run, queued in the same concurrency
  group, deploys, provided its `app` and `db` jobs are green. If they fail, the
  older run's migrations are applied but no app is deployed, and production
  stays on the previous version until a fix is pushed (harmless under
  expand/contract). Migrations still run in the older job; they are a prefix
  of the newer run's migrations. Remaining window: if a push lands between the
  guard and Coolify's clone, Coolify builds the newer commit, so the newer app
  runs against the older schema until its own run has applied its migrations.
  This run's smoke check goes red because the app reports the newer commit.
  Expand/contract limits the impact; the next run fixes it forward.
- The smoke check polls `/api/health` for up to 10 minutes until it reports the
  commit that was pushed. `/api/health` answers 200 with
  `{ commit, db }` as long as the server env parses (section 14); `db` is `error` when the database is slow or down. The
  Dockerfile has a `HEALTHCHECK` on the same endpoint. A 401 from the basic
  auth (section 6) ends the check at once.
- Migrations run before the new app is deployed, except in the residual
  window described above.

## 2. DNS

Create A (and AAAA, if the VPS has IPv6) records pointing to the VPS:

- `baumann.eugen-moser.com` (app)
- `api.baumann.eugen-moser.com` (Supabase API gateway)

## 3. Supabase on Coolify

1. Coolify: New resource -> Service -> Supabase. Do not deploy yet; adjust the
   compose file first (step 2).
2. Edit Compose File (the raw compose, not "Show Deployable Compose"), then
   Save. The Coolify template lags behind upstream Supabase in two places,
   and it starts services and logs this project does not need:
   - **Postgres 17.** The template ships `supabase/postgres:15.x`; this project
     uses Postgres 17 (`major_version` in `supabase/config.toml`). Set the
     `supabase-db` image to `supabase/postgres:17.6.1.136`. Only on a fresh
     install: Postgres 17 does not start on a Postgres 15 data directory. If
     the service ever ran on 15, stop it and delete the `supabase-db-data` and
     `supabase-db-config` volumes first (only while they hold no data).
   - **No MinIO.** `minio/mc` is no longer on Docker Hub, so the pull fails and
     the whole stack does not start (Coolify issue #11855). Delete the
     `supabase-minio` and `minio-createbucket` services completely and switch
     storage to the local file backend, as the upstream Supabase compose does.
     In `supabase-storage`, replace `STORAGE_BACKEND=s3`, the
     `STORAGE_S3_ENDPOINT`/`_FORCE_PATH_STYLE`/`_REGION` lines and the
     `AWS_*` credentials with:

     ```yaml
     - STORAGE_BACKEND=file
     - FILE_STORAGE_BACKEND_PATH=/var/lib/storage
     ```

     Keep `STORAGE_S3_BUCKET=stub` (internal folder name) and the
     `./volumes/storage:/var/lib/storage` volume.

   - **No log collection.** Delete the `supabase-analytics` (Logflare) and
     `supabase-vector` services and every `depends_on` entry that points to
     them (in rest, auth, meta and `supabase-db` → vector). In kong and
     studio nothing else remains, so delete the whole `depends_on` block; an
     empty one fails. Vector reads the Docker logs of every container on the
     host through the Docker socket, including client IPs and user agents,
     and Logflare stores them in the `_supabase` database (schema
     `_analytics`) with no retention limit. In `supabase-studio`, delete the
     `LOGFLARE_*` variables and `NEXT_ANALYTICS_BACKEND_PROVIDER`, and set
     `NEXT_PUBLIC_ENABLE_LOGS=false` and `ENABLED_FEATURES_LOGS_ALL=false`.
     An install that already ran Logflare keeps its tables; step 7 drops
     them.
   - **No unused services.** The app uses PostgREST, Auth and Storage only:
     no Realtime, Edge Functions, connection pooler or Storage image
     transformations (`next/image` resizes). Delete `realtime-dev`,
     `supabase-edge-functions`, `supabase-supavisor` and `imgproxy`. In
     `supabase-storage`, set `ENABLE_IMAGE_TRANSFORMATION=false` and delete
     `IMGPROXY_URL` and `depends_on: imgproxy`. Studio and meta stay. Kong's
     declarative config keeps its routes to the removed services; they answer
     with an error (`/functions/v1/` returns 500, even without a key) and can
     stay.
   - **Error-level logs only.** Add to the environment of:
     - `supabase-kong`: `KONG_PROXY_ACCESS_LOG=off`,
       `KONG_ADMIN_ACCESS_LOG=off`, `KONG_LOG_LEVEL=error` and
       `KONG_ANONYMOUS_REPORTS=off` (no access log, no usage reports to Kong)
     - `supabase-auth`: `GOTRUE_LOG_LEVEL=error` and
       `GOTRUE_AUDIT_LOG_DISABLE_POSTGRES=true` (no per-request lines with the
       client IP, no rows in `auth.audit_log_entries`). Audit events then go
       to the log at info level, which `error` suppresses: raising the level
       for debugging brings back lines with client IPs, and admin sign-ins
       leave no audit trail.
     - `supabase-storage`: `LOG_LEVEL=error` (info and warn lines carry the
       client IP and user agent of every request)

     PostgREST (default `error`) and Postgres (`log_min_messages=fatal` in the
     template) need no change. In the list form (`- KEY=value`) each item is
     one string; in the map form, quote `'off'` and `'true'`, or YAML turns
     them into booleans.

   - **Login rate limit per client IP.** GoTrue limits `/token` (password
     sign-in and token refresh: a burst of 30, then one request every 2 s per
     key) only when `GOTRUE_RATE_LIMIT_HEADER` is set. The template does not
     set it, so sign-ins are unlimited. GoTrue uses the first value of that
     header as the key. Kong overwrites `X-Real-IP` with its peer, which is
     Traefik, so Kong first has to take the client IP from
     `X-Forwarded-For`. Add to the environment of:
     - `supabase-kong`: `KONG_TRUSTED_IPS=10.0.0.0/8` (the Docker networks
       Coolify attaches Traefik to), `KONG_REAL_IP_HEADER=X-Forwarded-For`
       and `KONG_REAL_IP_RECURSIVE=on` (Kong takes the right-most address
       outside the trusted range, the one Traefik appended; an address a
       client puts into `X-Forwarded-For` itself cannot replace it)
     - `supabase-auth`: `GOTRUE_RATE_LIMIT_HEADER=X-Real-IP` and
       `GOTRUE_PASSWORD_MIN_LENGTH=16` (checked whenever a password is set,
       e.g. by `pnpm admin:create`; existing passwords keep working)

     Do not use `X-Forwarded-For` as GoTrue's key: GoTrue takes its first
     value, which may come from the client.

   Also add the loopback port mapping from section 4 in the same edit.

3. Domain of the "Supabase Kong" service:
   `https://api.baumann.eugen-moser.com:8000` (`:8000` is the container port
   Coolify routes to; the public port stays 443).
4. Environment: `DISABLE_SIGNUP=true` (the template maps it to
   `GOTRUE_DISABLE_SIGNUP`). Leave `ENABLE_EMAIL_SIGNUP` alone: `false`
   disables email login entirely, which the admin login needs. Set
   `ENABLE_PHONE_SIGNUP=false` and `ENABLE_PHONE_AUTOCONFIRM=false` (template
   default `true`): the app has no phone login, and with autoconfirm a lost
   `DISABLE_SIGNUP` would let anyone create a confirmed account with any phone
   number. Leave `SMTP_*` empty (the default `SMTP_PORT` is harmless without
   `SMTP_HOST`).
   Admin users are created with `pnpm admin:create` from a developer machine
   (service-role key in `.env.import`, see `docs/import.md`):
   `read -s PW && printf '%s' "$PW" | pnpm admin:create --email <address>`.
   A second run with the same e-mail resets the password.
   Direct calls to `/auth/v1/token` are rate-limited per client IP (step 2).
   Sign-ins through the app's login form all come from the app server, so
   they share one limit (see "Risks" in
   `docs/specs/2026-10-10-admin-products-design.md`).
5. Studio sits behind Kong's basic auth (`SERVICE_USER_ADMIN` /
   `SERVICE_PASSWORD_ADMIN`, generated by Coolify).
6. Keys: the template issues the legacy anon JWT (`SERVICE_SUPABASEANON_KEY`)
   and service-role JWT. The anon key is fine as
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (spec decision D5). The service-role
   key never goes into the app's build variables.
7. Deploy, then verify:

   ```bash
   docker ps --format '{{.Names}}\t{{.Status}}' | grep <service-uuid>   # 7 up: kong studio db rest auth storage meta
   docker exec <supabase-kong-container> printenv KONG_PROXY_ACCESS_LOG  # off
   docker exec <supabase-auth-container> printenv GOTRUE_LOG_LEVEL GOTRUE_AUDIT_LOG_DISABLE_POSTGRES  # error, true
   docker exec <supabase-kong-container> printenv KONG_TRUSTED_IPS KONG_REAL_IP_RECURSIVE  # 10.0.0.0/8, on
   docker exec <supabase-auth-container> printenv GOTRUE_RATE_LIMIT_HEADER GOTRUE_PASSWORD_MIN_LENGTH  # X-Real-IP, 16
   docker exec <supabase-db-container> psql -U postgres -tAc "select version();"  # PostgreSQL 17.6
   curl -sSI https://api.baumann.eugen-moser.com | head -1              # HTTP/2 401
   ```

   Rate limit: failed sign-ins from one machine to
   `https://api.baumann.eugen-moser.com/auth/v1/token?grant_type=password`
   (header `apikey`: the anon key) answer `400` about 30 times, then `429`.
   While that machine keeps getting `429`, a second machine must still get
   `400`; a `429` there means Kong does not see the client IP and all clients
   share one limit.

   On an install that already ran Logflare, drop its tables once
   `supabase-analytics` no longer shows up in `docker ps` (a running Logflare
   recreates them):

   ```bash
   docker exec <supabase-db-container> sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" psql -h 127.0.0.1 -U supabase_admin -d _supabase -c "drop schema _analytics cascade"'
   ```

8. The service images are pinned; record them here:

   | Service | Image version                  |
   | ------- | ------------------------------ |
   | db      | `supabase/postgres:17.6.1.136` |
   | auth    | `supabase/gotrue:v2.186.0`     |
   | rest    | `postgrest/postgrest:v14.6`    |
   | storage | `supabase/storage-api:v1.44.2` |
   | kong    | `kong/kong:3.9.1`              |

## 4. Postgres for migrations

The template publishes no database port. Map the `supabase-db` container to
the host's loopback only (never `0.0.0.0`); the migration tool needs a session
connection, which the direct container port provides:

```yaml
supabase-db:
  ports:
    - "127.0.0.1:5432:5432"
```

Verify:

```bash
# on the VPS: bound to loopback only
ss -tlnp | grep 5432          # shows 127.0.0.1:5432

# from another machine: must fail
nc -vz <vps-host> 5432
```

## 5. Deploy user and key

On your machine (outside the repository):

```bash
ssh-keygen -t ed25519 -f ~/.ssh/baumann_deploy_key -N "" -C github-actions-deploy
ssh-keyscan -t ed25519 <vps-host> 2>/dev/null | ssh-keygen -lf -   # fingerprint A
```

On the VPS:

```bash
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub   # fingerprint B, must equal A
adduser --disabled-password --gecos "" --shell /usr/sbin/nologin deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sshd -T | grep -Ei "^(allowtcpforwarding|allowusers|allowgroups)"
# expect "allowtcpforwarding yes"; if AllowUsers/AllowGroups is set, add deploy
```

`/home/deploy/.ssh/authorized_keys` (owner `deploy`, mode 600) holds exactly
one line:

```
restrict,port-forwarding,permitopen="127.0.0.1:5432",command="/usr/sbin/nologin" ssh-ed25519 AAAA… github-actions-deploy
```

To build it without hand-editing the key, run on your machine

```bash
printf 'restrict,port-forwarding,permitopen="127.0.0.1:5432",command="/usr/sbin/nologin" %s\n' \
  "$(cat ~/.ssh/baumann_deploy_key.pub)" | pbcopy
```

then on the VPS `cat > /home/deploy/.ssh/authorized_keys`, paste, Enter,
Ctrl+D, and `chown deploy:deploy` / `chmod 600` the file.

The key can open a tunnel to the database port and nothing else.

Verify:

```bash
ssh -i ~/.ssh/baumann_deploy_key deploy@<vps-host>                              # no shell
ssh -i ~/.ssh/baumann_deploy_key -N -L 54329:127.0.0.1:5432 deploy@<vps-host>   # tunnel works
nc -vz 127.0.0.1 54329                                                          # second terminal: succeeded
```

Keep the local key until the verification in section 8 is done, then delete
it (it is stored as a GitHub secret).

## 6. App resource in Coolify

- Source: GitHub App, repository of this project, branch `main`.
- Build pack: Dockerfile. Domain `https://baumann.eugen-moser.com`, port 3000.
- **Auto Deploy off** — only the CI webhook deploys.
- Build variables (mark as build-time, they are inlined into the client
  bundle): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`,
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Copy the key with the copy icon of `SERVICE_SUPABASEANON_KEY`, not by
  selecting it. A JWT starts with `eyJ` and has two dots. The build only checks
  the payload's `role`, so a key with a cut-off first character builds fine
  but Kong rejects it and `/api/health` reports `"db":"error"`. Check the
  running container with
  `docker exec <app-container> printenv NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | cut -c1-3`.
- `SOURCE_COMMIT` is a predefined Coolify runtime variable. It is excluded from
  Docker builds by default ("Include Source Commit in Build" off); that is fine
  because the app reads it at runtime for `/api/health`.
- Health check: the Dockerfile `HEALTHCHECK` is what Coolify uses. Do not
  configure a separate HTTP health check in the dashboard; the slim image has
  neither curl nor wget.
- Run a single app instance. `proxy.ts` answers unknown catalog slugs from an
  in-memory slug list that admin writes refresh in the same process; with
  several replicas, or writes outside the admin (import, Studio), new slugs
  reach it within 10 s. The check covers as many products and as many
  categories as PostgREST `max_rows` allows per table (1000 locally;
  production follows `PGRST_DB_MAX_ROWS`). Above that it switches itself off,
  and every reload logs `known-slugs: load failed`.
- Create an API token with deploy permission and copy the deploy webhook URL
  of the resource.
- Rate limit per client IP in Traefik: under **General → Container labels**,
  set **Label management** to "Managed manually", put `baumann-ratelimit`
  first in the HTTPS router's middlewares
  (`traefik.http.routers.https-0-<resource-id>.middlewares=baumann-ratelimit,gzip`)
  and add:

  ```ini
  traefik.http.middlewares.baumann-ratelimit.ratelimit.average=20
  traefik.http.middlewares.baumann-ratelimit.ratelimit.period=1s
  traefik.http.middlewares.baumann-ratelimit.ratelimit.burst=200
  ```

  Save the labels with their own Save button, then redeploy. 20 requests per
  second with a burst of 200 cover a page view with images and prefetches
  (about 70 requests), also for several people behind one address. In manual
  mode Coolify no longer regenerates labels: a changed domain or port has to
  be edited by hand, and switching back to "Managed by Coolify" resets all
  labels, which drops the limit. Check on the server (three middleware lines
  and the router line):

  ```bash
  docker inspect <app-container> | grep -i ratelimit
  ```

  From one machine, 600 parallel requests to `/robots.txt` return about 300 ×
  `200` and the rest `429`.

- Access protection: until the privacy policy page (feature 5b) went live,
  the preview sat behind **General → Security → Authentication → HTTP Basic
  Authentication**, and the CI smoke check sent the credentials from
  `PREVIEW_BASIC_AUTH` (section 7). The preview is public since November 2026:
  the authentication is off and the secret is no longer needed. Should it
  come back, check after the redeploy that the HTTPS router's middlewares
  list the basic auth middleware, since the labels are managed manually.

## 7. GitHub repository secrets

Repository secrets are used because environments with protection rules need a
paid plan for private repositories.

| Secret                    | Holds                                                            | Source                                     |
| ------------------------- | ---------------------------------------------------------------- | ------------------------------------------ |
| `DEPLOY_SSH_HOST`         | VPS host name or address for the tunnel                          | `<vps-host>`                               |
| `DEPLOY_SSH_USER`         | Restricted user, `deploy`                                        | step 5                                     |
| `DEPLOY_SSH_PRIVATE_KEY`  | Private key `~/.ssh/baumann_deploy_key` (full file content)      | step 5                                     |
| `DEPLOY_SSH_KNOWN_HOSTS`  | Pinned host key line(s)                                          | `ssh-keyscan -t ed25519 <vps-host>`        |
| `DEPLOY_DB_TUNNEL_TARGET` | Tunnel target on the VPS, `127.0.0.1:5432`                       | step 4                                     |
| `PROD_DB_URL`             | Postgres URL via the tunnel (`127.0.0.1:54329`, `postgres` user) | database credentials of the Supabase stack |
| `COOLIFY_WEBHOOK_URL`     | Deploy webhook URL of the app resource                           | step 6                                     |
| `COOLIFY_TOKEN`           | Coolify API token with deploy permission                         | step 6                                     |
| `PREVIEW_URL`             | `https://baumann.eugen-moser.com`                                | step 2                                     |
| `PREVIEW_BASIC_AUTH`      | `user:password` while basic auth is on (optional)                | step 6                                     |

`PROD_DB_URL` uses the tunnel's local end, not the VPS: the workflow forwards
local port 54329 to `DEPLOY_DB_TUNNEL_TARGET`.

- Use the `postgres` user: the migration that revokes default privileges does
  so `for role postgres`; with another owner, future tables would get default
  grants (including TRUNCATE) for the API roles.
- Percent-encode the password in the URL.
- Append `?sslmode=disable`: the database container does not offer TLS and the
  CLI otherwise refuses to connect. The internet leg is encrypted by the SSH
  tunnel; only the loopback hop on the VPS is plaintext.
- The production Postgres major version must match `major_version` in
  `supabase/config.toml` (currently 17).

Set the secrets with the GitHub CLI so no value lands in shell history or a
chat. Values that come from the clipboard are entered at a prompt, because
copying a command replaces the clipboard:

```bash
gh secret set DEPLOY_SSH_HOST --body "<vps-host>"
gh secret set DEPLOY_SSH_USER --body "deploy"
gh secret set DEPLOY_SSH_PRIVATE_KEY < ~/.ssh/baumann_deploy_key
ssh-keyscan -t ed25519 <vps-host> 2>/dev/null | gh secret set DEPLOY_SSH_KNOWN_HOSTS
gh secret set DEPLOY_DB_TUNNEL_TARGET --body "127.0.0.1:5432"

# Postgres password (SERVICE_PASSWORD_POSTGRES): paste at the prompt
read -rs "RAW?Password: "; PW=$(printf %s "$RAW" | python3 -c 'import sys,urllib.parse; print(urllib.parse.quote(sys.stdin.read().strip(), safe=""))'); unset RAW; echo; echo ${#PW}
gh secret set PROD_DB_URL --body "postgresql://postgres:${PW}@127.0.0.1:54329/postgres?sslmode=disable"

gh secret set COOLIFY_WEBHOOK_URL   # paste at the prompt
gh secret set COOLIFY_TOKEN         # paste at the prompt, without "Bearer "
gh secret set PREVIEW_URL --body "https://baumann.eugen-moser.com"
gh secret set PREVIEW_BASIC_AUTH    # optional, user:password at the prompt
gh secret list                      # 9 secrets, 10 with basic auth
```

Check the URL before the first deploy with a dry run through the tunnel (from
a checkout that contains the migrations; nothing is changed):

```bash
pnpm exec supabase db push --db-url "postgresql://postgres:${PW}@127.0.0.1:54329/postgres?sslmode=disable" --dry-run
unset PW
```

Do not call the Coolify webhook by hand before the Dockerfile is on `main`; it
would start a deployment of the branch head.

## 8. First deploy and verification

After merging the feature branch to `main`, watch the `deploy` job. Evidence
to collect (SC-14, SC-15):

- Job log: tunnel opened, `supabase db push` applied the migrations, webhook
  call succeeded, smoke check passed for the pushed commit.
- `curl -s https://baumann.eugen-moser.com/api/health` returns the commit SHA
  and `"db":"ok"`. While basic auth is on, use `curl -s -u <user> …`; curl
  asks for the password, so it stays out of the shell history.
- `nc -vz <vps-host> 5432` from another machine fails.
- `ssh -i ~/.ssh/baumann_deploy_key deploy@<vps-host>` gets no shell.
- The demo notice is visible and `noindex` is set (meta, `X-Robots-Tag`,
  `robots.txt`).
- Afterwards delete the local key pair (`~/.ssh/baumann_deploy_key*`).

## 9. Migrations

Rule (expand/contract, ADR 0005): every migration must work with the app
version that is currently running, because migrations run before the new
container goes live.

- Add columns, tables and views first (expand); ship the app that uses them;
  remove old structures in a later release (contract).
- Destructive changes (drop, rename, type change) never share a release with
  the code that stops using the old structure.
- The head guard (section 1) ensures only the current `main` head is deployed,
  so an app version goes live before its migrations only in the residual
  window described in section 1; a superseded run only applies migrations.
- A failed migration fails the `deploy` job before the webhook runs, so the app
  is not redeployed. Fix forward with a new migration; do not edit an applied
  one.
- Every new table needs explicit grants, RLS and admin write policies in its
  migration (see `docs/data-model.md`).

## 10. Handover snapshot and restore

The preview database (the Supabase on the VPS, called production elsewhere in
this runbook) is a demo database with real customer data, not the customer's
production system. The catalog was imported into it once and is not
re-imported (`docs/import.md` section 5). Its state after that import is saved
once as the **handover snapshot**: if the customer later wants the app,
exactly this snapshot is restored on the customer's host. Afterwards the
preview database may change freely (admin edits, tests, deletions); its later
state does not matter for the handover.

`scripts/ops/vps-backup.sh` creates the snapshot. It runs by hand on the VPS;
there is no scheduled backup. A run writes:

- `db.dump`: full database dump (`pg_dump -Fc` as `supabase_admin`), an exact
  clone including auth users and Storage metadata.
- `storage.tar.gz`: the Storage directory (file backend, section 3) with the
  extended attributes in which the Storage API keeps each file's content type.
- `SHA256SUMS`: checksums of both files.

The snapshot exists twice: on the VPS and as one copy on a developer machine
(see "Copy to a developer machine"). If that copy lies in a cloud-synced
folder, the cloud provider holds it as well; otherwise there is no other
off-site copy, and if both are lost, the snapshot is gone.

### Create the snapshot

From the repository root on a developer machine:

```bash
scp scripts/ops/vps-backup.sh root@<vps-host>:/usr/local/sbin/baumann-backup
```

Without SSH access from the developer machine (e.g. in the hosting provider's
browser terminal), fetch the script as root on the VPS from the public
repository. `<commit>` is a pushed commit with the current script (e.g.
`git rev-parse origin/main`), `<sha256>` the checksum of the script in a
checkout of that commit (`shasum -a 256 scripts/ops/vps-backup.sh`):

```bash
curl -fsSL -o /tmp/baumann-backup https://raw.githubusercontent.com/<owner>/<repo>/<commit>/scripts/ops/vps-backup.sh
echo "<sha256>  /tmp/baumann-backup" | sha256sum -c && install -m 700 /tmp/baumann-backup /usr/local/sbin/baumann-backup && rm /tmp/baumann-backup
```

Stop if `sha256sum` does not print `OK`; the script is then not installed.

On the VPS as root (`<YYYY-MM-DD>` is the UTC date of the run, shown in the
summary line):

```bash
chmod 700 /usr/local/sbin/baumann-backup
/usr/local/sbin/baumann-backup   # run by hand, prints one summary line
mv /var/backups/baumann-demo/<YYYY-MM-DD> /var/backups/baumann-demo/handover-<YYYY-MM-DD>
```

The rename keeps the snapshot out of the script's retention (see "Location and
retention"). Then run "Check" and record the row counts.

The script uses the one running container whose name starts with
`supabase-db-` and derives the Storage directory
`/data/coolify/services/<service-uuid>/volumes/storage` from its name. It stops
if it finds none or several; then set `DB_CONTAINER` and `STORAGE_DIR` on the
command line. Copy the script again after every change in the repository.

### Location and retention

A run writes to `/var/backups/baumann-demo/<YYYY-MM-DD>.partial` (UTC date,
root only) and renames it to `<YYYY-MM-DD>` on success; a failed run normally
leaves no partial directory (a killed run or a reboot can leave a `.partial`
directory, which the retention step of a later run removes). A second run on
the same day replaces that day's directory. Each run deletes date directories
older than `KEEP_DAYS` (default 7, today included) but never `handover-*`
directories: it only removes names of the form `<YYYY-MM-DD>`. Delete the
handover snapshot only on revocation ([`docs/revocation.md`](revocation.md),
step 6). The snapshot and any date directories hold customer data and password
hashes and never enter the repository.

### Check

On the VPS:

```bash
ls -l /var/backups/baumann-demo/
cd /var/backups/baumann-demo/handover-<YYYY-MM-DD> && sha256sum -c SHA256SUMS
docker exec -i <supabase-db-container> pg_restore --list < db.dump | grep -c "TABLE DATA public"
```

The last command counts the `public` tables in the dump (one per table); `0`
or an error means the dump is unusable. Row counts:

```bash
docker exec <supabase-db-container> psql -U postgres -tAc "select (select count(*) from public.product), (select count(*) from public.article), (select count(*) from public.media), (select count(*) from storage.objects), (select count(*) from auth.users)"
```

Run the query right after creating the snapshot, while the preview database
still holds the same state, and record the counts in the table under "Restore
test". They are the reference for every restore test and the handover.

### Copy to a developer machine

The second copy of the handover snapshot. `<handover copy dir>` lies outside
the repository; inside the quotes write `$HOME` instead of `~`:

```bash
scp -r root@<vps-host>:/var/backups/baumann-demo/handover-<YYYY-MM-DD> "<handover copy dir>/"
cd "<handover copy dir>/handover-<YYYY-MM-DD>" && shasum -a 256 -c SHA256SUMS
```

Keep the copy until the handover or a revocation, then delete it
(`rm -r "<handover copy dir>"`; on revocation
[`docs/revocation.md`](revocation.md), step 5).

### Restore test

Once after creating the snapshot and again before a handover, into the local
stack, from the repository root with the copy on the developer machine. **This
replaces all data of the local stack with customer data.**

```bash
pnpm db:start
pnpm db:reset
B="<handover copy dir>/handover-<YYYY-MM-DD>"
docker exec -i supabase_db_baumann-demo pg_restore -h 127.0.0.1 -U supabase_admin -d postgres --clean --if-exists < "$B/db.dump" 2> "$B/restore.err"
grep "^pg_restore: error" "$B/restore.err" | grep -vE "already exists|cannot drop|multiple primary keys"
grep '^Command was:.* public\.' "$B/restore.err"
tar -tvzf "$B/storage.tar.gz" | grep -c '^-'
gzip -dc "$B/storage.tar.gz" | grep -ac 'SCHILY.xattr.user.supabase.content-type='
```

The `pnpm db:reset` before the restore matters: the restore cannot drop
`auth.users`, so users left over from earlier local test runs would stay and
the `auth.users` count would not match.

`pg_restore` exits `1` and writes "errors ignored on restore" to
`restore.err`. Expected are only errors on objects that the local Supabase
manages itself and that already exist: "already exists", "cannot drop" and
"multiple primary keys" for the schemas `auth`, `storage`, `realtime`,
`_realtime` and `supabase_migrations` and their tables and types (28 errors on
2026-10-22). The two `grep` lines after `pg_restore` must print nothing: the
first shows every other error (an error such as "COPY failed" means data is
missing), the second every failed command on a `public` object (then the
catalog was not replaced).

The last two commands count the files in the Storage archive and the content
types stored with them; both must equal the `storage.objects` count. Compare
the row counts (query under "Check", with `supabase_db_baumann-demo` as
container) with the counts recorded at creation; they must match exactly.
Afterwards `pnpm db:reset` returns the local stack to the seed and
`rm "$B/restore.err"` removes the log, which can contain customer data; do not
keep customer data in the local stack. Record the date, the snapshot, the
counts at creation (in query order) and the result:

| Date       | Snapshot            | Row counts at creation | Result                                                                                    |
| ---------- | ------------------- | ---------------------- | ----------------------------------------------------------------------------------------- |
| 2026-10-22 | handover-2026-10-22 | 126, 282, 270, 276, 1  | ok: counts match, 28 expected restore errors only, 276 files with content type in archive |

### Handover

The customer receives the state of the handover snapshot, not the current
preview database.

1. Run the restore test again (see above).
2. Hand over `db.dump`, `storage.tar.gz` and `SHA256SUMS` of
   `handover-<YYYY-MM-DD>`, plus the repository commit to deploy.
3. Receiving side: a self-hosted Supabase as in section 3 with the same pinned
   versions and the file backend. These steps run only on the receiving host,
   never on the preview VPS. Stop every container of the Supabase service
   except the database (Storage included), restore the dump, then unpack the
   Storage files:

   ```bash
   sha256sum -c SHA256SUMS
   docker ps --format '{{.Names}}' | grep -- '-<service-uuid>$' | grep -v '^supabase-db-' | xargs docker stop
   docker exec -i <supabase-db-container> sh -c 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore -h 127.0.0.1 -U supabase_admin -d postgres --clean --if-exists' < db.dump
   tar --xattrs --xattrs-include='user.*' -xzf storage.tar.gz -C /data/coolify/services/<service-uuid>/volumes/storage
   ```

4. Start the Supabase service again (restart it in Coolify) and apply the
   migrations that are newer than the snapshot. The dump contains the
   migration history (`supabase_migrations.schema_migrations`), so
   `supabase db push` from a checkout of the handed-over commit applies only
   the newer ones (connection as in sections 4, 5 and 7; dry run first).
5. Compare the row counts (see "Check") with the counts recorded at creation.
6. Deploy the app from the handed-over commit (sections 6 to 8) and check that
   the catalog, the images and the admin login work.
7. The snapshot contains the developer's admin account. Create the customer's
   admin with `pnpm admin:create` (section 3, step 4), then delete the
   developer's account (Studio, Authentication) or reset its password.

For other targets (e.g. Supabase Cloud) follow Supabase's own migration and
restore guide; `db.dump` and the Storage files are the input.

## 11. Updates

- Coolify updates itself.
- Supabase service images stay pinned; update deliberately: read the changelog,
  test the matching CLI version locally first (`pnpm db:reset`, `pnpm db:test`),
  then bump the pinned versions and the table in section 3.
- App dependencies are updated through pull requests.

## 12. VPS size check

The app and Supabase share one VPS and the image is built there. After the
stack is up, record:

- `free -h` (idle)
- `docker stats --no-stream`
- the memory peak during an app build

Threshold: if available memory drops below 1 GB during a build, switch to
building in GitHub Actions and pushing to GHCR (ADR 0002 fallback). The app does
not change for this.

| Date       | Idle available       | Peak during build        | Decision             |
| ---------- | -------------------- | ------------------------ | -------------------- |
| 2026-10-07 | 4.7 GiB (of 7.8 GiB) | ~3.1 GiB available (min) | keep building on VPS |

## 13. Images

- The admin uploads product images (JPEG, PNG, WebP). The 5 MB limit is
  enforced in the app; `serverActions.bodySizeLimit` is `6mb` to leave room for
  the multipart overhead. The reverse proxy in front of the app must accept
  request bodies of at least 6 MB, otherwise uploads fail before they reach the
  app. `serverActions.bodySizeLimit` is global, so the public inquiry action
  accepts 6 MB as well. Allow 6 MB request bodies at the proxy only for
  `/admin/*` paths and keep the default (about 1 MB) elsewhere.
- `pnpm media:prune` removes orphans: `media` rows without a product and files
  under `products/` without a `media` row. It needs `IMPORT_SUPABASE_URL` and
  `IMPORT_SUPABASE_SECRET_KEY` of the target (see `docs/import.md`):

  ```bash
  pnpm media:prune           # dry run: prints counts and paths
  pnpm media:prune --apply   # deletes rows first, then files
  ```

  Safety properties:
  - It is a dry run unless `--apply` is given.
  - Files of unlinked `media` rows are removed regardless of age. Files with no
    `media` row at all are removed only when older than one hour, so an upload
    in flight is safe. A file with a missing or invalid creation date counts as
    young and is kept.
  - It exits 1 and changes nothing when linked media rows exist but the
    `products/` listing is empty; that usually means a wrong bucket or key.
  - It never touches `certificates/`.

- Run it once after deploying the admin image feature (it also catches files of
  products deleted before it existed), and again whenever failed file removals
  show up in the app logs (`[admin] remove files`).

## 14. AI text assistant

The admin editor offers "Mit KI vorschlagen" (route
`POST /admin/produkte/<id>/ki-vorschlag`). Model chain and data rule:
`docs/decisions/0004-ai-provider.md`.

- Runtime variables of the app resource (server-only, not build-time):

  | Variable                  | Purpose                                                        | Default            |
  | ------------------------- | -------------------------------------------------------------- | ------------------ |
  | `OPENROUTER_API_KEY`      | free tier                                                      | unset: tier off    |
  | `AI_FREE_MODELS`          | comma-separated OpenRouter model ids, tried in order (max two) | empty: tier off    |
  | `ANTHROPIC_API_KEY`       | fallback tier, the only tier for drafts                        | unset: tier off    |
  | `AI_FALLBACK_MODEL`       | Anthropic model id                                             | `claude-haiku-5-5` |
  | `AI_MONTHLY_REQUEST_CAP`  | requests per calendar month (Europe/Berlin), all admins        | 200                |
  | `AI_HOURLY_REQUEST_LIMIT` | requests per hour and admin                                    | 20                 |

  Recommended (2026-11-03 trial, ADR 0004):
  `AI_FREE_MODELS=xingchen-agi/xing4.0-29b-a4b:free,liquid/lfm-2.5-2.6b:free`.
  Leaving it empty and using Anthropic only is valid; the cost stays in the
  cent range at the default cap.

- Do not set `AI_FAKE_MODEL` on the preview. The app refuses it unless
  `NEXT_PUBLIC_SITE_URL` is `localhost` or `127.0.0.1`.
- A malformed value (for example a non-numeric cap) makes every route that
  imports the server env, including `/api/health`, fail on its first request.
  The container then turns unhealthy and the deploy smoke check fails. Missing
  or empty values never do; empty values count as unset. Check the container
  log after changing a variable.
- Provider-side limits, set before the first deploy with keys:
  - Anthropic: a spend limit on the workspace of the key.
  - OpenRouter: a credit limit of 0 on the key, so it can only use free
    models.
- Proxy timeout: one request can take two free attempts of up to 25 s each
  plus the Anthropic call of up to 30 s. The reverse proxy timeout for the
  suggestion route must be at least 90 s. Check the proxy setting in Coolify
  after the first deploy; a shorter value shows up as a failed request in the
  browser although the app finished.
- First live click after deploy: open a published product in the admin,
  press "Mit KI vorschlagen" and check that a suggestion appears, that
  nothing is saved before "Speichern", and that `ai_request` has a
  `succeeded` row with the model. Do it with an admin account on the
  preview; it counts against the monthly cap.
- `pnpm ai:try` (see `CLAUDE.md`) tries the chain from a developer machine
  without writing anything.

## 15. Showcase capture

`pnpm showcase:capture` writes the README screenshots and the GIF of the AI
assistant into `docs/screenshots/` (spec D3 to D5 of feature 8). It drives a
browser against the preview with real data. It uses its own Playwright config
(`playwright.showcase.config.ts`, files in `scripts/showcase/`), so
`pnpm e2e` and CI never run it.

Prerequisites, all set up before the first run:

1. AI on the preview as in section 14: variables set in Coolify, redeployed,
   provider limits and the 90 s proxy timeout checked. `AI_FREE_MODELS` empty
   is recommended, so the suggestion comes from the paid fallback model at
   once.
2. A showcase admin account on the preview with a neutral address (the admin
   header shows it in the screenshots), created with `pnpm admin:create`
   (section 3, step 4).
3. `ffmpeg` on the `PATH` of the developer machine (GIF conversion).
4. An env file, `.env.showcase` in the repository root, or any file named by
   `SHOWCASE_ENV_FILE` (needed in a git worktree). The `.env*` ignore rule
   covers it.

| Variable                                          | Meaning                                                                                                         |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `SHOWCASE_BASE_URL`                               | required; `https://` (plain `http://` only for `127.0.0.1` and `localhost`); no credentials in the URL          |
| `SHOWCASE_ADMIN_EMAIL`, `SHOWCASE_ADMIN_PASSWORD` | required; the showcase admin account                                                                            |
| `PREVIEW_BASIC_AUTH`                              | optional `user:password` while the preview is behind basic auth; sent only to the origin of `SHOWCASE_BASE_URL` |
| `SHOWCASE_PRODUCT`                                | optional `<category>/<slug>/<admin id>`; overrides the constant in `scripts/showcase/product.ts` (trial runs)   |
| `SHOWCASE_OUT_DIR`                                | optional output directory; default `docs/screenshots`                                                           |

A missing or malformed variable, or a missing `ffmpeg`, ends the run with
exit code 2 before a browser starts; the message names the variable and never
prints a value.

Commands:

- `pnpm showcase:explore` reads the admin product list and the public pages
  (`GET` only plus the login, no AI request) and prints one line per
  published product: `category/slug | admin id | images | articles | colours |
description`, best candidate first. Pick the showcase product from it and
  set `SHOWCASE_PRODUCT` in `scripts/showcase/product.ts` by hand; the capture
  never picks a product at run time.
- `pnpm showcase:capture` takes seven viewport screenshots (1440 x 900; the
  mobile one 390 x 844), records the AI flow as video and converts it with
  `ffmpeg` to a GIF (960 px wide, about 10 fps, the wait for the model cut to
  about one second). It never clicks "Speichern".

Trial run on the local stack (no AI request on the preview): start the stack
and the production build as for `pnpm e2e` (`CLAUDE.md`), start the server
with `AI_FAKE_MODEL=1`, `HOSTNAME=127.0.0.1` and a `NEXT_PUBLIC_SITE_URL` of
`http://127.0.0.1:<port>`, create an admin with `pnpm admin:create` against
the local stack, then write an env file with `SHOWCASE_BASE_URL` set to the
local server, the local admin credentials, `SHOWCASE_OUT_DIR` pointing to a
scratch directory and, unless the seed product is wanted, `SHOWCASE_PRODUCT`.
Run both commands with `SHOWCASE_ENV_FILE=<that file>`. Local product images
are missing in the seed; the pictures show broken images, which is expected.

What a run writes on the preview: the admin login session and one
`ai_request` row with the suggestion log, counted against the monthly cap
(section 14). No catalog data changes: a write guard on every browser
context aborts each request that is not `GET` or `HEAD`, except the login
action on `/admin/login` and one `POST /admin/produkte/<id>/ki-vorschlag`.
A blocked request fails the run and names method and path only.

Output is written only after the whole run succeeded (temporary directory,
then copy), so a failed run leaves the committed files as they were. Limits:
each PNG at most 600 KB, the GIF at most 5 MB and 25 s.

Before committing the output, open every file:

- the demo notice is visible and nothing on the page is hidden or edited;
- the admin header shows the neutral showcase address, not a personal one;
- no leftover test records (products or colours named "Test...") appear;
- the product images load; the GIF shows the steps of the AI flow with the
  "KI-Vorschlag" labels and no "Speichern" click.

If a picture is wrong, fix the data on the preview and run the capture again;
each new capture adds binaries to the repository history, so recapture only
when the UI changed.

### Recapture

Run the capture again after UI changes, for example after the manual
click-through of the preview (roadmap 7a). Each run adds binaries to the
repository history, so do not recapture without a reason.

1. Keep the showcase product, or pick another one: run
   `pnpm showcase:explore`, choose a line and set the constant in
   `scripts/showcase/product.ts` by hand.
2. Run `pnpm showcase:capture`.
3. Open every file and check it as listed above.
4. Commit the media alone, with the message
   `docs: recapture the showcase screenshots`.
