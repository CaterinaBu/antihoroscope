#!/usr/bin/env bash
# One-time migration from the legacy community-message config to app-only
# notifications. Does not alter community, VK cabinet, real data or other apps.
set -euo pipefail
umask 077
[[ $(id -u) = 0 && ${1:-} = --confirmed-app-notifications && $# = 1 ]]
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
cfg=/etc/korovin-stage/api.env
require_private_file "$cfg"
[[ $(cat /opt/korovin-stage/app/RELEASE_COMMIT) = 4602f92a55710f5174bfbc7a76c146209310154f ]] || { echo "One-time migration requires deployed release 4602f92; inspect current release first"; exit 1; }
for f in DB_EXPECTED_NAME=korovin_stage DB_EXPECTED_ROLE=korovin_stage_app VK_APP_ID=54305603 LEGAL_ENABLED=true VK_STAGE_ACCESS=integration-test REMINDERS_ENABLED=true NOTIFICATION_SETTINGS=true; do grep -Fxq "$f" "$cfg"; done
grep -Eq '^VK_SERVICE_TOKEN=[A-Za-z0-9_.-]{16,512}$' "$cfg"
grep -Eq '^VK_INTEGRATION_TEST_USER_ID=[1-9][0-9]{0,18}$' "$cfg"
grep -Eq '^CONTENT_ALERTS_ENABLED=(true|false)$' "$cfg"
systemctl is-active --quiet korovin-stage.service
systemctl is-active --quiet historical-archive.service
# Remove the mistakenly requested token without printing it, and stop the
# legacy alert sender before preparing the new release. Leave it disabled if
# the rollout fails. No new token or ID entry needed.
tmp=$(mktemp /etc/korovin-stage/.notification-fix.XXXXXX)
trap 'rm -f -- "$tmp"' EXIT
sed -e 's/^CONTENT_ALERTS_ENABLED=true$/CONTENT_ALERTS_ENABLED=false/' -e '/^VK_ADMIN_MESSAGE_TOKEN=/d' "$cfg" > "$tmp"
chmod 0600 "$tmp"
mv -- "$tmp" "$cfg"
systemctl restart korovin-stage.service
ready=false
for i in {1..25}; do
 if curl --noproxy '*' -fsS --max-time 3 http://127.0.0.1:4203/ready >/dev/null 2>&1; then ready=true; break; fi
 sleep 1
done
[[ $ready = true ]]
echo 'Legacy community-message sender disabled; reusing existing application service key.'
bash "$src/update-stage.sh" --confirmed-integrations-stage-update
bash "$src/enable-stage-integrations.sh" --confirmed-test-alert
echo 'APP NOTIFICATION MIGRATION PASSED'
