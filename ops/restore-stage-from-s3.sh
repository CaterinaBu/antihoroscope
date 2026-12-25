#!/usr/bin/env bash
# Recovery rehearsal/incident preparation only: restore an authenticated age
# dump into a NEW isolated database, reconcile the independent journal, revoke
# old sessions. Never overwrite stage or Archive; never open application traffic.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && $# = 2 && $1 = --confirmed-disposable-recovery ]] || exit 1
object=$2
valid_object "$object"
stamp=${object#korovin-stage-}; stamp=${stamp:0:16}
epoch=$(date -u -d "${stamp:0:4}-${stamp:4:2}-${stamp:6:2} ${stamp:9:2}:${stamp:11:2}:${stamp:13:2} UTC" +%s)
now=$(date -u +%s)
[[ $epoch -le $now && $epoch -ge $((now-7*86400)) ]] || { echo 'Snapshot outside seven-day recovery window; stop'; exit 1; }
grep -Fxq LEGAL_ENABLED=false /etc/korovin-stage/api.env
if systemctl is-active --quiet korovin-stage.service; then
 [[ "$(curl --noproxy '*' -fsS --max-time 5 http://127.0.0.1:4203/config)" = '{"legal":null,"available":false}' ]]
fi
load_offsite
require_private_file "$recovery_key"
[[ $(age-keygen -y "$recovery_key") = "$recipient" ]]
db=korovin_stage_recovery
role=korovin_stage_recovery_app
sql() { runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d postgres -c "$1"; }
[[ -z $(sql "SELECT datname FROM pg_database WHERE datname='$db' UNION ALL SELECT rolname FROM pg_roles WHERE rolname='$role'") ]] || { echo 'Disposable recovery names already exist; stop'; exit 1; }
work=$(mktemp -d "$offsite_root/.recovery.XXXXXX")
role_created=false
db_created=false
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $success != true ]]; then
  if [[ $db_created = true ]]; then runuser -u postgres -- dropdb --if-exists "$db" || rc=1; fi
  if [[ $role_created = true ]]; then sql "DROP ROLE $role" || rc=1; fi
 fi
 rm -rf -- "$work"
 if [[ $success = true && $rc = 0 ]]; then echo 'DISPOSABLE RECOVERY PASSED; no service switched. Securely remove temporary recovery key after review.'; else echo 'RECOVERY NOT COMPLETED; do not open traffic'; fi
 exit "$rc"
}
trap cleanup EXIT
# Provenance is the dedicated private bucket. Age verifies ciphertext integrity
# on decryption. If the local upload receipt corresponds, verify both hashes.
remote_cmd copyto "$target/$object" "$work/remote.age"
if [[ -f "$offsite_receipt" ]] && [[ $(sed -n '2p' "$offsite_receipt") = "$object" ]]; then
 require_private_file "$offsite_receipt"
 [[ $(sha256sum "$work/remote.age" | cut -d' ' -f1) = "$(sed -n '4p' "$offsite_receipt")" ]]
fi
age -d -i "$recovery_key" -o "$work/remote.dump" "$work/remote.age"
if [[ -f "$offsite_receipt" ]] && [[ $(sed -n '2p' "$offsite_receipt") = "$object" ]]; then
 [[ $(sha256sum "$work/remote.dump" | cut -d' ' -f1) = "$(sed -n '3p' "$offsite_receipt")" ]]
fi
pg_restore --list "$work/remote.dump" >/dev/null
sql "CREATE ROLE $role NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION"
role_created=true
runuser -u postgres -- createdb --owner="$role" "$db"
db_created=true
sql "REVOKE CONNECT ON DATABASE $db FROM PUBLIC"
runuser -u postgres -- pg_restore --role="$role" --no-owner --no-acl --exit-on-error -d "$db" <"$work/remote.dump"
[[ $(runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d "$db" -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'") = 8 ]]
bash "$src/reconcile-stage-restore.sh" --confirmed-disposable "$db" "$stamp"
# Snapshot sessions can have been revoked after the backup. Revoke EVERY old
# session before any separately approved recovery cutover; users can re-enter.
runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -d "$db" -c 'DELETE FROM korovin_sessions'
count_stage_tables "$db"
echo 'Recovered copy remains isolated; order/credit reconciliation and cutover require separate review.'
success=true
