# LendLoop

Borrow what you need. Lend what you don't.

LendLoop is a small tool-lending app. Neighbors list tools, request them for a date range, and the lender approves, declines, or marks a loan returned. A public page shows only what is available. Signed-in members manage their own listings and loans. Admins can remove any listing, review every loan, and mark a lender as trusted. n8n sends the request notifications and the daily overdue reminders.

## Local setup

You need Node.js 22, Docker, a Clerk application, and a Convex deployment. `npx convex dev` can run Convex locally without an account, or you can log in and use Convex Cloud.

```bash
npm install
cp .env.example .env.local
```

Fill in the Clerk keys and the Convex URLs. Then start Convex and push the functions:

```bash
npx convex dev
```

In another terminal, set the deployment variables Convex functions actually read. These are not picked up from `.env.local` automatically:

```bash
npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
npx convex env set LENDLOOP_WEBHOOK_SECRET "$(openssl rand -hex 32)"
npx convex env set N8N_REQUEST_WEBHOOK_URL http://localhost:5678/webhook/lendloop/request-notification
npx convex env set ADMIN_CLERK_IDS user_your_clerk_id
```

Use the same `LENDLOOP_WEBHOOK_SECRET` in `.env.local` before starting n8n. `CONVEX_SITE_URL` is the HTTP-actions origin printed by `npx convex dev` (locally this is usually `http://127.0.0.1:3211`, not the `.convex.cloud` client URL).

In the Clerk dashboard:

1. Add `http://localhost:3000` as an allowed origin.
2. Create a JWT template named `convex` if Clerk asks for one. The Convex provider uses `applicationID: "convex"`.
3. In **Sessions → Customize session token**, merge these claims into the existing token. Do not replace `aud`.

```json
{
  "metadata": "{{user.public_metadata}}",
  "role": "{{user.public_metadata.role}}"
}
```

4. Set a user's public metadata to `{ "role": "admin" }` for the admin account. `ADMIN_CLERK_IDS` is a second way to grant that role before the metadata is in place. A stored admin role is not demoted by a later sign-in; remove it by editing the `users` row, the Clerk claim, and the allowlist.

Start the app:

```bash
npm run dev
```

Open `http://localhost:3000`. The home page is public. **Sign in to lend or borrow** goes through Clerk and lands on `/browse`.

### n8n

Generate or refresh the workflow files after any change to `n8n/lib/hmac.mjs` or `n8n/snippets/`:

```bash
npm run workflows:build
docker compose up
```

In the n8n UI at `http://localhost:5678`:

1. Import `n8n/workflows/error-handler.json`, `n8n/workflows/request-notification.json`, and `n8n/workflows/overdue-reminders.json`.
2. Open each of the two main workflows and confirm **Settings → Error workflow** is **LendLoop error handler**. n8n sometimes assigns a new id on import, so the dropdown is the source of truth even though the JSON references `lendloop-error-handler`.
3. Activate all three workflows. The request webhook only listens on `/webhook/lendloop/request-notification` while its workflow is active.
4. Leave `LENDLOOP_NOTIFY_WEBHOOK_URL` empty to log a mock notification, or set it to a Slack-compatible incoming webhook (`{ "text", "content" }`). `LENDLOOP_ERROR_ALERT_URL` does the same for failures.

Code nodes read `$env`. That works only when `N8N_BLOCK_ENV_ACCESS_IN_NODE` is the string `false` on both the n8n container and the external task runner, which `docker-compose.yml` already sets. The runner image is pinned to the same `3.6.8` tag as n8n.

## Environment variables

| Variable | Where it is read | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk frontend key |
| `CLERK_SECRET_KEY` | Next.js | Clerk server key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Next.js | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Next.js | `/sign-up` |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Clerk Frontend API URL used to verify session JWTs |
| `CONVEX_DEPLOYMENT` | Convex CLI | Selected deployment |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex client URL |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | Reference | HTTP-actions origin; copy it to `CONVEX_SITE_URL` |
| `LENDLOOP_WEBHOOK_SECRET` | Convex and n8n | Shared HMAC-SHA256 secret |
| `N8N_REQUEST_WEBHOOK_URL` | Convex | Where loan events are posted. Path must be `/webhook/lendloop/request-notification` |
| `ADMIN_CLERK_IDS` | Convex | Optional comma-separated Clerk ids treated as admin |
| `N8N_HOST` | n8n | Public host name |
| `N8N_PROTOCOL` | n8n | `http` locally |
| `WEBHOOK_URL` | n8n | Public base URL n8n uses to advertise webhooks |
| `N8N_ENCRYPTION_KEY` | n8n | Encrypts n8n's own credential store |
| `N8N_RUNNERS_AUTH_TOKEN` | n8n and the runner | Authenticates the external task runner |
| `CONVEX_SITE_URL` | n8n | Base URL for `/api/n8n/*` |
| `LENDLOOP_NOTIFY_WEBHOOK_URL` | n8n | Optional Slack-compatible notification target |
| `LENDLOOP_ERROR_ALERT_URL` | n8n | Optional Slack-compatible failure alert |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Next.js |
| `npm run convex:dev` | Convex dev deployment |
| `npm test` | Vitest |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run workflows:build` | Regenerates `n8n/workflows/*.json` |

## Architecture

```mermaid
flowchart LR
  Browser["Next.js App Router"]
  Clerk["Clerk"]
  Convex["Convex"]
  n8n["n8n"]

  Browser -->|"sign in"| Clerk
  Clerk -->|"session JWT"| Browser
  Browser -->|"queries and mutations"| Convex
  Convex -->|"verify JWT"| Clerk
  Convex -->|"HMAC webhook on loan changes"| n8n
  n8n -->|"HMAC GET overdue loans"| Convex
  n8n -->|"HMAC POST activity events"| Convex
```

Next.js renders the public catalog and the member pages. Clerk issues the session. Convex is the system of record: listings, loans, users, the UTC day stamp, and automation events. Mutations that change a loan schedule an internal action, which signs a minimal payload and posts it to n8n. The daily n8n workflow signs a GET for overdue loans, reminds each one, and signs a write-back. Both directions use the same canonical string:

```text
{timestamp}.{METHOD}.{path}.{rawBody}
```

The headers are `X-LendLoop-Timestamp` (10-digit unix seconds) and `X-LendLoop-Signature` (`v1=` plus 64 hex characters). Verification is constant-time and rejects timestamps more than 300 seconds from the server clock. A GET signs an empty body. The signed path is the route path, not a path supplied by the caller.

### Roles

`requireUser` and `requireAdmin` run inside Convex. The UI hiding a button is not the control. A caller's role is admin when any of these is true: the JWT `role` claim is `admin`, `metadata.role` is `admin`, the `users.role` row is `admin`, or the Clerk id is in `ADMIN_CLERK_IDS`. Everyone else is a user.

A user can edit and delete only their own listings, cancel only their own pending requests, and approve, decline, or mark returned only on loans where they are the lender. An admin can delete any listing and can read every loan and user, but cannot approve someone else's request and cannot edit someone else's listing text. Trusted lender is a separate flag. The badge appears on authenticated tool cards and never on the public page.

### Loans

Dates are UTC `YYYY-MM-DD`. `endDate` must be on or after `startDate`. Creating a request is rejected when it overlaps a pending or approved loan on that tool, including a shared boundary day. Approving checks approved loans only and ignores the loan being approved. You cannot borrow your own tool. A tool is **On Loan** when an approved loan covers today, inclusive. It is overdue when it is still approved and the end date is before today. Deleting a listing is a soft delete; pending requests on it are cancelled and a notification is scheduled.

Queries do not call `Date.now()`. The member UI and an hourly cron write today's UTC date into a `calendar` row, and queries read that row. The overdue HTTP action is allowed to read the clock and passes the day into the query.

### Automation activity

Each successful write-back inserts one `automationEvents` row. The idempotency key is unique in practice because the mutation looks the key up and inserts it in the same transaction: a retry returns `{ ok: true, duplicate: true }` and does not add a second row. Notification keys look like `notify:<loanId>:<status>`. Reminder keys look like `overdue:<loanId>:<YYYY-MM-DD>`. The message text is an allowlist (`Request notification sent`, `Approval notification sent`, `Decline notification sent`, `Cancellation notification sent`, `Return notification sent`, `Overdue reminder sent`), so a caller who has the signing secret still cannot put arbitrary text on a loan card. The cards render that message with a relative time, for example `Request notification sent 2m ago`.

Payloads sent to n8n contain `event`, `loanId`, `toolName`, `category`, `status`, `startDate`, `endDate`, and `idempotencyKey`. They do not contain names, emails, or Clerk ids. The overdue list is the same idea: tool name, category, end date, and how many days late.

HTTP nodes retry three times, two seconds apart. After those retries, the error workflow logs the failure and, when `LENDLOOP_ERROR_ALERT_URL` is set, posts it. Failures are not swallowed in the main workflows.

## Security and data minimization

- The public catalog is `tools.listAvailablePublic`. It maps every row through `toPublicTool` and its return validator is only `{ name, category }`. Owner ids, descriptions, conditions, and trust flags are not in that function's result.
- Authorization checks live in Convex mutations and queries. The Next.js proxy only requires a Clerk session on member routes.
- Both webhook directions use HMAC-SHA256, a timestamp, and a 300 second replay window. Comparison does not stop at the first differing byte. An empty secret fails closed.
- Write-backs are idempotent. The key is stored on the event row and checked before insert.
- Secrets are environment variables and n8n's own encrypted store. The exported workflow JSON inlines the signing code and reads `$env`. It does not contain secret values. `docker-compose.yml` interpolates variables and does not hardcode them.
- The Convex action refuses to call an n8n URL whose path is not `/webhook/lendloop/request-notification`.

## What I would change for production

- Put `LENDLOOP_WEBHOOK_SECRET`, the Clerk secret, and `N8N_ENCRYPTION_KEY` in a managed secrets manager and wrap the HMAC key in KMS. Rotate on a schedule, accept the previous key for one replay window, and alert when a deployment still has the retired key.
- Replace the in-workflow error log with a dedicated dead-letter queue. Failed n8n executions and failed Convex actions would land there with a correlation id. Datadog or Sentry would page on the queue depth, on signature failures, and on overdue-job skips, instead of relying on a container log line.
- Rate limit listing creates, borrow requests, and the n8n HTTP routes per identity and per source IP. The HMAC proves possession of the secret; it does not stop a stolen secret from flooding write-backs. Pair that with Convex's built-in limits and a WAF in front of n8n.
- Sync users with a Clerk webhook verified by Svix, instead of upserting a profile on the first authenticated mutation. That gives a durable user row before the first request and a signed deprovisioning path when Clerk deletes the account.
- Keep an append-only audit log for role changes, trusted-lender changes, deletions, and loan decisions, with a retention schedule and a documented deletion path. Automation events today are product activity, not a compliance archive.
- Treat the same boundaries as a healthcare-style review even though tool lending is not PHI: minimum necessary fields on every hop, encryption in transit, access reviews for the admin role, secret rotation, and a written incident path when a webhook secret leaks. Those are the same controls a HIPAA-minded system uses around a smaller data set.

## Tests

Unit tests cover HMAC signing and verification against Node's `crypto`, idempotency keys, role checks, date overlap, the public-query projection, and the exported workflows (inlined signing code, retries, error-workflow wiring, and the absence of secret literals).

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
