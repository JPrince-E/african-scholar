#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL environment variable is required."
  exit 1
fi

OUT_DIR="${BACKUP_OUTPUT_DIR:-monitoring/backup/out}"
mkdir -p "$OUT_DIR"

TIMESTAMP="$(date -u +%Y%m%d_%H%M%SZ)"
DUMP_FILE="${OUT_DIR}/pas_postgres_${TIMESTAMP}.dump"

echo "Starting PostgreSQL backup to ${DUMP_FILE}..."
pg_dump "$DATABASE_URL" \
  --schema=public \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --file="$DUMP_FILE"

if [[ ! -s "$DUMP_FILE" ]]; then
  echo "ERROR: Backup dump file is empty."
  exit 1
fi

echo "Verifying archive integrity with pg_restore --list..."
TABLE_COUNT="$(pg_restore --list "$DUMP_FILE" | wc -l)"
if [[ "$TABLE_COUNT" -lt 5 ]]; then
  echo "ERROR: Unexpectedly small archive manifest (${TABLE_COUNT} entries)."
  exit 1
fi
echo "Verified archive manifest (${TABLE_COUNT} entries)."

if [[ -n "${BACKUP_PASSPHRASE:-}" ]]; then
  ENC_FILE="${DUMP_FILE}.enc"
  echo "Encrypting backup archive with AES-256-CBC (PBKDF2)..."
  openssl enc -aes-256-cbc -pbkdf2 -iter 100000 -salt \
    -in "$DUMP_FILE" \
    -out "$ENC_FILE" \
    -pass env:BACKUP_PASSPHRASE
  rm -f "$DUMP_FILE"
  echo "Verifying encrypted backup decrypts and restores cleanly..."
  DECRYPTED_ENTRIES="$(openssl enc -d -aes-256-cbc -pbkdf2 -iter 100000 -in "$ENC_FILE" -pass env:BACKUP_PASSPHRASE | pg_restore --list | wc -l)"
  if [[ "$DECRYPTED_ENTRIES" -lt 5 ]]; then
    echo "ERROR: Decrypted archive verification failed (${DECRYPTED_ENTRIES} entries)."
    exit 1
  fi
  echo "Encrypted backup verified & ready: ${ENC_FILE} ($(wc -c < "$ENC_FILE") bytes, ${DECRYPTED_ENTRIES} entries)"
else
  echo "WARNING: BACKUP_PASSPHRASE not set; keeping unencrypted dump ${DUMP_FILE} ($(wc -c < "$DUMP_FILE") bytes)."
fi
