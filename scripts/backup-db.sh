#!/usr/bin/env bash
set -euo pipefail

load_env_file() {
  local env_file="$1"
  if [ ! -f "$env_file" ]; then
    return 0
  fi
  while IFS= read -r line || [ -n "$line" ]; do
    line="${line%$'\r'}"
    case "$line" in
      ''|'#'*) continue ;;
    esac
    if [[ "$line" =~ ^(export[[:space:]]+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$ ]]; then
      local key="${BASH_REMATCH[2]}"
      local val="${BASH_REMATCH[3]}"
      if [ -z "${!key+x}" ]; then
        val="${val#\"}"
        val="${val%\"}"
        val="${val#\'}"
        val="${val%\'}"
        export "$key=$val"
      fi
    fi
  done < "$env_file"
}

if [ -z "${DATABASE_BACKUP_URL:-}" ] && [ -z "${DATABASE_URL:-}" ]; then
  load_env_file ".env.local"
  load_env_file ".env"
fi

TARGET_URL="${DATABASE_BACKUP_URL:-${DATABASE_URL:-}}"
if [ -z "$TARGET_URL" ]; then
  echo "Error: DATABASE_BACKUP_URL or DATABASE_URL must be set (either in the environment or in .env.local/.env)." >&2
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1 || ! command -v pg_restore >/dev/null 2>&1; then
  echo "Error: pg_dump and pg_restore (same major version as the server or newer) must be installed and on PATH." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/coderev-${TIMESTAMP}.dump"
TOC_FILE="${DUMP_FILE}.toc"

pg_dump "$TARGET_URL" --format=custom --no-owner --no-acl --file="$DUMP_FILE"
pg_restore --list "$DUMP_FILE" > "$TOC_FILE"

if [ ! -s "$DUMP_FILE" ] || [ ! -s "$TOC_FILE" ]; then
  echo "Error: Backup verification failed; dump or TOC file is empty." >&2
  exit 1
fi

TOC_LINES="$(wc -l < "$TOC_FILE")"

if command -v gzip >/dev/null 2>&1; then
  gzip -f "$DUMP_FILE"
  FINAL_FILE="${DUMP_FILE}.gz"
else
  FINAL_FILE="$DUMP_FILE"
fi

echo "Backup completed and verified: ${FINAL_FILE} (${TOC_LINES} TOC entries, TOC saved at ${TOC_FILE})."
