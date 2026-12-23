#!/usr/bin/env bash
# Starts the previous version again from its saved images. The database is not changed:
# if an update damaged data, use restore.sh with the backup that deploy.sh made.
#
# Usage: scripts/prod/rollback.sh [version]
# shellcheck source=scripts/prod/lib.sh
source "$(dirname "$0")/lib.sh"

tag="${1:-$(previous_tag)}"
[ -n "$tag" ] || die "No earlier version is recorded."
for repo in resumatch-backend resumatch-ml resumatch-frontend; do
  docker image inspect "$repo:$tag" >/dev/null 2>&1 || die "Image $repo:$tag is not on this server."
done

export IMAGE_TAG="$tag"
say "Starting version $tag"
compose up -d --no-build --remove-orphans --wait --wait-timeout 300 || die "Version $tag did not become healthy."
check_site || die "Version $tag runs, but the website does not answer."
record_tag "$tag"
say "Rolled back to $tag"
