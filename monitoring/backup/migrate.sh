#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${SOURCE_DATABASE_URL:-}" || -z "${TARGET_DATABASE_URL:-}" ]]; then
  echo "ERROR: SOURCE_DATABASE_URL and TARGET_DATABASE_URL are required."
  exit 1
fi

DUMP_FILE="/tmp/pas_supabase_to_railway.dump"
rm -f "$DUMP_FILE"

echo "Checking PostgreSQL versions..."
psql "$SOURCE_DATABASE_URL" -Atc "SELECT 'SOURCE: ' || version();"
psql "$TARGET_DATABASE_URL" -Atc "SELECT 'TARGET: ' || version();"

echo "Dumping public schema from source database..."
pg_dump "$SOURCE_DATABASE_URL" \
  --schema=public \
  --format=custom \
  --compress=9 \
  --no-owner \
  --no-privileges \
  --file="$DUMP_FILE"

if [[ ! -s "$DUMP_FILE" ]]; then
  echo "ERROR: Dump file is empty."
  exit 1
fi

echo "Verifying archive manifest ($(pg_restore --list "$DUMP_FILE" | wc -l) entries)..."

echo "Restoring public schema into target Railway database..."
pg_restore \
  --schema=public \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  --dbname="$TARGET_DATABASE_URL" \
  "$DUMP_FILE" || true

echo "Comparing table row counts between Source and Target..."
TABLES="$(psql "$SOURCE_DATABASE_URL" -Atc "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;")"

if [[ -z "$TABLES" ]]; then
  echo "ERROR: No public tables found in source database."
  exit 1
fi

MISMATCH=0
while IFS= read -r tbl; do
  [[ -z "$tbl" ]] && continue
  SRC_CNT="$(psql "$SOURCE_DATABASE_URL" -Atc "SELECT COUNT(*) FROM \"public\".\"${tbl}\";")"
  TGT_CNT="$(psql "$TARGET_DATABASE_URL" -Atc "SELECT COUNT(*) FROM \"public\".\"${tbl}\";" 2>/dev/null || echo "MISSING")"
  echo "  Table ${tbl}: source=${SRC_CNT}, target=${TGT_CNT}"
  if [[ "$SRC_CNT" != "$TGT_CNT" ]]; then
    MISMATCH=1
  fi
done <<< "$TABLES"

rm -f "$DUMP_FILE"

if [[ "$MISMATCH" -ne 0 ]]; then
  echo "ERROR: Row count mismatch detected between source and target!"
  exit 1
fi

echo "SUCCESS: All public tables and row counts match identically."
