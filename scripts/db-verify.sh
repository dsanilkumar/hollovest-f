#!/bin/sh
# Verifies the SQL schema on a real PostgreSQL server. This does NOT test the application against PostgreSQL.
# Needs psql, createdb, dropdb and permission to create a database (PG* environment variables apply).
set -eu
cd "$(dirname "$0")/.."
DB=hc_verify_$$
createdb "$DB"
trap 'dropdb "$DB"; rm -f "/tmp/$DB.dump"' EXIT
run() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
run -f database/schema.sql
run -f "${1:-database/seed.sql}"
echo "PASS schema and data load"
run -f database/verify.sql
echo "PASS create, read, update, delete and constraints"
count() { psql -X -Atq -d "$1" -c 'select count(*) from leads'; }
before=$(count "$DB")
pg_dump -Fc -f "/tmp/$DB.dump" "$DB"
run -c 'drop schema public cascade; create schema public'
pg_restore -d "$DB" "/tmp/$DB.dump"
[ "$(count "$DB")" = "$before" ] && echo "PASS dump and restore ($before leads)"
