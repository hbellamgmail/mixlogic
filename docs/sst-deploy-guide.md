# SST Deploy Guide

How `dcop` is deployed to AWS using [SST v3](https://sst.dev/).

> Current deployment policy as of April 13, 2026:
> - `dev` can be deployed from a local terminal or GitHub Actions
> - `prod` should be deployed through GitHub Actions
> - do not use a local terminal for `prod` releases

---

## Deployment Policy

This repository uses two standard deployment paths:

| Stage | Standard path | Why |
|------|---------------|-----|
| `dev` | Local terminal or GitHub Actions | Fast iteration, demos, validation |
| `prod` | GitHub Actions only | Approval, traceability, safer release control |

What this means in practice:
- `dev` should be deployed with local commands from a developer machine that has AWS access.
- `dev` can also be deployed from `.github/workflows/deploy.yml` when you want a GitHub-traced deploy.
- `prod` should be deployed from `.github/workflows/deploy.yml`.
- Do not use a local terminal for `prod` as part of the standard operating model.

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────┐
│  AWS us-east-1                                               │
│                                                              │
│  ┌─────────┐                                                 │
│  │   VPC   │  Managed NAT Gateway                            │
│  │         │                                                 │
│  │  ┌──────┴──────────────────────────────────────────┐      │
│  │  │  ECS Cluster (Fargate)                          │      │
│  │  │                                                 │      │
│  │  │  ┌─────────────────────┐                        │      │
│  │  │  │  ApiServer          │                        │      │
│  │  │  │  0.25 vCPU / 0.5GB  │◄── ALB (port 80)      │      │
│  │  │  │  Port 3000          │    (public)           │      │
│  │  │  │  Serves API + Web   │                        │      │
│  │  │  └────────┬────────────┘                        │      │
│  │  │           │                                     │      │
│  │  └───────────┼─────────────────────────────────────┘      │
│  │              │                                            │
│  │  ┌───────────▼───────┐  ┌────────────┐  ┌─────────────┐  │
│  │  │  RDS Postgres     │  │ SQS FIFO   │  │ S3 Bucket   │  │
│  │  │  v16.13           │  │ EventQueue │  │ EventArchive│  │
│  │  │                   │  │ + DLQ      │  │             │  │
│  │  └───────────────────┘  └────────────┘  └─────────────┘  │
│  │                                                           │
│  │  SST Secrets via SSM Parameter Store                      │
│  └───────────────────────────────────────────────────────────┘
```

---

## Files That Matter

| File | Purpose |
|------|---------|
| `sst.config.ts` | Main infrastructure definition |
| `apps/api/Dockerfile` | Container image for API + built frontend |
| `apps/api/entrypoint.sh` | Runs DB migrations, then starts the API |
| `.github/workflows/deploy.yml` | GitHub Actions deploy workflow for `dev` and `prod` |
| `.github/workflows/teardown.yml` | Manual stage teardown |
| `package.json` | Local convenience commands such as `pnpm deploy:dev` |

---

## Dev Deploy

This is the standard local path.

### Prerequisites

- AWS credentials configured locally
- Docker running locally
- Access to the `dev` stage secrets already provisioned in SST/SSM

Recommended preflight:

```bash
aws sts get-caller-identity
pnpm diff:dev
```

Standard deploy:

```bash
pnpm deploy:dev
```

Equivalent raw command:

```bash
npx sst deploy --stage dev
```

What happens:
1. SST reads `sst.config.ts`
2. Docker builds the API image from `apps/api/Dockerfile`
3. The image is pushed to ECR
4. ECS updates the task definition and rolls the service
5. On container start, `apps/api/entrypoint.sh` runs DB migrations against the `dev` RDS database
6. The new service instance becomes healthy and serves traffic

### Important: `pnpm db:migrate` is local only

This command:

```bash
pnpm db:migrate
```

uses the default local database URL:

```bash
postgresql://dcop:dcop@127.0.0.1:5432/dcop
```

It does **not** migrate the `dev` RDS instance unless you explicitly override `DATABASE_URL`.

For the normal `dev` deployment path, you do **not** need to run `pnpm db:migrate` first. The `dev` ECS task runs migrations during startup via `entrypoint.sh`.

The same rule applies when `dev` or `prod` is deployed from GitHub Actions:
- the ECS container performs stage-database migrations on startup
- local `pnpm db:migrate` remains a local-Postgres command unless `DATABASE_URL` is overridden

---

## GitHub Actions Deploy

This workflow supports both `dev` and `prod`.

Workflow:
- `.github/workflows/deploy.yml`

Trigger:
- GitHub → Actions → Deploy → Run workflow

What the workflow does:
1. Checks out the repo
2. Installs dependencies
3. Builds the monorepo
4. Authenticates to AWS via OIDC
5. Sets the required SST secrets for the selected stage
6. Runs:

```bash
npx sst deploy --stage <stage>
```

Supported stages:
- `dev`
- `prod`

GitHub environment mapping:
- `dev` deploys use the GitHub environment `development`
- `prod` deploys use the GitHub environment `production`

Use cases:
- GitHub Actions `dev`: useful when you want deploy history, central operator control, or you are not deploying from your local machine
- GitHub Actions `prod`: standard production release path

---

## Prod Deploy

`prod` should be deployed through GitHub Actions.

### Local prod deploys

Do not run:

```bash
npx sst deploy --stage prod
```

from a local terminal as part of the standard release process.

If you want this rule enforced technically, the right place to enforce it is AWS/IAM access separation:
- developer local credentials can deploy `dev`
- GitHub Actions deploy role can deploy `dev` and `prod`
- local credentials should not have `prod` deploy authority

The minimum policy a deploy principal needs — role create/manage, ECR push, and
application-autoscaling, all scoped to `dcop-*` resources — is checked in at
[`iam-policy.json`](../iam-policy.json) in the repo root. Attach that to the CI/GitHub
Actions deploy role rather than granting broad admin.

This guide documents the intended operating model even if a local machine still has broad AWS permissions.

---

## Secrets

The stack currently declares these SST secrets:

Required for auth/runtime:
- `InternalApiSecret`
- `WorkosClientId`
- `WorkosApiKey`
- `WorkosCookiePassword`
- `WorkosRedirectUri`
- `WorkosLogoutRedirectUri`

Optional or feature-specific:
- `AiGatewayApiKey`
- `AiGatewayModel`

Set a secret manually:

```bash
npx sst secret set WorkosApiKey "value" --stage dev
```

List stage secrets:

```bash
npx sst secret list --stage dev
```

Notes:
- `dev` and `prod` secrets are stage-scoped
- GitHub Actions sets secrets for whichever stage you choose in the deploy workflow
- if AI gateway is not in active use, the optional AI secrets may be left unset

---

## Domains

`DCOP_API_DOMAIN` is stage-agnostic in the current stack definition.

If you set:

```bash
DCOP_API_DOMAIN=api.example.com npx sst deploy --stage prod
```

SST will attach that domain to the deployed stage.

Important:
- this is **not** implemented as a prod-only behavior in `sst.config.ts`
- if you set `DCOP_API_DOMAIN` during a `dev` deploy, `dev` will also try to use that domain

---

## Common Operations

Preview `dev` changes:

```bash
pnpm diff:dev
```

Export stage state:

```bash
npx sst state export --stage dev
```

View deploy outputs:

```text
✓  Complete
   ApiServer: http://<alb-url>
   api: http://<alb-url>
   database: <rds-host>
```

Tail container logs:

```bash
aws logs tail /ecs/dcop-dev-ApiServer --follow
```

Force a new ECS deployment:

```bash
aws ecs update-service \
  --cluster dcop-dev-AppCluster \
  --service dcop-dev-ApiServer \
  --force-new-deployment
```

---

## Stage Lifecycle

Standard stages:

| Stage | Removal policy | Use |
|------|----------------|-----|
| `dev` | `remove` | Routine validation and demos |
| `prod` | `retain` | Production |

Ad hoc stages:
- allowed only when explicitly requested
- not part of the normal workflow
- create real AWS cost

Example:

```bash
npx sst deploy --stage feature-xyz
npx sst remove --stage feature-xyz
```

---

## Mistaken Deploy Recovery

If a deploy starts against the wrong stage:

1. Stop it immediately.
2. For `dev` or an ad hoc stage:

```bash
npx sst unlock --stage <stage>
npx sst remove --stage <stage>
```

3. For `prod`, verify resources before attempting cleanup:

```bash
aws resourcegroupstaggingapi get-resources \
  --region us-east-1 \
  --tag-filters Key=sst:app,Values=dcop Key=sst:stage,Values=prod
```

4. Do not remove retained production resources unless you have explicitly confirmed they were created by mistake.

---

## Recommended Operating Model

Use this mental model:

- `dev` = terminal deploy or GitHub Actions deploy
- `prod` = GitHub Actions deploy
- local `db:migrate` = local Postgres only
- remote stage migrations = handled by the ECS container on startup

That is the intended deployment model for this repository.
