#!/usr/bin/env bash
# Creates .env.production with fresh random secrets. Run once on the server.
#
# Usage: scripts/prod/init-env.sh <site-domain> [files-domain]
#   e.g. scripts/prod/init-env.sh myresume.duckdns.org
set -euo pipefail
cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env.production}"
site="${1:-}"
files="${2:-files.$site}"

[[ "$site" =~ ^[a-z0-9.-]+\.[a-z]+$ ]] || { echo "Usage: $0 <site-domain> [files-domain]" >&2; exit 1; }
if [ -f "$ENV_FILE" ]; then
  echo "$ENV_FILE already exists; leaving it untouched. New passwords would lock you out of the existing data."
  exit 0
fi

umask 077
cat > "$ENV_FILE" <<EOF
# Production settings. Keep this file private and keep a copy somewhere safe.
SITE_DOMAIN=$site
FILES_DOMAIN=$files

POSTGRES_USER=resumatch_user
POSTGRES_DB=resumatch
POSTGRES_PASSWORD=$(openssl rand -hex 24)
MINIO_ACCESS_KEY=resumatch$(openssl rand -hex 4)
MINIO_SECRET_KEY=$(openssl rand -hex 24)
MINIO_BUCKET_NAME=resumes
JWT_SECRET=$(openssl rand -hex 32)
INTERNAL_API_TOKEN=$(openssl rand -hex 32)

# Your Groq key (console.groq.com). Empty = no AI explanations; scores still work.
GROQ_API_KEY=
# Optional: live job search. Empty = clearly marked sample jobs.
FIRECRAWL_API_KEY=
EOF
echo "Created $ENV_FILE for https://$site (files: https://$files)."
echo "Next: add your Groq key with  nano $ENV_FILE"
