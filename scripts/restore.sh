#!/usr/bin/env bash
# Restore a gzipped mongodump archive into the database referenced by MONGO_URL + DB_NAME.
# Usage:   ./scripts/restore.sh ./backups/clinic_saas-YYYYMMDD-HHMMSS.gz
# WARNING: --drop is used. Existing collections are replaced.
# Requires: mongorestore (from mongodb-database-tools)

set -euo pipefail

if [ "${1:-}" = "" ]; then
  echo "Usage: $0 <path/to/dump.gz>" >&2
  exit 1
fi
DUMP="$1"
[ -f "$DUMP" ] || { echo "Dump not found: $DUMP" >&2; exit 1; }

HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/.." && pwd)"
if [ -f "$ROOT/backend/.env" ]; then
  export $(grep -v '^#' "$ROOT/backend/.env" | grep -E '^(MONGO_URL|DB_NAME)=' | xargs -I{} echo {})
fi

: "${MONGO_URL:?MONGO_URL is not set}"
: "${DB_NAME:?DB_NAME is not set}"

echo "Restoring $DUMP → $DB_NAME (with --drop)"
read -r -p "Proceed? [y/N] " ans
[ "$ans" = "y" ] || [ "$ans" = "Y" ] || { echo "Aborted."; exit 0; }

mongorestore --uri="$MONGO_URL" --nsInclude="${DB_NAME}.*" --gzip --archive="$DUMP" --drop
echo "Restore complete."
