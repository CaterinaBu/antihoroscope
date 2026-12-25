#!/usr/bin/env bash
# Configure exclusively a new dedicated PRIVATE bucket. Keys are read silently
# from the SSH terminal, never command arguments, exported env or chat.
set +x
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && ${1:-} = --confirmed-new-private-bucket && $# = 3 ]] || { echo 'Root + confirmation + bucket + endpoint required'; exit 1; }
bucket=$2
[[ $3 = "$offsite_endpoint" ]] && valid_bucket "$bucket" || { echo 'Unexpected Beget endpoint or Korovin bucket name'; exit 1; }
for cmd in rclone age age-keygen curl psql pg_restore flock systemctl; do command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }; done
for path in "$offsite_dir" "$recovery_key"; do
 [[ ! -e "$path" && ! -L "$path" ]] || { echo "Already exists: $path; stop and inspect"; exit 1; }
done
check_stage_closed
[[ -t 0 ]] || { echo 'Run from your interactive SSH terminal'; exit 1; }
temp=$(mktemp -d /etc/korovin-stage/.offsite-setup.XXXXXX)
trap 'rm -rf -- "$temp"' EXIT
read -r -s -p 'Access Key нового бакета (ввод скрыт): ' access
printf '\n'
read -r -s -p 'Secret Key нового бакета (ввод скрыт): ' secret
printf '\n'
[[ $access =~ ^[A-Za-z0-9._-]{8,128}$ && $secret =~ ^[A-Za-z0-9+/=._-]{8,256}$ ]] || { echo 'Invalid key format; not saved'; exit 1; }
# Variables are not exported. printf is a shell builtin; credentials are never
# passed in a process argument or printed.
{
  printf '[korovin-s3]\ntype = s3\nprovider = Other\nenv_auth = false\n'
  printf 'access_key_id = %s\nsecret_access_key = %s\n' "$access" "$secret"
  printf 'region = ru1\nendpoint = %s\nacl = private\nforce_path_style = true\nno_check_bucket = true\n' "$offsite_endpoint"
} > "$temp/rclone.conf"
unset access secret
# Require a new empty bucket; no broad bucket enumeration. No creation or deletion.
env -i PATH=/usr/bin:/bin:/usr/local/bin HOME=/root \
 rclone --config "$temp/rclone.conf" --s3-no-check-bucket --contimeout 10s --timeout 60s --retries 2 --log-level ERROR \
 lsf "korovin-s3:$bucket" --max-depth 1 > "$temp/list"
[[ ! -s "$temp/list" ]] || { echo 'Bucket not empty; refuse to configure; check selected bucket'; exit 1; }
age-keygen -o "$temp/recovery.key"
age-keygen -y "$temp/recovery.key" > "$temp/recipient"
printf '%s\n' "$bucket" > "$temp/bucket"
install -d -m 0700 "$offsite_dir"
install -m 0600 "$temp/rclone.conf" "$temp/recipient" "$temp/bucket" "$offsite_dir/"
install -m 0600 "$temp/recovery.key" "$recovery_key"
load_offsite
echo 'Dedicated empty S3 bucket verified. Encryption recipient ready.'
echo "Temporary recovery key saved in $recovery_key (root-only)."
echo 'Do NOT print/paste the private key. Copy it securely off this VPS after the restore test.'
echo 'S3 CONFIGURATION PASSED; no backup timer or other application changed.'
