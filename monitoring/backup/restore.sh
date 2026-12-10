#!/usr/bin/env bash
set -euo pipefail

INPUT_FILE="${1:-}"
if [[ -z "$INPUT_FILE" || ! -f "$INPUT_FILE" ]]; then
  echo "Usage: CONFIRM_RESTORE=YES TARGET_DATABASE_URL=postgres://... $0 <backup.dump|backup.dump.enc>"
  exit 1
fi

if [[ -z "${TARGET_DATABASE_URL:-}" ]]; then
  echo "ERROR: TARGET_DATABASE_URL environment variable is required."
  exit 1
fi

if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "ERROR: Refusing to overwrite target database without CONFIRM_RESTORE=YES."
  exit 1
fi

WORK_DUMP="$INPUT_FILE"
TEMP_DUMP=""

cleanup() {
  if [[ -n "$TEMP_DUMP" && -f "$TEMP_DUMP" ]]; then
    rm -f "$TEMP_DUMP"
  fi
}
trap cleanup EXIT

if [[ "$INPUT_FILE" == *.enc ]]; then
  if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
    echo "ERROR: BACKUP_PASSPHRASE is required to decrypt ${INPUT_FILE}."
    exit 1
  fi
  TEMP_DUMP="$(mktemp /tmp/pas_restore_XXXXXX.dump)"
  echo "Decrypting ${INPUT_FILE}..."
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 \
    -in "$INPUT_FILE" \
    -out "$TEMP_DUMP" \
    -pass env:BACKUP_PASSPHRASE
  WORK_DUMP="$TEMP_DUMP"
fi

echo "Validating archive before restore..."
pg_restore --list "$WORK_DUMP" > /dev/null

echo "Restoring archive into target database..."
pg_restore \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --dbname="$TARGET_DATABASE_URL" \
  "$WORK_DUMP"

echo "Restore completed successfully."
