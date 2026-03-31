# SST Deploy Guide

How dcop is deployed to AWS using [SST v3](https://sst.dev/).

> Current deployment policy as of March 29, 2026: deploy `dev` by default. This repo is not production-ready by default, and `prod` should only be deployed after explicit human approval in the current session.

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
│  │  │  │  0.25 vCPU / 0.5GB │◄── ALB (port 80)       │      │
│  │  │  │  Port 3000          │    (public)            │      │
│  │  │  │  Serves API + Web   │                        │      │
│  │  │  └────────┬────────────┘                        │      │
│  │  │           │                                     │      │
│  │  └───────────┼─────────────────────────────────────┘      │
│  │              │                                            │
│  │  ┌───────────▼───────┐  ┌────────────┐  ┌─────────────┐  │
│  │  │  RDS Postgres     │  │ SQS FIFO   │  │ S3 Bucket   │  │
│  │  │  v16.13           │  │ EventQueue │  │ EventArchive│  │
│  │  │  (free tier)      │  │ + DLQ      │  │             │  │
│  │  └───────────────────┘  └────────────┘  └─────────────┘  │
│  │                                                           │
│  │  SST Secrets (via AWS SSM Parameter Store):               │
│  │  InternalApiSecret, WorkosClientId, WorkosApiKey,         │
│  │  WorkosCookiePassword, WorkosRedirectUri,                 │
│  │  WorkosLogoutRedirectUri                                  │
│  └───────────────────────────────────────────────────────────┘
```

## Estimated Monthly Cost

| Resource | Cost |
|----------|------|
| NAT Gateway (managed) | ~$32/mo |
| ALB | ~$16/mo |
| ECS Fargate (0.25 vCPU, 0.5GB, 1 instance) | ~$8/mo |
| RDS Postgres (free tier first 12 months) | $0–$15/mo |
| SQS, S3, SSM | < $1/mo |
| **Total (dev stage)** | **~$57/mo** |

> Switch NAT to `"ec2"` to save ~$29/mo when ready.

---

## Files That Define Infrastructure

| File | Purpose |
|------|---------|
| `sst.config.ts` | Main infrastructure-as-code definition |
| `sst-env.d.ts` | Auto-generated TypeScript types for all resources |
| `apps/api/Dockerfile` | API + web frontend container image |
| `apps/api/entrypoint.sh` | Runs DB migrations then starts API server |
| `apps/worker/Dockerfile` | Worker service container (not yet deployed) |
| `.github/workflows/deploy.yml` | CI/CD deploy workflow |
| `.github/workflows/teardown.yml` | Destroy a stage |
| `.github/workflows/ci.yml` | Pre-deploy checks (typecheck, build, harness) |

---

## Deploy Methods

### 1. Local Deploy (developer machine)

Prerequisites:
- AWS credentials configured (`aws sts get-caller-identity` should succeed)
- ECR login: `aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com`
- Docker running locally

```bash
# Build all packages first
pnpm build

# Preview dev changes
npx sst diff --stage dev

# Deploy to dev stage
npx sst deploy --stage dev
```

What happens:
1. SST reads `sst.config.ts` and resolves all resources
2. Docker builds the API image from `apps/api/Dockerfile` (multi-stage)
   - Stage 1 (builder): installs deps, builds web app with Turbo
   - Stage 2 (runner): copies built output, runs as non-root user
3. Image is pushed to ECR (`sst-asset:ApiServer-*`)
4. ECS task definition is updated with the new image
5. ECS service performs a rolling deployment
6. On container start, `entrypoint.sh` runs DB migrations then starts the API

### 2. GitHub Actions Deploy (CI/CD)

Trigger: Manual workflow dispatch via GitHub Actions UI

```
GitHub → Actions → Deploy → Run workflow → Choose stage (dev/prod)
```

Normal rule:
- Use `dev` for routine validation and demos.
- Use `prod` only for an explicitly approved release.

The workflow:
1. Checks out code
2. Installs pnpm + Node 22 + dependencies
3. Builds all packages (`pnpm build`)
4. Authenticates to AWS via OIDC (no long-lived keys)
5. Logs into ECR
6. Sets all 6 SST secrets from GitHub Secrets
7. Runs `npx sst deploy --stage <stage>`

Required GitHub Secrets:
- `DCOP_AWS_DEPLOY_ROLE_ARN` — OIDC role ARN for AWS auth
- `INTERNAL_API_SECRET`
- `WORKOS_CLIENT_ID`
- `WORKOS_API_KEY`
- `WORKOS_COOKIE_PASSWORD`
- `WORKOS_REDIRECT_URI`
- `WORKOS_LOGOUT_REDIRECT_URI`

---

## Stages

SST supports isolated, parallel environments via stages:

| Stage | Removal Policy | Use |
|-------|---------------|-----|
| `dev` | `remove` — resources deleted when stage is removed | Development/testing |
| `prod` | `retain` — resources preserved even if stack removed | Production |

Each stage gets its own VPC, RDS instance, ECS service, ALB, queues, and bucket. They are completely isolated.

```bash
# Deploy a feature branch stage only when explicitly requested
npx sst deploy --stage feature-xyz

# Tear it down when done
npx sst remove --stage feature-xyz
```

> Avoid ad hoc feature stages unless they are explicitly requested. They provision a full isolated stack and create real AWS cost.

---

## Secrets Management

SST secrets are stored in AWS SSM Parameter Store, scoped per stage.

```bash
# Set a secret
npx sst secret set WorkosApiKey "sk-live-..." --stage dev

# List secrets
npx sst secret list --stage dev

# Secrets are accessed in sst.config.ts as:
const workosApiKey = new sst.Secret("WorkosApiKey");
# Then passed to services via environment variables:
environment: { WORKOS_API_KEY: workosApiKey.value }
```

---

## Container Health & Migrations

The API container runs `entrypoint.sh` on startup:

```bash
#!/bin/sh
set -e
# 1. Run DB migrations
cd /app/packages/db && node --import tsx src/scripts/migrate.ts
# 2. Start API server
cd /app/apps/api && exec node --import tsx/esm src/index.ts
```

Health check: `GET /health` every 30s (configured in Dockerfile).

---

## Teardown

Destroy all resources for a stage:

```bash
# Local
npx sst remove --stage dev

# Or via GitHub Actions
# Actions → Teardown → Run workflow → Choose stage
```

> **Warning**: `prod` stage has `removal: "retain"` — RDS and S3 will be preserved even after `sst remove`. This is intentional to prevent data loss.

### Mistaken Deploy Recovery

If a deploy starts against the wrong stage:

1. Stop the deploy process immediately.
2. For `dev` or an ad hoc feature stage, unlock and remove it:
   ```bash
   npx sst unlock --stage <stage>
   npx sst remove --stage <stage>
   ```
3. For `prod`, do not assume `sst remove` is enough. `prod` uses `retain`, so verify what actually exists before cleanup:
   ```bash
   aws resourcegroupstaggingapi get-resources \
     --region us-east-1 \
     --tag-filters Key=sst:app,Values=dcop Key=sst:stage,Values=prod
   ```
4. Delete any mistakenly created `prod` resources only after confirming they were part of the accidental deploy and not an intended environment.

---

## Common Operations

### Preview infrastructure changes
```bash
npx sst diff --stage dev
```

### Export current stage state
```bash
npx sst state export --stage dev
```

### View deploy outputs (API URL, DB host)
After deploy, SST prints:
```
✓  Complete
   ApiServer: http://<alb-url>
   database: <rds-host>
   api: http://<alb-url>
```

### SSH / ECS Exec into running container
```bash
aws ecs execute-command \
  --cluster dcop-dev-AppCluster \
  --task <task-id> \
  --container ApiServer \
  --interactive \
  --command "/bin/sh"
```

### View container logs
```bash
aws logs tail /ecs/dcop-dev-ApiServer --follow
```

### Force new deployment (same image)
```bash
aws ecs update-service \
  --cluster dcop-dev-AppCluster \
  --service dcop-dev-ApiServer \
  --force-new-deployment
```

### Add a custom domain
Set the `DCOP_API_DOMAIN` env var before deploying an explicitly approved production release:
```bash
DCOP_API_DOMAIN=api.dcop.example.com npx sst deploy --stage prod
```
SST will provision an ACM certificate and configure the ALB.

---

## Adding New Resources

### Add a new secret
1. Add to `sst.config.ts`:
   ```ts
   const mySecret = new sst.Secret("MyNewSecret");
   ```
2. Link to the service:
   ```ts
   link: [...existing, mySecret],
   environment: { MY_SECRET: mySecret.value },
   ```
3. Set the value:
   ```bash
   npx sst secret set MyNewSecret "value" --stage dev
   ```
4. Add to `.github/workflows/deploy.yml` secrets step.
5. Add to GitHub repository secrets.

### Add a cron job
```ts
// In sst.config.ts run()
new sst.aws.Cron("DailyScheduleOptimizer", {
  schedule: "cron(0 8 * * ? *)",
  function: {
    handler: "packages/copilot/src/jobs/daily-schedule.handler",
    link: [database, eventQueue],
  },
});
```

### Scale the API service
```ts
// In sst.config.ts, adjust the ApiServer config:
cpu: "0.5 vCPU",       // was 0.25
memory: "1 GB",         // was 0.5
scaling: { min: 2, max: 4 },  // was min:1, max:1
```

---

## Workflow Summary

```
Developer machine                    GitHub Actions
┌───────────────┐                   ┌───────────────────┐
│ pnpm build    │                   │ Checkout + Install│
│ npx sst diff  │                   │ pnpm build        │
│ --stage dev   │                   │ Set SST secrets   │
│ npx sst deploy│                   │ npx sst deploy    │
│ --stage dev   │                   │ --stage dev       │
└───────┬───────┘                   │ prod only with    │
        │                           │ explicit approval │
        ▼                           └────────┬──────────┘
┌───────────────┐                            │
│ Docker build  │◄───────────────────────────┘
│ Push to ECR   │
│ Update ECS    │
│ Rolling deploy│
│ Run migrations│
│ Health check  │
└───────────────┘
```
