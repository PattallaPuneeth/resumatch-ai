#!/usr/bin/env bash
# Saves the database and all resume files into one .tar.gz and keeps the newest 7.
# Backups contain personal data: keep them private. Copy them off the server regularly,
# because a backup on the same server is lost with it.
#
# Usage: scripts/prod/backup.sh
# shellcheck source=scripts/prod/lib.sh
source "$(dirname "$0")/lib.sh"

KEEP="${KEEP:-7}"
umask 077
mkdir -p "$BACKUP_DIR"
work="$(mktemp -d "$BACKUP_DIR/.work.XXXXXX")"
trap 'rm -rf "$work"' EXIT
mkdir "$work/files"

is_running postgres || die "The database is not running."

# Database first: a file uploaded in between is then only an extra, never a missing one
compose exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$work/db.dump"
compose exec -T postgres pg_restore --list < "$work/db.dump" > /dev/null || die "The database dump is unreadable."
storage_client "$work/files" 'mc --quiet mirror "store/$BUCKET" /backup' > /dev/null

name="resumatch-$(date -u +%Y%m%dT%H%M%SZ).tar.gz"
tar -czf "$work/$name" -C "$work" db.dump files
tar -tzf "$work/$name" > /dev/null
mv "$work/$name" "$BACKUP_DIR/$name"

find "$BACKUP_DIR" -maxdepth 1 -name 'resumatch-*.tar.gz' | sort -r | tail -n "+$((KEEP + 1))" | while read -r old; do
  rm -f "$old"
done
say "Backup saved: $BACKUP_DIR/$name ($(find "$work/files" -type f | wc -l | tr -d ' ') files, $(du -h "$BACKUP_DIR/$name" | cut -f1))"
