#!/usr/bin/env bash
# VDS verification with temporary synthetic databases only.
# The existing API, its database, and Historical Archive stay untouched.
set -euo pipefail
umask 077
[[ $(id -u) = 0 ]] || { echo 'Run as root'; exit 1; }
src=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
for cmd in psql pg_dump pg_restore createdb dropdb openssl curl runuser node systemctl; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }
done
[[ -f /opt/korovin-stage/app/node_modules/pg/package.json ]] || { echo 'Staging runtime dependencies missing'; exit 1; }
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
systemctl is-active --quiet korovin-stage-backup.timer
systemctl is-active --quiet korovin-stage-deletion.service
echo '=== VDS API and services ==='
curl -fsS --max-time 5 http://127.0.0.1:4203/health; echo
curl -fsS --max-time 5 http://127.0.0.1:4203/ready; echo
config=$(curl -fsS --max-time 5 http://127.0.0.1:4203/config)
echo "$config"
[[ "$config" = '{"legal":null,"available":false}' ]] || { echo 'Expected disabled legal gate'; exit 1; }
[[ $(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:4203/session) = 503 ]]
echo 'Legal gate: HTTP 503 without profile creation'
sql() { runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d "$1" -c "$2"; }
counts() {
  sql "$1" "SELECT 'players=' || count(*) FROM korovin_players
  UNION ALL SELECT 'sessions=' || count(*) FROM korovin_sessions
  UNION ALL SELECT 'receipts=' || count(*) FROM korovin_receipts
  UNION ALL SELECT 'legal=' || count(*) FROM korovin_legal
  UNION ALL SELECT 'alerts=' || count(*) FROM korovin_content_alerts
  UNION ALL SELECT 'processed=' || count(*) FROM korovin_processed_orders
  UNION ALL SELECT 'orders=' || count(*) FROM korovin_orders
  UNION ALL SELECT 'ad_attempts=' || count(*) FROM korovin_ad_attempts ORDER BY 1"
}
# Always require the updated runtime release, not a stale source checkout.
[[ -f /opt/korovin-stage/app/RELEASE_COMMIT ]]
[[ $(cat /opt/korovin-stage/app/RELEASE_COMMIT) = "$(git -C "$src" rev-parse HEAD)" ]] || { echo 'Runtime/source release mismatch'; exit 1; }
before=$(counts korovin_stage)
echo "$before"
[[ $(grep -c '=0$' <<<"$before") = 8 ]] || { echo 'Stage not empty; stop and replan without copying user data'; exit 1; }
backup=$(find /var/backups/korovin-stage -maxdepth 1 -type f -name 'korovin-stage-*.dump' -print | sort | tail -n 1)
[[ -n "$backup" && -s "$backup" ]] || { echo 'No stage backup found'; exit 1; }
pg_restore --list "$backup" >/dev/null
echo '=== Existing backup ==='
stat -c '%n (%s bytes)' "$backup"
# The integration test requires exact fixed disposable CI names; never reuse an existing object.
collisions=$(sql postgres "SELECT datname FROM pg_database WHERE datname IN ('korovin_ci','korovin_ci_restore','korovin_ci_stagecopy') UNION ALL SELECT rolname FROM pg_roles WHERE rolname='korovin_ci_app'")
[[ -z "$collisions" ]] || { printf 'Temporary names already in use; no changes made:\n%s\n' "$collisions"; exit 1; }
temp=$(mktemp -d /var/tmp/korovin-vds-probe.XXXXXX)
role_created=false
ci_created=false
restore_created=false
copy_created=false
cleanup() {
  local code=$?
  trap - EXIT
  if [[ $copy_created = true ]]; then runuser -u postgres -- dropdb --if-exists korovin_ci_stagecopy || code=1; fi
  if [[ $restore_created = true ]]; then runuser -u postgres -- dropdb --if-exists korovin_ci_restore || code=1; fi
  if [[ $ci_created = true ]]; then runuser -u postgres -- dropdb --if-exists korovin_ci || code=1; fi
  if [[ $role_created = true ]]; then runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -d postgres -c 'DROP ROLE korovin_ci_app' || code=1; fi
  rm -rf -- "$temp"
  echo 'Temporary probe cleanup complete (see errors above, if any).'
  echo "Stage: $(systemctl is-active korovin-stage.service || true)"
  echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
  if [[ $code = 0 ]]; then echo 'VDS STAGE VERIFICATION PASSED'; else echo 'VDS STAGE VERIFICATION FAILED'; fi
  exit "$code"
}
trap cleanup EXIT
password=$(openssl rand -hex 32)
runuser -u postgres -- psql -X -q -v ON_ERROR_STOP=1 -d postgres <<SQL
CREATE ROLE korovin_ci_app LOGIN PASSWORD '$password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 12;
SQL
role_created=true
runuser -u postgres -- createdb --owner=korovin_ci_app korovin_ci
ci_created=true
runuser -u postgres -- createdb --owner=korovin_ci_app korovin_ci_restore
restore_created=true
runuser -u postgres -- createdb --owner=korovin_ci_app korovin_ci_stagecopy
copy_created=true
sql postgres 'REVOKE CONNECT ON DATABASE korovin_ci, korovin_ci_restore, korovin_ci_stagecopy FROM PUBLIC'
echo '=== Restore real stage backup into a disposable database ==='
runuser -u postgres -- pg_restore --role=korovin_ci_app --no-owner --no-acl --exit-on-error -d korovin_ci_stagecopy <"$backup"
[[ "$(counts korovin_ci_stagecopy)" = "$before" ]]
echo 'Actual stage backup restored; counts match all eight tables.'
echo '=== Synthetic concurrent operations on VDS PostgreSQL ==='
# Copy test code to disposable directory; reuse installed read-only runtime deps.
cp -a "$src/server" "$src/src" "$temp/"
mkdir "$temp/scripts"
cp "$src/scripts/postgres-integration.mjs" "$temp/scripts/"
ln -s /opt/korovin-stage/app/node_modules "$temp/node_modules"
printf 'export KOROVIN_TEST_JOURNAL_SOCKET=/run/korovin-stage-deletion/journal.sock\nexport KOROVIN_TEST_DATABASE_URL=postgresql://korovin_ci_app:%s@127.0.0.1:5432/korovin_ci\n' "$password" >"$temp/test.env"
printf 'export KOROVIN_TEST_DATABASE_URL=postgresql://korovin_ci_app:%s@127.0.0.1:5432/korovin_ci_restore\n' "$password" >"$temp/restore.env"
unset password
chown -R -h korovin-stage:korovin-stage "$temp"
chmod 0700 "$temp"
chmod 0600 "$temp/test.env" "$temp/restore.env"
runuser -u korovin-stage -- nice -n 10 bash -c 'source "$1"; exec /usr/bin/node "$2"' _ "$temp/test.env" "$temp/scripts/postgres-integration.mjs"
echo '=== Restore synthetic operations and verify persisted data ==='
snapshot=$(date -u +%Y%m%dT%H%M%SZ)
runuser -u postgres -- pg_dump --format=custom --no-owner --no-acl --dbname=korovin_ci >"$temp/synthetic.dump"
test -s "$temp/synthetic.dump"
runuser -u postgres -- pg_restore --role=korovin_ci_app --no-owner --no-acl --exit-on-error -d korovin_ci_restore <"$temp/synthetic.dump"
runuser -u korovin-stage -- nice -n 10 bash -c 'source "$1"; exec /usr/bin/node "$2" --verify-restore' _ "$temp/restore.env" "$temp/scripts/postgres-integration.mjs"
echo '=== Verify deletion and retention through the real PostgreSQL integration API ==='
runuser -u korovin-stage -- nice -n 10 bash -c 'source "$1"; exec /usr/bin/node "$2" --verify-deletion' _ "$temp/test.env" "$temp/scripts/postgres-integration.mjs"
echo '=== Reconcile the pre-deletion restored copy against independent S3 markers ==='
bash "$src/ops/reconcile-stage-restore.sh" --confirmed-disposable korovin_ci_restore "$snapshot"
runuser -u korovin-stage -- nice -n 10 bash -c 'source "$1"; exec /usr/bin/node "$2" --verify-reconciled' _ "$temp/restore.env" "$temp/scripts/postgres-integration.mjs"
bash "$src/ops/reconcile-stage-restore.sh" --confirmed-disposable korovin_ci_restore "$snapshot"
runuser -u korovin-stage -- nice -n 10 bash -c 'source "$1"; exec /usr/bin/node "$2" --verify-reentry' _ "$temp/restore.env" "$temp/scripts/postgres-integration.mjs" 
echo '=== Exercise the installed backup rotation in a disposable directory ==='
bash /usr/local/lib/korovin-stage/backup.sh --self-test-rotation
systemctl is-active --quiet korovin-stage-backup.timer
systemctl show korovin-stage-backup.service -p Result -p ExecMainStatus --no-pager
systemctl list-timers korovin-stage-backup.timer --all --no-pager
[[ "$(counts korovin_stage)" = "$before" ]]
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
echo 'Stage DB counts unchanged. Both application services active.'
