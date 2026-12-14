#!/usr/bin/env bash
# 로컬 Postgres 16에 Supabase 환경(auth 스키마·anon/authenticated 역할)을 흉내 내고
# 01_schema.sql + 02_seed.sql 을 두 번씩 실행한 뒤 권한(RLS) 시나리오를 검사한다.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
B=/usr/lib/postgresql/16/bin
PGDIR=$(mktemp -d /var/tmp/nugupg.XXXX)
chown postgres "$PGDIR"
su postgres -c "$B/initdb -D $PGDIR/data -A trust >/dev/null && $B/pg_ctl -D $PGDIR/data -o '-p 5499 -k $PGDIR' -l $PGDIR/log start >/dev/null"
trap 'su postgres -c "$B/pg_ctl -D $PGDIR/data stop -m fast" >/dev/null 2>&1; rm -rf "$PGDIR"' EXIT
sleep 2
P="psql -h $PGDIR -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
$P -f "$HERE/supabase-shim.sql"
$P -f "$ROOT/supabase/01_schema.sql"; $P -f "$ROOT/supabase/01_schema.sql"
$P -f "$HERE/grants.sql"
$P -f "$ROOT/supabase/02_seed.sql"; $P -f "$ROOT/supabase/02_seed.sql"
$P -f "$HERE/rls-tests.sql"
echo "DB 테스트 통과"
