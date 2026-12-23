#!/usr/bin/env bash
# Builds and starts the checked-out commit. Backs up first when the app is already running.
#
# Usage: git pull && scripts/prod/deploy.sh
# shellcheck source=scripts/prod/lib.sh
source "$(dirname "$0")/lib.sh"

for key in SITE_DOMAIN FILES_DOMAIN POSTGRES_PASSWORD MINIO_ACCESS_KEY MINIO_SECRET_KEY JWT_SECRET INTERNAL_API_TOKEN; do
  [ -n "$(env_value "$key")" ] || die "$key is empty in $ENV_FILE"
done
[ -n "$(env_value GROQ_API_KEY)" ] || say "Note: GROQ_API_KEY is empty, so AI explanations are off."

if [ -n "$(git status --porcelain)" ] && [ "${ALLOW_DIRTY:-0}" != "1" ]; then
  die "There are uncommitted changes. Commit or remove them, so the version can be rebuilt later."
fi
free_gb="$(df -Pk . | awk 'NR==2 {print int($4/1024/1024)}')"
[ "$free_gb" -ge 12 ] || die "Only ${free_gb} GB of disk is free; a build needs about 12 GB."

tag="${DEPLOY_TAG:-$(git rev-parse --short=12 HEAD)}"

if is_running postgres; then
  say "Backing up before the update"
  scripts/prod/backup.sh
fi

export IMAGE_TAG="$tag"
say "Building version $tag"
# One image at a time: parallel builds can run a small server out of memory
for service in backend ml frontend; do compose build "$service"; done

say "Starting (database migrations run first)"
if ! compose up -d --no-build --remove-orphans --wait --wait-timeout 300; then
  compose ps --all
  die "Some containers did not become healthy. Go back with: scripts/prod/rollback.sh $(current_tag)"
fi

if ! check_site; then
  die "Containers are healthy but https://$(env_value SITE_DOMAIN) does not answer. Check DNS and that ports 80 and 443 are open, then see: docker logs ${PROJECT}-caddy-1"
fi
record_tag "$tag"

# Keep the running version and the one before it; older images only use disk
for repo in resumatch-backend resumatch-ml resumatch-frontend; do
  docker image ls "$repo" --format '{{.Tag}}' | while read -r old; do
    if [ "$old" != "$tag" ] && [ "$old" != "$(previous_tag)" ]; then
      docker image rm "$repo:$old" >/dev/null 2>&1 || true
    fi
  done
done
say "Deployed $tag"
