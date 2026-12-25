#!/usr/bin/env bash
# First restoration rehearsal. Only the closed, empty stage and newly created
# disposable database. Never restore over stage or Archive, never print keys.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ ${1:-} = --confirmed-empty-restore && $# = 1 ]] || exit 1
load_offsite
check_stage_closed
require_private_file "$recovery_key"
require_private_file "$offsite_receipt"
[[ $(age-keygen -y "$recovery_key") = "$recipient" ]] || { echo 'Recovery key does not match'; exit 1; }
mapfile -t lines < "$offsite_receipt"
[[ ${#lines[@]} = 4 ]] || exit 1
dump=${lines[0]}
object=${lines[1]}
plain_hash=${lines[2]}
cipher_hash=${lines[3]}
[[ $dump =~ ^korovin-stage-[0-9]{8}T[0-9]{6}Z[.]dump$ && $plain_hash =~ ^[a-f0-9]{64}$ && $cipher_hash =~ ^[a-f0-9]{64}$ ]]
valid_object "$object"
db=korovin_stage_offsitecheck
role=korovin_stage_offsitecheck_app
sql() { runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d postgres -c "$1"; }
[[ -z $(sql "SELECT datname FROM pg_database WHERE datname='$db' UNION ALL SELECT rolname FROM pg_roles WHERE rolname='$role'") ]] || { echo 'Disposable names already in use'; exit 1; }
temp=$(mktemp -d "$offsite_root/.offsite-restore.XXXXXX")
created=false
role_created=false
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $created = true ]]; then runuser -u postgres -- dropdb --if-exists "$db" || rc=1; fi
 if [[ $role_created = true ]]; then sql "DROP ROLE $role" || rc=1; fi
 rm -rf -- "$temp"
 echo "Stage: $(systemctl is-active korovin-stage.service || true)"
 echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
 if [[ $success = true && $rc = 0 ]]; then echo 'OFFSITE RESTORE PASSED'; else echo 'OFFSITE RESTORE NOT COMPLETED'; fi
 exit "$rc"
}
trap cleanup EXIT
remote_cmd copyto "$target/$object" "$temp/remote.age"
[[ $(sha256sum "$temp/remote.age" | cut -d' ' -f1) = "$cipher_hash" ]]
age -d -i "$recovery_key" -o "$temp/remote.dump" "$temp/remote.age"
[[ $(sha256sum "$temp/remote.dump" | cut -d' ' -f1) = "$plain_hash" ]]
pg_restore --list "$temp/remote.dump" >/dev/null
sql "CREATE ROLE $role NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION"
role_created=true
runuser -u postgres -- createdb --owner="$role" "$db"
created=true
sql "REVOKE CONNECT ON DATABASE $db FROM PUBLIC"
runuser -u postgres -- pg_restore --role="$role" --no-owner --no-acl --exit-on-error -d "$db" < "$temp/remote.dump"
expected=$(count_stage_tables korovin_stage)
actual=$(count_stage_tables "$db")
[[ $actual = "$expected" && $(grep -c '=0$' <<<"$actual") = 8 ]]
echo 'Downloaded ciphertext verified; decrypted dump SHA-256 matches; all eight empty tables restored into disposable DB.'
check_stage_closed
success=true
