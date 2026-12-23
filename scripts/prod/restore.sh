#!/usr/bin/env bash
# Replaces ALL current data with a backup. The app is offline while it runs.
# The backup is loaded into a new database first, so a bad backup leaves the current data alone.
#
# Usage: scripts/prod/restore.sh <backup.tar.gz> [--yes]
# shellcheck source=scripts/prod/lib.sh
source "$(dirname "$0")/lib.sh"

file="${1:-}"
[ -f "$file" ] || die "Usage: $0 <backup.tar.gz> [--yes]"
[ -n "$(current_tag)" ] || die "Deploy the app first (scripts/prod/deploy.sh), then restore."
if [ "${2:-}" != "--yes" ]; then
  echo "This deletes all current accounts, resumes and results, and puts back: $file"
  read -r -p "Type RESTORE to continue: " answer
  [ "$answer" = "RESTORE" ] || die "Cancelled; nothing was changed."
fi

umask 077
mkdir -p "$BACKUP_DIR"
work="$(mktemp -d "$BACKUP_DIR/.work.XXXXXX")"
trap 'rm -rf "$work"' EXIT
tar -xzf "$file" -C "$work"
[ -s "$work/db.dump" ] && [ -d "$work/files" ] || die "This is not a ResuMatch backup."

sql() { compose exec -T postgres psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d postgres -c "$1"; }

say "Loading the backup next to the current database"
sql "DROP DATABASE IF EXISTS ${POSTGRES_DB}_restore"
sql "CREATE DATABASE ${POSTGRES_DB}_restore"
compose exec -T postgres pg_restore -U "$POSTGRES_USER" -d "${POSTGRES_DB}_restore" \
  --no-owner --exit-on-error --single-transaction < "$work/db.dump" \
  || die "The backup could not be loaded; the current data is unchanged."

say "Switching over"
compose stop caddy frontend backend ml ml-worker ml-ocr-worker
sql "DROP DATABASE IF EXISTS ${POSTGRES_DB}_old WITH (FORCE)"
sql "ALTER DATABASE ${POSTGRES_DB} RENAME TO ${POSTGRES_DB}_old"
sql "ALTER DATABASE ${POSTGRES_DB}_restore RENAME TO ${POSTGRES_DB}"
storage_client "$work/files" 'mc --quiet mirror --overwrite --remove /backup "store/$BUCKET"' > /dev/null

compose up -d --no-build --wait --wait-timeout 300 || die "The data is restored but the app did not start."
check_site || die "The data is restored but the website does not answer."
sql "DROP DATABASE ${POSTGRES_DB}_old WITH (FORCE)"
say "Restored $file"
