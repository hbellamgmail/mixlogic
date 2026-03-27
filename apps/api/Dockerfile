# ── Stage 1: Install dependencies ──────────────────────────────────────────────
FROM node:22-slim AS builder

WORKDIR /app

RUN corepack enable

# Copy dependency manifests first for layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY apps/worker/package.json ./apps/worker/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
COPY packages/db/package.json ./packages/db/
COPY packages/types/package.json ./packages/types/
COPY packages/copilot/package.json ./packages/copilot/
COPY packages/adapters/package.json ./packages/adapters/

RUN pnpm install --frozen-lockfile

# Cache-bust: changes every deploy so source layers are never stale
ARG CACHE_BUST=0

# Copy source
COPY tsconfig.base.json tsconfig.json turbo.json sst.config.ts sst-env.d.ts ./
COPY apps ./apps
COPY packages ./packages

# Build the web app (served by the API on the same domain)
RUN npx turbo run build --filter=@dcop/web

# ── Stage 2: Production runner ─────────────────────────────────────────────────
FROM node:22-slim AS runner

WORKDIR /app

RUN corepack enable

# Create non-root user
RUN groupadd --system --gid 1001 appuser && \
    useradd --system --uid 1001 --gid appuser appuser

# Copy everything from builder (monorepo workspace deps require full tree)
COPY --from=builder /app ./

# Migration entrypoint script
COPY apps/api/entrypoint.sh ./apps/api/entrypoint.sh
RUN chmod +x ./apps/api/entrypoint.sh

USER appuser

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:3000/health').then(r => { if (!r.ok) process.exit(1) })" || exit 1

ENTRYPOINT ["./apps/api/entrypoint.sh"]
