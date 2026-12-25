#!/usr/bin/env bash
# Update only the empty isolated Korovin HTTPS stage; leave other apps, nginx,
# settings, real VK secrets and production Git branch alone.
set -euo pipefail
umask 077
[[ $(id -u) = 0 && ${1:-} = --confirmed-empty-stage-update ]] || { echo 'Root + explicit empty stage update confirmation required'; exit 1; }
src=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
commit=$(git -C "$src" rev-parse HEAD)
domain=korovin.83-222-25-70.sslip.io
origin=https://$domain
base=/opt/korovin-stage
app=$base/app
web=/var/www/korovin-stage/antihoroscope
env=/etc/korovin-stage/api.env
backup=/usr/local/lib/korovin-stage/backup.sh
rollback="$base/rollback-${commit:0:12}"
for cmd in git node npm runuser curl pg_dump pg_restore psql systemctl flock; do command -v "$cmd" >/dev/null; done
[[ $(git -C "$src" remote get-url origin) = https://github.com/CaterinaBu/antihoroscope.git ]]
[[ -z $(git -C "$src" status --porcelain --untracked-files=no) ]]
[[ -d "$app" && ! -L "$app" && -d "$web" && ! -L "$web" && -f "$backup" && ! -L "$backup" && -f "$env" && ! -L "$env" ]]
[[ ! -e "$rollback" && ! -L "$rollback" ]] || { echo 'Update rollback directory already exists; inspect first'; exit 1; }
[[ $(stat -c '%u:%a' "$env") = 0:600 ]] || { echo 'Unsafe stage env permissions'; exit 1; }
for flag in DB_EXPECTED_NAME=korovin_stage DB_EXPECTED_ROLE=korovin_stage_app HOST=127.0.0.1 PORT=4203 "APP_ORIGINS=$origin" LEGAL_ENABLED=false PAYMENT_MODE=off BANNER_ENABLED=false NOTIFICATION_SETTINGS=false REMINDERS_ENABLED=false CONTENT_ALERTS_ENABLED=false; do
  grep -Fxq "$flag" "$env" || { echo "Unexpected stage setting: $flag"; exit 1; }
done
for svc in historical-archive.service korovin-stage.service korovin-stage-backup.timer nginx.service; do systemctl is-active --quiet "$svc"; done
[[ $(awk '/^MemAvailable:/ {print int($2/1024)}' /proc/meminfo) -ge 512 ]] || { echo 'Available RAM below 512 MiB'; exit 1; }
for path in /var/tmp "$base" "$web" /var/backups/korovin-stage; do
  [[ $(df -Pk "$path" | awk 'END{print $4}') -ge 1048576 ]] || { echo "Free space below 1 GiB: $path"; exit 1; }
done
curlstage() { curl --noproxy '*' --ipv4 --max-time 8 "$@"; }
[[ "$(curlstage -fsS "$origin/api/config")" = '{"legal":null,"available":false}' ]]
sql() { runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d korovin_stage -c "$1"; }
[[ $(sql "SELECT current_database() || ':' || pg_get_userbyid(datdba) FROM pg_database WHERE datname=current_database()") = korovin_stage:korovin_stage_app ]]
[[ $(sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'") =~ ^[78]$ ]]
empty() {
  # Enumerate only the dedicated schema; refuse unrecognized tables or any rows.
  local table
  while read -r table; do
    [[ $table =~ ^korovin_(players|sessions|receipts|legal|content_alerts|orders|ad_attempts|processed_orders)$ ]] || return 1
    [[ $(sql "SELECT count(*) FROM public.$table") = 0 ]] || return 1
  done < <(sql "SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name")
  [[ $(sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'") =~ ^[78]$ ]]
}
empty || { echo 'Stage not empty; must replan without changing data'; exit 1; }
echo "=== Prepare release $commit ==="
work=$(mktemp -d /var/tmp/korovin-stage-update.XXXXXX)
app_moved=false
web_moved=false
backup_changed=false
stopped=false
success=false
cleanup() {
  local rc=$?
  trap - EXIT
  if [[ $success != true && $stopped = true ]]; then
    set +e
    echo 'Update failed; restoring only previous Korovin application files.'
    systemctl stop korovin-stage.service
    if [[ $app_moved = true ]]; then
      if [[ -e "$app" ]]; then mv -- "$app" "$rollback/failed-app" || rc=1; fi
      mv -- "$rollback/app" "$app" || rc=1
    fi
    if [[ $web_moved = true ]]; then
      if [[ -e "$web" ]]; then mv -- "$web" "$rollback/failed-web" || rc=1; fi
      mv -- "$rollback/web" "$web" || rc=1
    fi
    if [[ $backup_changed = true ]]; then install -m 0755 "$rollback/backup.sh" "$backup" || rc=1; fi
    systemctl start korovin-stage.service || rc=1
    echo 'Only additive migration may remain; empty DB not overwritten. Pre-update dump retained.'
  fi
  rm -rf -- "$work"
  echo "Stage: $(systemctl is-active korovin-stage.service || true)"
  echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
  if [[ $success = true && $rc = 0 ]]; then echo 'STAGE UPDATE PASSED'; else echo 'STAGE UPDATE NOT COMPLETED; do not rerun blindly'; fi
  exit "$rc"
}
trap cleanup EXIT
git -C "$src" archive HEAD | tar -xf - -C "$work"
chown -R korovin-stage:korovin-stage "$work"
chmod 0700 "$work"
runuser -u korovin-stage -- nice -n 10 bash -c 'cd "$1" && npm ci --ignore-scripts --no-audit --no-fund --cache "$1/.npm-cache" && VITE_API_URL=/api VITE_LOCAL_PREVIEW=false npm run build && npm prune --omit=dev --ignore-scripts --no-audit --no-fund --cache "$1/.npm-cache"' _ "$work"
test -s "$work/dist/index.html"
grep -Fq '/antihoroscope/assets/' "$work/dist/index.html"
# Keep all rollback material out of nginx's served tree.
install -d -m 0700 "$rollback"
install -d -m 0750 -o root -g korovin-stage "$rollback/new-app"
cp -a "$work/server" "$work/src" "$work/content" "$work/package.json" "$work/package-lock.json" "$work/node_modules" "$rollback/new-app/"
printf '%s\n' "$commit" > "$rollback/new-app/RELEASE_COMMIT"
chown -R root:korovin-stage "$rollback/new-app"
chmod -R g+rX,g-w,o-rwx "$rollback/new-app"
install -d -m 0755 "$rollback/new-web"
cp -a "$work/dist/." "$rollback/new-web/"
chown -R root:root "$rollback/new-web"
chmod -R a+rX,go-w "$rollback/new-web"
cp -p "$backup" "$rollback/backup.sh"
# Preserve the old (empty) schema using a verified dump before migration.
empty
runuser -u postgres -- pg_dump --format=custom --no-owner --no-acl --dbname=korovin_stage > "$rollback/pre-update.dump"
test -s "$rollback/pre-update.dump"
pg_restore --list "$rollback/pre-update.dump" >/dev/null
echo 'Pre-update dump verified. Empty stage, legal gate closed.'
# Stop/restart this one service only; nginx and Archive remain untouched.
stopped=true
systemctl stop korovin-stage.service
mv -- "$app" "$rollback/app"
app_moved=true
mv -- "$rollback/new-app" "$app"
mv -- "$web" "$rollback/web"
web_moved=true
mv -- "$rollback/new-web" "$web"
backup_changed=true
install -m 0755 "$src/ops/backup.sh" "$backup"
systemctl start korovin-stage.service
ready=false
for i in {1..25}; do
  if curlstage -fsS http://127.0.0.1:4203/ready >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
[[ $ready = true ]] || { echo 'Updated stage readiness failed'; exit 1; }
[[ $(sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'") = 8 ]]
empty
[[ "$(curlstage -fsS "$origin/api/config")" = '{"legal":null,"available":false}' ]]
[[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H "Origin: $origin" -H 'Content-Type: application/json' -d '{}' "$origin/api/session") = 503 ]]
[[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H "Origin: $origin" -H 'Content-Type: application/json' -d '{}' "$origin/api/profile/delete") = 503 ]]
[[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H 'Origin: https://example.invalid' -H 'Content-Type: application/json' -d '{}' "$origin/api/session") = 403 ]]
# Check that HTTPS actually serves the newly built HTML, not the prior bundle.
cmp -s "$web/index.html" <(curlstage -fsS "$origin/antihoroscope/")
bash "$backup" --self-test-rotation
systemctl start korovin-stage-backup.service
systemctl is-active --quiet korovin-stage-backup.timer
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
echo "Release: $(cat "$app/RELEASE_COMMIT")"
echo 'Eight empty tables; new frontend; legal and external-origin gates closed; backup service completed.'
success=true
