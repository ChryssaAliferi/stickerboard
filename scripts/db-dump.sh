#!/usr/bin/env bash
# Dump the linked Supabase project to timestamped schema + data SQL files.
# Requires: supabase CLI logged in and linked (see README "Quick start").
# Output goes to ./backups/, which is gitignored.

set -euo pipefail

if ! command -v supabase >/dev/null 2>&1; then
    echo "supabase CLI not found. Install: brew install supabase/tap/supabase" >&2
    exit 1
fi

mkdir -p backups
ts=$(date +%Y%m%d-%H%M%S)
schema_file="backups/schema-${ts}.sql"
data_file="backups/data-${ts}.sql"

echo "Dumping schema → ${schema_file}"
supabase db dump --linked >"${schema_file}"

echo "Dumping data → ${data_file}"
supabase db dump --linked --data-only >"${data_file}"

echo "Done."
echo "  ${schema_file} ($(wc -l <"${schema_file}" | tr -d ' ') lines)"
echo "  ${data_file} ($(wc -l <"${data_file}" | tr -d ' ') lines)"
