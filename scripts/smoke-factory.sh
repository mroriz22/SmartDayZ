#!/usr/bin/env bash
# Smoke local do OS de fábrica (sem browser).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "== factory smoke =="

# 1. manifest protected exists
test -f .factory/manifest.json
test -d src/factory
test -f src/factory/index.ts
test -f src/app/api/factory/me/route.ts
echo "✓ structure"

# 2. build
if [[ "${SKIP_BUILD:-}" != "1" ]]; then
  pnpm build >/tmp/factory-smoke-build.log 2>&1 || {
    echo "✗ build failed — see /tmp/factory-smoke-build.log"
    tail -40 /tmp/factory-smoke-build.log
    exit 1
  }
  echo "✓ build"
else
  echo "· skip build"
fi

# 3. protected paths not empty
for f in src/factory/billing.ts src/factory/analytics.ts src/factory/RequireAccess.tsx; do
  test -s "$f" || { echo "missing $f"; exit 1; }
done
echo "✓ factory core files"

# 4. env example has required keys
for k in SAAS_SLUG TRIAL_DAYS FACTORY_CONTROL_URL FACTORY_INGEST_KEY; do
  grep -q "^${k}=" .env.example || { echo "missing $k in .env.example"; exit 1; }
done
echo "✓ env.example"

echo ""
echo "OK — factory smoke passed"
