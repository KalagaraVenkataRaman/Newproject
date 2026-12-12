#!/usr/bin/env bash
# Usage: PGHOST=... PGPORT=... PGUSER=postgres ./tests/run_tests.sh
# Creates a throwaway database, loads a Supabase stub + schema, runs RLS tests.
set -euo pipefail
cd "$(dirname "$0")/.."
DB=agrismart_test
P="psql -q -v ON_ERROR_STOP=1"
$P -d postgres -c "drop database if exists $DB" -c "create database $DB"
$P -d $DB -f tests/supabase_stub.sql
$P -d $DB -f migrations/001_initial_schema.sql 2>/dev/null
$P -d $DB -f migrations/002_seed_crops.sql
$P -d $DB -f migrations/003_report_analysis.sql
$P -d $DB -f tests/rls_test.sql | grep -E "PASSED|FAIL"
$P -d postgres -c "drop database $DB"
