#!/usr/bin/env bash
# SBDMA-LIMS weekly self-export (DEC-23). Runs on the owner's computer.
# - Reads the connection string from env SBDMA_DB_URL (never stored in the repo).
# - Writes a custom-format dump + SHA-256 + manifest line to a LOCAL folder.
# - Never deletes older backups (no deletion without authorization).
# - Demo data only: DEC-23 covers synthetic data.
set -euo pipefail

if [[ -z "${SBDMA_DB_URL:-}" ]]; then
  echo "ERROR: set SBDMA_DB_URL (Session pooler string from Supabase dashboard > Connect)." >&2
  exit 2
fi
if ! command -v pg_dump >/dev/null 2>&1; then
  echo "ERROR: pg_dump not found. Install PostgreSQL client tools (free)." >&2
  exit 2
fi

BACKUP_DIR="${SBDMA_BACKUP_DIR:-$HOME/SBDMA-backups}"
mkdir -p "$BACKUP_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$BACKUP_DIR/sbdma-lims-$STAMP.dump"
TMP="$FILE.partial"

# Dump; on failure remove the partial file and report without echoing the URL.
if ! pg_dump --format=custom --no-owner --no-privileges --file="$TMP" "$SBDMA_DB_URL" 2>/dev/null; then
  rm -f "$TMP"
  echo "ERROR: pg_dump failed (check the connection string and network)." >&2
  exit 1
fi
mv "$TMP" "$FILE"

if command -v sha256sum >/dev/null 2>&1; then
  HASH="$(sha256sum "$FILE" | cut -d' ' -f1)"
else
  HASH="$(shasum -a 256 "$FILE" | cut -d' ' -f1)"
fi
SIZE="$(wc -c < "$FILE" | tr -d ' ')"
echo "$STAMP $(basename "$FILE") $SIZE $HASH" >> "$BACKUP_DIR/manifest.txt"
echo "OK: $FILE ($SIZE bytes, sha256 $HASH)"
