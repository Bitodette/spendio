#!/usr/bin/env bash
# Runs on the EC2 host (as root, through AWS SSM Run Command).
#
#   remote-deploy.sh current           print CURRENT_IMAGE=<image running now>
#   remote-deploy.sh deploy <image>    migrate, deploy, wait healthy; on failure
#                                      roll the container back and exit non-zero
#   remote-deploy.sh restore <image>   deploy <image> without running migrations
#
# The workflow downloads this file and deploy/compose.api.yaml from the commit it
# is deploying, so the host needs only Docker with the compose plugin and curl.
set -Eeuo pipefail

API_ENV_FILE="${API_ENV_FILE:-/home/ubuntu/spendio/apps/api/.env}"
STATE_DIR="${STATE_DIR:-/opt/spendio}"
COMPOSE_FILE="${COMPOSE_FILE:-$STATE_DIR/compose.api.yaml}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1:4000/health}"
LEGACY_UNIT="spendio-api.service"
CONTAINER="spendio-api"
IMAGE_RE='^ghcr\.io/[a-z0-9._-]+/spendio-api:(sha-[0-9a-f]{40}|v[0-9]+\.[0-9]+\.[0-9]+([-.][0-9A-Za-z.-]+)?)$'

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }
die() { log "ERROR: $*"; exit 1; }

check_image() {
  [[ "$1" =~ $IMAGE_RE ]] || die "refusing unexpected image reference: $1"
}

current_image() {
  docker inspect -f '{{.Config.Image}}' "$CONTAINER" 2>/dev/null || true
}

compose() {
  API_IMAGE="$1" API_ENV_FILE="$API_ENV_FILE" docker compose -f "$COMPOSE_FILE" "${@:2}"
}

legacy_active() {
  systemctl is-active --quiet "$LEGACY_UNIT" 2>/dev/null
}

wait_healthy() {
  local status
  for _ in $(seq 1 30); do
    status="$(docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null || echo missing)"
    if [[ "$status" == healthy ]] && curl -fsS --max-time 5 "$HEALTH_URL" > /dev/null; then
      return 0
    fi
    sleep 3
  done
  log "container health: $status"
  docker logs --tail 50 "$CONTAINER" 2>&1 || true
  return 1
}

start_container() {
  local image="$1"
  # First container deploy: the API used to run from systemd on the same port.
  if legacy_active; then
    log "stopping legacy $LEGACY_UNIT"
    systemctl stop "$LEGACY_UNIT"
    systemctl disable "$LEGACY_UNIT" > /dev/null 2>&1 || true
    : > "$STATE_DIR/legacy-unit-disabled"
  fi
  log "starting $image"
  compose "$image" up -d --remove-orphans --force-recreate
  wait_healthy
}

roll_back_to() {
  local previous="$1" failed="$2"
  if [[ -n "$previous" ]]; then
    log "rolling back to $previous"
    if compose "$previous" up -d --remove-orphans --force-recreate && wait_healthy; then
      log "rollback healthy"
    else
      log "ROLLBACK FAILED: check the host"
    fi
  elif [[ -f "$STATE_DIR/legacy-unit-disabled" ]]; then
    log "no previous container; restarting legacy $LEGACY_UNIT"
    compose "$failed" down || true
    if systemctl enable --now "$LEGACY_UNIT"; then
      rm -f "$STATE_DIR/legacy-unit-disabled"
    else
      log "ROLLBACK FAILED: check the host"
    fi
  fi
}

deploy() {
  local image="$1" run_migrations="$2" previous
  check_image "$image"
  [[ -r "$API_ENV_FILE" ]] || die "env file not readable: $API_ENV_FILE"
  [[ -r "$COMPOSE_FILE" ]] || die "compose file missing: $COMPOSE_FILE"
  previous="$(current_image)"
  log "current: ${previous:-<none>}  target: $image"

  log "pulling image"
  docker pull --quiet "$image"

  if [[ "$run_migrations" == yes ]]; then
    log "running migrations"
    if ! docker run --rm --network host --env-file "$API_ENV_FILE" \
         --read-only --cap-drop ALL --security-opt no-new-privileges:true \
         "$image" node dist/db/migrate.js; then
      die "migrations failed; the running API was not changed"
    fi
  fi

  if ! start_container "$image"; then
    log "new container is not healthy"
    roll_back_to "$previous" "$image"
    exit 2
  fi

  printf '%s\n' "$image" > "$STATE_DIR/current-image"
  [[ -n "$previous" && "$previous" != "$image" ]] && printf '%s\n' "$previous" > "$STATE_DIR/previous-image"
  # Remove dangling layers only; tagged images stay for fast rollbacks.
  docker image prune -f > /dev/null || true
  log "deployed $image"
}

mkdir -p "$STATE_DIR"
case "${1:-}" in
  current) echo "CURRENT_IMAGE=$(current_image)" ;;
  deploy)  deploy "${2:?image required}" yes ;;
  restore) deploy "${2:?image required}" no ;;
  *) die "usage: $0 current | deploy <image> | restore <image>" ;;
esac
