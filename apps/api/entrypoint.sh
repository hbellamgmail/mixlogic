#!/bin/sh
set -e

echo "[entrypoint] Running database migrations..."
cd /app/packages/db
node --import tsx src/scripts/migrate.ts
echo "[entrypoint] Migrations complete."

cd /app/apps/api
exec node --import tsx/esm src/index.ts
