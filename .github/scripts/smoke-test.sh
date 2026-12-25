#!/usr/bin/env bash
# Smoke test against the public URLs after a deploy.
# Env: API_URL (e.g. https://api.example.com), WEB_URL (e.g. https://example.com)
set -Eeuo pipefail

: "${API_URL:?API_URL is not set}"
: "${WEB_URL:?WEB_URL is not set}"
attempts="${SMOKE_ATTEMPTS:-10}"

retry() {
  local name="$1"; shift
  for i in $(seq 1 "$attempts"); do
    if "$@"; then echo "ok: $name"; return 0; fi
    echo "waiting for $name ($i/$attempts)"
    sleep 6
  done
  echo "::error::smoke test failed: $name"
  return 1
}

api_health() {
  local body
  body=$(curl -fsS --max-time 10 "${API_URL%/}/health") || return 1
  [[ "$(jq -r '.ok' <<< "$body" 2>/dev/null)" == true ]]
}

web_home() {
  local code
  code=$(curl -sS -L --max-time 15 -o /tmp/smoke-home.html -w '%{http_code}' "${WEB_URL%/}/") || return 1
  [[ "$code" == 200 ]] && grep -qi '<html' /tmp/smoke-home.html
}

retry "API /health" api_health
retry "web home page" web_home
