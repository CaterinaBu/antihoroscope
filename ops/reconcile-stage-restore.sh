#!/usr/bin/env bash
# Never apply this command to a live database. Restore must remain disconnected
# from all application traffic until reconciliation and operator review.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && $# = 3 && $1 = --confirmed-disposable && $3 =~ ^[0-9]{8}T[0-9]{6}Z$ ]] || { echo 'Root, disposable DB and UTC snapshot timestamp required'; exit 1; }
grep -Fxq LEGAL_ENABLED=false /etc/korovin-stage/api.env
db=$2
case "$db" in
 korovin_ci_restore) owner=korovin_ci_app;;
 korovin_stage_recovery) owner=korovin_stage_recovery_app;;
 *) echo 'Refusing non-disposable database'; exit 1;;
esac
stamp=$3
epoch=$(date -u -d "${stamp:0:4}-${stamp:4:2}-${stamp:6:2} ${stamp:9:2}:${stamp:11:2}:${stamp:13:2} UTC" +%s)
now=$(date -u +%s)
[[ $epoch -le $now && $epoch -ge $((now-7*86400)) ]] || { echo 'Snapshot outside permitted seven-day recovery window; manual investigation required'; exit 1; }
sql() { runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d "$db" -c "$1"; }
[[ $(sql "SELECT current_database() || ':' || pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()") = "$db:$owner" ]]
[[ $(sql "SELECT count(*) FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()") = 0 ]]
[[ $(sql "SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='korovin_players' AND column_name='profile_generation' AND data_type='uuid' AND is_nullable='NO'") = 1 ]] || { echo 'Snapshot predates generation journal schema; do not migrate a populated copy blindly'; exit 1; }
work=$(mktemp -d /var/tmp/korovin-reconcile.XXXXXX)
trap 'rm -rf -- "$work"' EXIT
# A missing sentinel, unavailable S3 or malformed list prevents ANY SQL change.
bash "$src/journal-remote.sh" export >"$work/digests"
while IFS= read -r digest; do [[ $digest =~ ^[a-f0-9]{64}$ ]]; done <"$work/digests"
{
 cat <<'SQL'
BEGIN;
LOCK TABLE korovin_players IN ACCESS EXCLUSIVE MODE;
CREATE TEMP TABLE confirmed_deletions(digest text PRIMARY KEY) ON COMMIT DROP;
COPY confirmed_deletions(digest) FROM STDIN;
SQL
 cat "$work/digests"
 printf '\\.\n'
 cat <<'SQL'
WITH removed AS (
 DELETE FROM korovin_players p USING confirmed_deletions d
 WHERE encode(sha256(convert_to(p.profile_generation::text,'UTF8')),'hex')=d.digest
 RETURNING 1
) SELECT 'Reconciled deleted generations: ' || count(*) FROM removed;
DO $$
BEGIN
 IF EXISTS(SELECT 1 FROM korovin_players p JOIN confirmed_deletions d
 ON encode(sha256(convert_to(p.profile_generation::text,'UTF8')),'hex')=d.digest)
 THEN RAISE EXCEPTION 'Reconciliation incomplete'; END IF;
END $$;
COMMIT;
SQL
} | runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d "$db"
echo 'DELETION RECONCILIATION PASSED (disposable DB only; do not open traffic)'
