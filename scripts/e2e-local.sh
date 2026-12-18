#!/usr/bin/env bash
# Teste de ponta a ponta local: monta o app de produção, sobe numa porta própria mandando e-mail
# para a caixa falsa do teste e roda o Playwright (pasta e2e/).
# Usa as mesmas variáveis do app (DATABASE_URL, REDIS_URL, BETTER_AUTH_SECRET...), do ambiente ou
# do .env. Use um banco de teste: o teste cria e apaga contas.
#
# Uso: scripts/e2e-local.sh [--sem-build] [argumentos do playwright]
#   E2E_PORT (3210), E2E_SMTP_PORT (2526), E2E_IA_PORT (2527, o modelo de IA falso), E2E_CHROMIUM (Chromium
#   do sistema), E2E_FOTOS (pasta das fotos)
set -euo pipefail
cd "$(dirname "$0")/.."

PORTA="${E2E_PORT:-3210}"
SMTP="${E2E_SMTP_PORT:-2526}"
IA="${E2E_IA_PORT:-2527}"

if [ "${1:-}" = "--sem-build" ]; then shift; else pnpm build; fi

# O app só confia no endereço em que está de pé, manda e-mail para a caixa falsa, pede a IA ao
# modelo de IA falso do teste e não cobra ninguém.
export BETTER_AUTH_URL="http://127.0.0.1:${PORTA}"
# Contadores dos limites (IA, esqueci a senha) começam do zero a cada rodada: chaves novas no Redis.
export REDIS_PREFIX="${REDIS_PREFIX:-teste:}e2e-$(date +%s)-$$:"
SMTP_HOST=127.0.0.1 SMTP_PORT="$SMTP" SMTP_USER="" SMTP_PASS="" SMTP_SECURE=false \
  SMTP_FROM="SmartDayZ <no-reply@smartdayz.test>" BILLING_PROVIDER="" \
  ANTHROPIC_API_KEY="chave-falsa-do-teste" ANTHROPIC_BASE_URL="http://127.0.0.1:${IA}" AI_MODEL="" \
  pnpm exec next start -p "$PORTA" -H 127.0.0.1 > e2e-servidor.log 2>&1 &
SERVIDOR=$!
trap 'kill "$SERVIDOR" 2>/dev/null || true' EXIT

for _ in $(seq 1 60); do
  curl -sf "http://127.0.0.1:${PORTA}/api/saude" > /dev/null && break
  sleep 1
done
curl -sf "http://127.0.0.1:${PORTA}/api/saude" > /dev/null || {
  echo "O app não subiu. Veja e2e-servidor.log."
  exit 1
}

E2E_BASE_URL="http://127.0.0.1:${PORTA}" E2E_SMTP_PORT="$SMTP" E2E_IA_PORT="$IA" pnpm exec playwright test "$@"
