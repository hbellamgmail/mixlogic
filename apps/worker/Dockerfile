FROM node:22-slim

WORKDIR /app

RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json tsconfig.base.json tsconfig.json sst.config.ts sst-env.d.ts ./
COPY apps ./apps
COPY packages ./packages

RUN pnpm install --frozen-lockfile

CMD ["pnpm", "--filter", "@dcop/worker", "start"]
