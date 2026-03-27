#!/bin/sh
set -e

echo "[entrypoint] Running database migrations..."
cd /app/packages/db
node --import tsx src/scripts/migrate.ts
echo "[entrypoint] Migrations complete."

cd /app
exec pnpm --filter @dcop/api start
