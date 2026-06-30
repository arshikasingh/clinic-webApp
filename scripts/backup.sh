#!/usr/bin/env bash
# Backup the Mongo database referenced by MONGO_URL + DB_NAME.
# Output: ./backups/<DB_NAME>-YYYYMMDD-HHMMSS.gz
# Usage:   ./scripts/backup.sh
# Requires: mongodump (from mongodb-database-tools)

set -euo pipefail

# Load env from backend/.env if present (so MONGO_URL & DB_NAME resolve)
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
if [ -f "$ROOT/backend/.env" ]; then
  # shellcheck disable=SC2046
  export $(grep -v '^#' "$ROOT/backend/.env" | grep -E '^(MONGO_URL|DB_NAME)=' | xargs -I{} echo {})
fi

: "${MONGO_URL:?MONGO_URL is not set}"
: "${DB_NAME:?DB_NAME is not set}"

mkdir -p "$ROOT/backups"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
OUT="$ROOT/backups/${DB_NAME}-${STAMP}.gz"

echo "Dumping $DB_NAME → $OUT"
mongodump --uri="$MONGO_URL" --db="$DB_NAME" --archive="$OUT" --gzip
echo "Done. Size: $(du -h "$OUT" | cut -f1)"
