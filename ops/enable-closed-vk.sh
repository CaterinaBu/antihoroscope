#!/usr/bin/env bash
# Only after document owner approval/publication, confirmation of RKN
# coverage and bounded capacity check. No changes to VK cabinet or main;
# actual test group URL is configured separately AFTER this succeeds.
# Verified VK access has no secondary ID allowlist; payment/integrations stay off.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && $# = 5 && $1 = --confirmed-verified-vk ]] || { echo 'Root and confirmed document versions/hashes required'; exit 1; }
av=$2; ah=$3; pv=$4; ph=$5
[[ $av =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$ && $pv =~ ^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$ && $ah =~ ^[a-f0-9]{64}$ && $ph =~ ^[a-f0-9]{64}$ ]]
load_offsite
check_stage_closed
[[ $(cat /opt/korovin-stage/app/RELEASE_COMMIT) = "$(git -C "$src/.." rev-parse HEAD)" ]] || { echo 'Deploy the reviewed release first'; exit 1; }
for unit in korovin-stage-backup.timer korovin-stage-deletion.service nginx.service; do systemctl is-active --quiet "$unit"; done
require_private_file "$offsite_receipt"
[[ $(find "$offsite_receipt" -mmin -2160 -print) = "$offsite_receipt" ]]
[[ $(systemctl show korovin-stage-offsite.service -p ActiveState --value) = inactive &&
   $(systemctl show korovin-stage-offsite.service -p Result --value) = success &&
   $(systemctl show korovin-stage-offsite.service -p ExecMainStatus --value) = 0 ]] ||
  { echo 'Wait for a successfully completed off-site backup upload before enabling VK'; exit 1; }
[[ $(runuser -u korovin-stage -- curl --noproxy '*' --unix-socket /run/korovin-stage-deletion/journal.sock -sS --max-time 20 -o /dev/null -w '%{http_code}' http://localhost/ready) = 204 ]]
[[ ! -e "$recovery_key" ]]
cfg=/etc/korovin-stage/api.env
require_private_file "$cfg"
domain=korovin.83-222-25-70.sslip.io
origin=https://$domain
for flag in VK_APP_ID=54305603 DB_EXPECTED_NAME=korovin_stage DB_EXPECTED_ROLE=korovin_stage_app "APP_ORIGINS=$origin" PAYMENT_MODE=off BANNER_ENABLED=false NOTIFICATION_SETTINGS=false REMINDERS_ENABLED=false CONTENT_ALERTS_ENABLED=false; do
 grep -Fxq "$flag" "$cfg" || { echo 'Unexpected existing stage configuration; stop'; exit 1; }
done
web=/var/www/korovin-stage/antihoroscope
aurl="$origin/antihoroscope/legal/agreement-$av.pdf"
purl="$origin/antihoroscope/legal/privacy-$pv.pdf"
vhost=/etc/nginx/sites-available/korovin-stage
link=/etc/nginx/sites-enabled/korovin-stage
[[ -f "$vhost" && ! -L "$vhost" && $(readlink -f "$link") = "$vhost" ]]
[[ $(grep -Fc "server_name $domain;" "$vhost") = 2 && $(grep -Fc 'access_log off;' "$vhost") = 2 ]]
grep -Fxq '    add_header Referrer-Policy no-referrer always;' "$vhost"
grep -Fxq '        proxy_pass http://127.0.0.1:4203/;' "$vhost"
old_timeout_count=$(grep -Fc 'proxy_read_timeout 20s;' "$vhost" || true)
new_timeout_count=$(grep -Fc 'proxy_read_timeout 50s;' "$vhost" || true)
[[ $old_timeout_count:$new_timeout_count = 1:0 || $old_timeout_count:$new_timeout_count = 0:1 ]]
work=$(mktemp -d /var/tmp/korovin-closed-vk.XXXXXX)
envtemp=
env_changed=false
nginx_changed=false
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $success != true ]]; then
  set +e
  if [[ $env_changed = true ]]; then
   install -m 0600 "$work/env.before" "$cfg"
   systemctl restart korovin-stage.service || rc=1
  fi
  if [[ $nginx_changed = true ]]; then
   install -m 0644 "$work/nginx.before" "$vhost"
   if nginx -t; then systemctl reload nginx || rc=1; else rc=1; fi
  fi
  echo 'Closed setup incomplete; own configuration rolled back. Do not rerun blindly.'
 fi
 unset secret
 if [[ -n $envtemp ]]; then rm -f -- "$envtemp"; fi
 rm -rf -- "$work"
 echo "Stage: $(systemctl is-active korovin-stage.service || true)"
 echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
 if [[ $success = true && $rc = 0 ]]; then echo 'VK TEST SERVER READY; set ONLY the test-group URL in VK'; else echo 'VK TEST SETUP NOT COMPLETED'; fi
 exit "$rc"
}
trap cleanup EXIT
for kind in agreement privacy; do
 if [[ $kind = agreement ]]; then ver=$av; hash=$ah; url=$aurl; else ver=$pv; hash=$ph; url=$purl; fi
 file="$web/legal/$kind-$ver.pdf"
 [[ -f "$file" && ! -L "$file" && $(sha256sum "$file" | cut -d' ' -f1) = "$hash" ]]
 type=$(curl --noproxy '*' -fsS --max-time 12 -o "$work/$kind.pdf" -w '%{content_type}' "$url")
 [[ $type = application/pdf* && $(sha256sum "$work/$kind.pdf" | cut -d' ' -f1) = "$hash" ]]
 [[ "$(head -c 5 "$work/$kind.pdf")" = '%PDF-' ]]
done
echo 'Both approved versioned PDFs verified HTTPS byte-for-byte.'
# No command-line arguments, environment variables, shell history or chat
# contain the real VK secret. Enter only in this SSH hidden prompt.
read -r -s -p 'VK protected application key (hidden input): ' secret </dev/tty
echo
[[ $secret =~ ^[A-Za-z0-9_-]{16,128}$ ]] || { echo 'Unexpected protected key format'; exit 1; }
cp -p "$cfg" "$work/env.before"
cp -p "$vhost" "$work/nginx.before"
if [[ $old_timeout_count = 1 ]]; then
 sed 's/proxy_read_timeout 20s;/proxy_read_timeout 50s;/' "$vhost" >"$work/nginx.new"
 nginx_changed=true
 install -m 0644 "$work/nginx.new" "$vhost"
 nginx -t
 systemctl reload nginx
fi
# Copy unrelated variables without printing them. Replace exactly the
# expected gate/secret/access-mode/version values using shell builtins.
envtemp=$(mktemp /etc/korovin-stage/.closed-vk.XXXXXX)
{
 while IFS= read -r line || [[ -n $line ]]; do
  case "${line%%=*}" in
   VK_APP_SECRET|VK_STAGE_ACCESS|VK_TEST_USER_IDS|LEGAL_ENABLED|DELETION_JOURNAL_SOCKET|AGREEMENT_URL|AGREEMENT_VERSION|PRIVACY_URL|PRIVACY_VERSION) continue;;
   *) printf '%s\n' "$line";;
  esac
 done <"$cfg"
 printf 'VK_APP_SECRET=%s\nVK_STAGE_ACCESS=verified\nVK_TEST_USER_IDS=\nLEGAL_ENABLED=true\nDELETION_JOURNAL_SOCKET=/run/korovin-stage-deletion/journal.sock\nAGREEMENT_URL=%s\nAGREEMENT_VERSION=%s\nPRIVACY_URL=%s\nPRIVACY_VERSION=%s\n' "$secret" "$aurl" "$av" "$purl" "$pv"
} >"$envtemp"
unset secret
chmod 0600 "$envtemp"
env_changed=true
mv -- "$envtemp" "$cfg"
envtemp=
systemctl restart korovin-stage.service
ready=false
for i in {1..30}; do
 if curl --noproxy '*' -fsS --max-time 3 "$origin/api/ready" >/dev/null 2>&1; then ready=true; break; fi
 sleep 1
done
[[ $ready = true ]]
env -i PATH=/usr/bin:/bin:/usr/local/bin node "$src/probe-closed-vk.mjs"
[[ $(count_stage_tables korovin_stage | grep -c '=0$') = 8 ]]
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
echo 'No profile created. No secondary VK ID list; payments, ads and notifications remain disabled.'
success=true
