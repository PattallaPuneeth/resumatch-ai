#!/usr/bin/env bash
# Shared helpers for the production scripts. Sourced, not run.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

ENV_FILE="${ENV_FILE:-.env.production}"
PROJECT="${PROJECT:-resumatch}"
STATE_DIR="${STATE_DIR:-.deploy-state}"
BACKUP_DIR="${BACKUP_DIR:-$HOME/resumatch-backups}"

die() { echo "ERROR: $*" >&2; exit 1; }
say() { echo "==> $*"; }

[ -f "$ENV_FILE" ] || die "$ENV_FILE not found. Run scripts/prod/init-env.sh first."

# Reads one value from the env file without running the file as code
env_value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -n 1 | tr -d '\r'; }

compose() {
  docker compose --env-file "$ENV_FILE" -p "$PROJECT" \
    -f docker-compose.yml -f docker-compose.prod.yml "$@"
}

current_tag() { cat "$STATE_DIR/current" 2>/dev/null || true; }
previous_tag() { cat "$STATE_DIR/previous" 2>/dev/null || true; }

# Remembers the running version, and the one before it for rollback
record_tag() {
  mkdir -p "$STATE_DIR"
  local old
  old="$(current_tag)"
  if [ -n "$old" ] && [ "$old" != "$1" ]; then echo "$old" > "$STATE_DIR/previous"; fi
  echo "$1" > "$STATE_DIR/current"
}

# The commands below need a tag only to fill in image names
IMAGE_TAG="${IMAGE_TAG:-$(current_tag)}"
export IMAGE_TAG

POSTGRES_USER="$(env_value POSTGRES_USER)"
POSTGRES_DB="$(env_value POSTGRES_DB)"
BUCKET="$(env_value MINIO_BUCKET_NAME)"
POSTGRES_USER="${POSTGRES_USER:-resumatch_user}"
POSTGRES_DB="${POSTGRES_DB:-resumatch}"
BUCKET="${BUCKET:-resumes}"

is_running() { [ -n "$(compose ps -q --status running "$1" 2>/dev/null)" ]; }

# Runs the MinIO client with a host folder mounted at /backup, as the current user
storage_client() {
  local dir="$1" script="$2"
  MINIO_ACCESS_KEY="$(env_value MINIO_ACCESS_KEY)" MINIO_SECRET_KEY="$(env_value MINIO_SECRET_KEY)" \
    BUCKET="$BUCKET" MC_CONFIG_DIR=/tmp/mc \
    compose run --rm --no-deps -T --user "$(id -u):$(id -g)" -v "$dir:/backup" \
    -e MINIO_ACCESS_KEY -e MINIO_SECRET_KEY -e BUCKET -e MC_CONFIG_DIR \
    --entrypoint /bin/sh minio-setup -c \
    "mc --quiet alias set store http://minio:9000 \"\$MINIO_ACCESS_KEY\" \"\$MINIO_SECRET_KEY\" >/dev/null && $script"
}

# Asks the public address, so DNS, HTTPS, the website, the API and its databases are all covered
check_site() {
  local url tries
  url="https://$(env_value SITE_DOMAIN)/api/backend/health"
  tries="${1:-30}"
  for _ in $(seq 1 "$tries"); do
    # CURL_OPTS is only for local tests, e.g. "-k"
    # shellcheck disable=SC2086
    if curl -fsS --max-time 10 ${CURL_OPTS:-} "$url" >/dev/null 2>&1; then
      say "Healthy: $url"
      return 0
    fi
    sleep 5
  done
  return 1
}
