#!/usr/bin/env bash
# Dedicated populated Korovin stage only. No VK cabinet edits, no nginx edits,
# no prod callback redirection, no real payment mode. Secrets via hidden TTY.
set -euo pipefail
umask 077
[[ $(id -u) = 0 && $# = 1 ]] || { echo 'Root + one confirmed test integration required'; exit 1; }
case "$1" in
 --confirmed-ad-permissions|--confirmed-test-payment|--confirmed-test-reminder|--confirmed-test-alert) ;;
 *) echo 'Unknown integration confirmation'; exit 1;;
esac
action=$1
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
cfg=/etc/korovin-stage/api.env
origin=https://korovin.83-222-25-70.sslip.io
require_private_file "$cfg"
load_offsite
require_private_file "$offsite_receipt"
[[ $(find "$offsite_receipt" -mmin -2160 -print) = "$offsite_receipt" ]]
[[ $(systemctl show korovin-stage-offsite.service -p ActiveState --value) = inactive &&
   $(systemctl show korovin-stage-offsite.service -p Result --value) = success ]]
[[ $(cat /opt/korovin-stage/app/RELEASE_COMMIT) = "$(git -C "$src/.." rev-parse HEAD)" ]]
for f in DB_EXPECTED_NAME=korovin_stage DB_EXPECTED_ROLE=korovin_stage_app "APP_ORIGINS=$origin" VK_APP_ID=54305603 LEGAL_ENABLED=true VK_TEST_USER_IDS=; do
 grep -Fxq "$f" "$cfg"
done
grep -Eq '^VK_STAGE_ACCESS=(verified|integration-test)$' "$cfg"
grep -Eq '^PAYMENT_MODE=(off|test)$' "$cfg"
for svc in korovin-stage.service korovin-stage-deletion.service korovin-stage-backup.timer historical-archive.service; do systemctl is-active --quiet "$svc"; done
exec 8>/run/lock/korovin-stage-update.lock
flock -n 8 || { echo 'Stage update in progress'; exit 1; }
config_before=$(curl --noproxy '*' -fsS --max-time 8 "$origin/api/config")
[[ "$config_before" = *'"available":true}' ]]
declare -A replacements=([VK_STAGE_ACCESS]=integration-test)
case "$action" in
 --confirmed-ad-permissions)
  replacements[BANNER_ENABLED]=true
  replacements[REWARD_MODE]=stage-bridge-test
  replacements[NOTIFICATION_SETTINGS]=true
  ;;
 --confirmed-test-payment)
  grep -Fxq PAYMENT_MODE=off "$cfg"
  echo 'Only proceed if VK test payments for this account and the dedicated stage callback have been configured.'
  read -r -p 'Numeric VK test payment user ID (not a gameplay access restriction): ' id </dev/tty
  [[ $id =~ ^[1-9][0-9]{0,18}$ ]]
  replacements[PAYMENT_MODE]=test
  replacements[PAYMENT_TEST_USER]=$id
  ;;
 --confirmed-test-reminder)
  grep -Fxq NOTIFICATION_SETTINGS=true "$cfg"
  grep -Fxq REMINDERS_ENABLED=false "$cfg"
  read -r -p 'Numeric VK user ID for test reminders only: ' id </dev/tty
  [[ $id =~ ^[1-9][0-9]{0,18}$ ]]
  read -r -s -p 'VK app service access token (hidden): ' secret </dev/tty; echo
  [[ $secret =~ ^[A-Za-z0-9_.-]{16,512}$ ]]
  replacements[REMINDERS_ENABLED]=true
  replacements[VK_INTEGRATION_TEST_USER_ID]=$id
  replacements[VK_SERVICE_TOKEN]=$secret
  unset secret
  ;;
 --confirmed-test-alert)
  grep -Fxq CONTENT_ALERTS_ENABLED=false "$cfg"
  grep -Fxq NOTIFICATION_SETTINGS=true "$cfg"
  grep -Eq '^VK_SERVICE_TOKEN=[A-Za-z0-9_.-]{16,512}$' "$cfg"
  id=$(sed -n 's/^VK_INTEGRATION_TEST_USER_ID=//p' "$cfg")
  [[ $id =~ ^[1-9][0-9]{0,18}$ ]]
  replacements[CONTENT_ALERTS_ENABLED]=true
  replacements[VK_ADMIN_USER_ID]=$id
  echo 'Using the existing application service key and designated test recipient for content notifications.'
  ;;
esac
# For user-directed tests require an existing real test profile; don't print ID.
if [[ "$action" != --confirmed-ad-permissions ]]; then
 [[ $(runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d korovin_stage -c "SELECT count(*) FROM korovin_players WHERE vk_user_id='$id'") = 1 ]] ||
   { echo 'That account has not accepted the game documents on the test stage'; exit 1; }
fi
work=$(mktemp -d /var/tmp/korovin-integration-env.XXXXXX)
new=
changed=false
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $success != true && $changed = true ]]; then
  set +e
  install -m 0600 "$work/env.before" "$cfg"
  systemctl restart korovin-stage.service || rc=1
  echo 'Only the stage configuration rolled back. No database restore performed.'
 fi
 [[ -z "$new" ]] || rm -f -- "$new"
 rm -rf -- "$work"
 unset replacements secret id
 echo "Stage: $(systemctl is-active korovin-stage.service || true)"
 echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
 if [[ $success = true && $rc = 0 ]]; then echo 'STAGE INTEGRATION CONFIG PASSED; actual VK operation still to be tested'; else echo 'STAGE INTEGRATION CONFIG NOT COMPLETED'; fi
 exit "$rc"
}
trap cleanup EXIT
cp -p "$cfg" "$work/env.before"
new=$(mktemp /etc/korovin-stage/.integration.XXXXXX)
{
 while IFS= read -r line || [[ -n "$line" ]]; do
  key=${line%%=*}
  [[ $key != VK_ADMIN_MESSAGE_TOKEN ]] || continue
  if [[ $key =~ ^[A-Z_]+$ ]] && [[ -v replacements[$key] ]]; then continue; fi
  printf '%s\n' "$line"
 done < "$cfg"
 for key in "${!replacements[@]}"; do printf '%s=%s\n' "$key" "${replacements[$key]}"; done
} > "$new"
unset replacements id
chmod 0600 "$new"
# Validate runtime policy using a private file; don't print values.
node --input-type=module - "$new" "$src/../server/stage-access.mjs" <<'JS'
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const {stageAccess}=await import(pathToFileURL(process.argv[3]).href);
const env=Object.fromEntries(readFileSync(process.argv[2],'utf8').split(/\r?\n/).filter(x=>/^[A-Z_]+=/.test(x)).map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]));
if(env.VK_STAGE_ACCESS!=='integration-test'||stageAccess(env)!==undefined)throw Error('Invalid test configuration');
JS
changed=true
mv -- "$new" "$cfg"; new=
systemctl restart korovin-stage.service
ready=false
for i in {1..25}; do
 if curl --noproxy '*' -fsS --max-time 3 "$origin/api/ready" >/dev/null 2>&1; then ready=true; break; fi
 sleep 1
done
[[ $ready = true ]]
[[ "$(curl --noproxy '*' -fsS --max-time 8 "$origin/api/config")" = "$config_before" ]]
[[ $(curl --noproxy '*' -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "$origin/api/session") = 401 ]]
[[ $(curl --noproxy '*' -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "$origin/api/ad/start") = 401 ]]
[[ $(curl --noproxy '*' -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' "$origin/api/profile/delete") = 401 ]]
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
echo 'Signed VK authentication and legal documents retained; live payments remain forbidden.'
success=true
