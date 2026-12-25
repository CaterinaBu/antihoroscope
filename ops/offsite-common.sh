#!/usr/bin/env bash
# Sourced by the dedicated Korovin off-site backup/restore commands only.
readonly offsite_dir=/etc/korovin-stage/offsite
readonly offsite_root=/var/backups/korovin-stage
readonly offsite_endpoint=https://s3.ru1.storage.beget.cloud
readonly offsite_receipt="$offsite_root/.offsite-last"
readonly recovery_key=/root/korovin-stage-recovery-key.txt
require_private_file() {
  [[ -f "$1" && ! -L "$1" && $(stat -c '%u:%a' "$1") = 0:600 ]] || { echo "Missing or unsafe private file: $1"; return 1; }
}
valid_bucket() { [[ $1 =~ ^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$ && $1 == *-korovin-backups ]]; }
valid_object() { [[ $1 =~ ^korovin-stage-[0-9]{8}T[0-9]{6}Z-[0-9a-f]{16}[.]dump[.]age$ ]]; }
load_offsite() {
  [[ $(id -u) = 0 && -d "$offsite_dir" && ! -L "$offsite_dir" && $(stat -c '%u:%a' "$offsite_dir") = 0:700 ]] || { echo 'Off-site config not ready'; return 1; }
  [[ -d "$offsite_root" && ! -L "$offsite_root" ]]
  for f in rclone.conf bucket recipient; do require_private_file "$offsite_dir/$f"; done
  bucket=$(cat "$offsite_dir/bucket")
  recipient=$(cat "$offsite_dir/recipient")
  valid_bucket "$bucket" || { echo 'Unexpected bucket'; return 1; }
  [[ $recipient =~ ^age1[0-9a-z]{58}$ ]] || { echo 'Unexpected age recipient'; return 1; }
  target="korovin-s3:$bucket/stage/dumps"
}
# Explicit config, no inherited AWS/rclone credentials, no default remote, no bucket creation.
remote_cmd() {
  env -i PATH=/usr/bin:/bin:/usr/local/bin HOME="$offsite_root" \
    rclone --config "$offsite_dir/rclone.conf" --s3-no-check-bucket \
    --contimeout 10s --timeout 60s --retries 2 --low-level-retries 3 --log-level ERROR "$@"
}
count_stage_tables() {
  runuser -u postgres -- psql -X -qAt -v ON_ERROR_STOP=1 -d "$1" -c "
    SELECT 'players=' || count(*) FROM korovin_players
    UNION ALL SELECT 'sessions=' || count(*) FROM korovin_sessions
    UNION ALL SELECT 'receipts=' || count(*) FROM korovin_receipts
    UNION ALL SELECT 'legal=' || count(*) FROM korovin_legal
    UNION ALL SELECT 'alerts=' || count(*) FROM korovin_content_alerts
    UNION ALL SELECT 'processed=' || count(*) FROM korovin_processed_orders
    UNION ALL SELECT 'orders=' || count(*) FROM korovin_orders
    UNION ALL SELECT 'ad_attempts=' || count(*) FROM korovin_ad_attempts ORDER BY 1"
}
check_stage_closed() {
  grep -Fxq LEGAL_ENABLED=false /etc/korovin-stage/api.env
  [[ "$(curl --noproxy '*' -fsS --max-time 5 http://127.0.0.1:4203/config)" = '{"legal":null,"available":false}' ]]
  [[ $(count_stage_tables korovin_stage | grep -c '=0$') = 8 ]] || { echo 'Stage not empty: stop and replan'; return 1; }
  systemctl is-active --quiet korovin-stage.service
  systemctl is-active --quiet historical-archive.service
}
