#!/usr/bin/env bash
# Update only isolated Korovin HTTPS stage; leave other apps, nginx,
# settings, real VK secrets and production Git branch alone. Populated mode
# permits ONLY schema-identical releases; backup uses normal seven-day rotation.
set -euo pipefail
umask 077
[[ $(id -u) = 0 && $# = 1 ]] || { echo 'Root + explicit stage confirmation required'; exit 1; }
active_integrations=false
case "$1" in
 --confirmed-empty-stage-update) populated=false; legal=false;;
 --confirmed-populated-stage-update) populated=true; legal=true;;
 --confirmed-integrations-stage-update) populated=true; legal=true; active_integrations=true;;
 *) echo 'Unknown stage confirmation'; exit 1;;
esac
src=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
commit=$(git -C "$src" rev-parse HEAD)
source "$src/ops/offsite-common.sh"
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
for flag in DB_EXPECTED_NAME=korovin_stage DB_EXPECTED_ROLE=korovin_stage_app HOST=127.0.0.1 PORT=4203 "APP_ORIGINS=$origin" "LEGAL_ENABLED=$legal"; do
  grep -Fxq "$flag" "$env" || { echo "Unexpected stage setting: $flag"; exit 1; }
done
if [[ $active_integrations = true ]]; then
  grep -Fxq VK_STAGE_ACCESS=integration-test "$env"
  grep -Eq '^PAYMENT_MODE=(off|test)$' "$env"
  grep -Eq '^CONTENT_ALERTS_ENABLED=(true|false)$' "$env"
  ! grep -q '^VK_ADMIN_MESSAGE_TOKEN=' "$env"
  # Validate both configuration and scope privately with the reviewed policy.
  node --input-type=module - "$env" "$src/server/stage-access.mjs" <<'JS'
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {stageAccess}=await import(pathToFileURL(process.argv[3]).href);
const e=Object.fromEntries(readFileSync(process.argv[2],'utf8').split(/\r?\n/).filter(x=>/^[A-Z_]+=/.test(x)).map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]));
if(e.VK_STAGE_ACCESS!=='integration-test'||stageAccess(e)!==undefined)throw Error('Invalid integration test configuration');
JS
else
  for flag in PAYMENT_MODE=off BANNER_ENABLED=false NOTIFICATION_SETTINGS=false REMINDERS_ENABLED=false CONTENT_ALERTS_ENABLED=false; do
    grep -Fxq "$flag" "$env" || { echo "Unexpected stage setting: $flag"; exit 1; }
  done
fi
for svc in historical-archive.service korovin-stage.service korovin-stage-backup.timer nginx.service; do systemctl is-active --quiet "$svc"; done
[[ $(awk '/^MemAvailable:/ {print int($2/1024)}' /proc/meminfo) -ge 512 ]] || { echo 'Available RAM below 512 MiB'; exit 1; }
for path in /var/tmp "$base" "$web" /var/backups/korovin-stage; do
  [[ $(df -Pk "$path" | awk 'END{print $4}') -ge 1048576 ]] || { echo "Free space below 1 GiB: $path"; exit 1; }
done
curlstage() { curl --noproxy '*' --ipv4 --max-time 8 "$@"; }
config_before=$(curlstage -fsS "$origin/api/config")
if [[ $populated = true ]]; then
  load_offsite
  require_private_file "$offsite_receipt"
  if [[ $active_integrations = false ]]; then grep -Fxq VK_STAGE_ACCESS=verified "$env"; fi
  grep -Fxq VK_TEST_USER_IDS= "$env"
  [[ $(systemctl show korovin-stage-backup.service -p OnSuccess --value) = korovin-stage-offsite.service ]]
  systemctl is-active --quiet korovin-stage-deletion.service
  [[ $(runuser -u korovin-stage -- curl --noproxy '*' --unix-socket /run/korovin-stage-deletion/journal.sock -sS --max-time 20 -o /dev/null -w '%{http_code}' http://localhost/ready) = 204 ]]
  [[ "$config_before" = '{"legal":{"agreement":{"url":"https://korovin.83-222-25-70.sslip.io/antihoroscope/legal/agreement-v1.pdf","version":"v1"},"privacy":{"url":"https://korovin.83-222-25-70.sslip.io/antihoroscope/legal/privacy-v1.pdf","version":"v1"}},"available":true}' ]]
  cmp -s "$app/server/001-schema.sql" "$src/server/001-schema.sql" || { echo 'Schema differs; separate migration plan required'; exit 1; }
  cmp -s "$backup" "$src/ops/backup.sh" || { echo 'Backup implementation differs; separate review required'; exit 1; }
else
  [[ "$config_before" = '{"legal":null,"available":false}' ]]
fi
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
if [[ $populated = true ]]; then
  [[ $(sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'") = 8 ]]
  [[ $(count_stage_tables korovin_stage | wc -l) = 8 ]]
else
  empty || { echo 'Stage not empty; must replan without changing data'; exit 1; }
fi
exec 8>/run/lock/korovin-stage-update.lock
flock -n 8 || { echo 'Another stage update is running'; exit 1; }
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
    if [[ $populated = true ]]; then echo 'Previous application restored; no database restore or schema change performed.'; else echo 'Only additive migration may remain; empty DB not overwritten. Pre-update dump retained.'; fi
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
# Ensure existing approved PDFs cannot silently change while real consent exists.
if [[ $populated = true ]]; then
  for doc in agreement-v1.pdf privacy-v1.pdf; do cmp -s "$web/legal/$doc" "$rollback/new-web/legal/$doc"; done
  [[ $(systemctl show korovin-stage-backup.service -p ActiveState --value) = inactive &&
     $(systemctl show korovin-stage-offsite.service -p ActiveState --value) = inactive ]] ||
     { echo 'Wait for backup tasks to finish'; exit 1; }
  # Quiesce just this API. No unmanaged copies of personal data outside normal
  # rotated backup path, no plaintext data in rollback directory.
  stopped=true
  systemctl stop korovin-stage.service
  before=$(count_stage_tables korovin_stage)
  old_object=$(sed -n '2p' "$offsite_receipt")
  old_dump=$(sed -n '1p' "$offsite_receipt")
  systemctl start korovin-stage-backup.service
  [[ $(systemctl show korovin-stage-backup.service -p Result --value) = success ]]
  complete=false
  for i in {1..90}; do
    new_dump=$(sed -n '1p' "$offsite_receipt")
    new_object=$(sed -n '2p' "$offsite_receipt")
    if [[ "$new_dump" != "$old_dump" && "$new_object" != "$old_object" ]] &&
       valid_object "$new_object" &&
       [[ "$new_dump" =~ ^korovin-stage-[0-9]{8}T[0-9]{6}Z[.]dump$ &&
          $(systemctl show korovin-stage-offsite.service -p ActiveState --value) = inactive &&
          $(systemctl show korovin-stage-offsite.service -p Result --value) = success &&
          $(systemctl show korovin-stage-offsite.service -p ExecMainStatus --value) = 0 ]]; then
      complete=true; break
    fi
    sleep 2
  done
  [[ $complete = true ]] || { echo 'Fresh encrypted backup not confirmed; abort update'; exit 1; }
  pg_restore --list "$offsite_root/$new_dump" >/dev/null
  [[ $(sha256sum "$offsite_root/$new_dump" | cut -d' ' -f1) = "$(sed -n '3p' "$offsite_receipt")" ]]
  [[ $(count_stage_tables korovin_stage) = "$before" ]]
  echo 'Fresh local and encrypted off-site backup verified, existing rows unchanged before release.'
else
  empty
  runuser -u postgres -- pg_dump --format=custom --no-owner --no-acl --dbname=korovin_stage > "$rollback/pre-update.dump"
  test -s "$rollback/pre-update.dump"
  pg_restore --list "$rollback/pre-update.dump" >/dev/null
  echo 'Pre-update dump verified. Empty stage, legal gate closed.'
  stopped=true
  systemctl stop korovin-stage.service
fi
mv -- "$app" "$rollback/app"
app_moved=true
mv -- "$rollback/new-app" "$app"
mv -- "$web" "$rollback/web"
web_moved=true
mv -- "$rollback/new-web" "$web"
if [[ $populated = false ]]; then
  backup_changed=true
  install -m 0755 "$src/ops/backup.sh" "$backup"
else
  [[ $(count_stage_tables korovin_stage) = "$before" ]]
fi
systemctl start korovin-stage.service
ready=false
for i in {1..25}; do
  if curlstage -fsS http://127.0.0.1:4203/ready >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
[[ $ready = true ]] || { echo 'Updated stage readiness failed'; exit 1; }
[[ $(sql "SELECT count(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'") = 8 ]]
[[ "$(curlstage -fsS "$origin/api/config")" = "$config_before" ]]
if [[ $populated = true ]]; then
  expected=401
  if grep -Fxq PAYMENT_MODE=off "$env"; then
    [[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H "Origin: $origin" -H 'Content-Type: application/json' -d '{}' "$origin/api/vk/payment") = 503 ]]
  else
    [[ "$(curlstage -fsS -H "Origin: $origin" -H 'Content-Type: application/x-www-form-urlencoded' -d '' "$origin/api/vk/payment")" = '{"error":{"error_code":100,"error_msg":"Invalid signature","critical":true}}' ]]
  fi
else
  empty
  expected=503
fi
[[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H "Origin: $origin" -H 'Content-Type: application/json' -d '{}' "$origin/api/session") = "$expected" ]]
[[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H "Origin: $origin" -H 'Content-Type: application/json' -d '{}' "$origin/api/profile/delete") = "$expected" ]]
[[ $(curlstage -sS -o /dev/null -w '%{http_code}' -H 'Origin: https://example.invalid' -H 'Content-Type: application/json' -d '{}' "$origin/api/session") = 403 ]]
# Check that HTTPS actually serves the newly built HTML, not the prior bundle.
cmp -s "$web/index.html" <(curlstage -fsS "$origin/antihoroscope/")
bash "$backup" --self-test-rotation
if [[ $populated = false ]]; then systemctl start korovin-stage-backup.service; fi
systemctl is-active --quiet korovin-stage-backup.timer
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
echo "Release: $(cat "$app/RELEASE_COMMIT")"
if [[ $populated = true ]]; then echo 'Populated stage preserved; legal versions unchanged, live integrations still off.'; else echo 'Eight empty tables; new frontend; legal and external-origin gates closed; backup service completed.'; fi
success=true
