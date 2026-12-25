#!/usr/bin/env bash
# Bounded load on a short-lived, low-priority isolated test service+DB.
# No use of the real app key, S3 or production/staging player database.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && $# = 1 && $1 = --confirmed-bounded-load ]] || exit 1
check_stage_closed
[[ $(awk '/^MemAvailable:/ {print $2}' /proc/meminfo) -ge 786432 ]] || { echo 'Insufficient available RAM (768 MiB); stop'; exit 1; }
[[ $(df -Pk /opt/korovin-stage | awk 'END {print $4}') -ge 1048576 ]]
db=korovin_ci_load
role=korovin_ci_load_app
sql(){ runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d postgres -c "$1"; }
collisions=$(sql "SELECT datname FROM pg_database WHERE datname='$db' UNION ALL SELECT rolname FROM pg_roles WHERE rolname='$role'")
[[ -z "$collisions" ]] || { echo 'Existing disposable names; stop'; exit 1; }
before=$(count_stage_tables korovin_stage)
work=$(mktemp -d /opt/korovin-stage/load-probe.XXXXXX)
role_created=false
db_created=false
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $db_created = true ]]; then runuser -u postgres -- dropdb --if-exists "$db" || rc=1; fi
 if [[ $role_created = true ]]; then sql "DROP ROLE $role" || rc=1; fi
 rm -rf -- "$work"
 echo "Stage: $(systemctl is-active korovin-stage.service || true)"
 echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
 if [[ $success = true && $rc = 0 ]]; then echo 'VDS BOUNDED CAPACITY PASSED'; else echo 'VDS BOUNDED CAPACITY NOT COMPLETED'; fi
 exit "$rc"
}
trap cleanup EXIT
password=$(openssl rand -hex 32)
runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -d postgres <<SQL
CREATE ROLE $role LOGIN PASSWORD '$password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 10;
SQL
role_created=true
runuser -u postgres -- createdb --owner="$role" "$db"
db_created=true
sql "REVOKE CONNECT ON DATABASE $db FROM PUBLIC"
# Use the actual deployed source/catalog, while running a separate test API.
cp -a /opt/korovin-stage/app/server /opt/korovin-stage/app/src /opt/korovin-stage/app/content "$work/"
mkdir "$work/scripts"
cp "$src/../scripts/stage-capacity.mjs" "$work/scripts/"
ln -s /opt/korovin-stage/app/node_modules "$work/node_modules"
printf 'KOROVIN_LOAD_DATABASE_URL=postgresql://%s:%s@127.0.0.1:5432/%s\n' "$role" "$password" "$db" >"$work/load.env"
unset password
chown -R -h korovin-stage:korovin-stage "$work"
chmod 0700 "$work"
chmod 0600 "$work/load.env"
systemd-run --quiet --wait --collect --pipe --unit="korovin-ci-load-$(openssl rand -hex 4)" \
 -p User=korovin-stage -p Group=korovin-stage -p Nice=15 -p CPUQuota=40% -p MemoryMax=320M -p TasksMax=32 -p RuntimeMaxSec=120 \
 -p NoNewPrivileges=true -p ProtectHome=true -p PrivateTmp=true -p ProtectSystem=strict \
 -- /bin/bash -c 'set -a; source "$1"; set +a; exec /usr/bin/node "$2"' _ "$work/load.env" "$work/scripts/stage-capacity.mjs"
[[ $(count_stage_tables korovin_stage) = "$before" ]]
check_stage_closed
success=true
