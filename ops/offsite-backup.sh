#!/usr/bin/env bash
# Upload ONLY encrypted, validated Korovin stage dumps. Never use sync,
# default rclone settings, Archive credentials, broad deletes, or a private key.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $# = 0 ]] || exit 1
load_offsite
exec 9>"$offsite_root/.offsite.lock"
flock -n 9 || { echo 'Off-site backup already running'; exit 1; }
# Only a recent regular completed dump from the dedicated local backup job.
dump=$(find "$offsite_root" -maxdepth 1 -regextype posix-extended -type f -regex '.*/korovin-stage-[0-9]{8}T[0-9]{6}Z[.]dump' -mmin -2160 -printf '%f\n' | sort | tail -1)
[[ $dump =~ ^korovin-stage-([0-9]{8}T[0-9]{6}Z)[.]dump$ ]] || { echo 'No recent validated local dump (36h limit)'; exit 1; }
stamp=${BASH_REMATCH[1]}
file="$offsite_root/$dump"
[[ -s "$file" && -f "$file" && ! -L "$file" ]]
pg_restore --list "$file" >/dev/null
temp=$(mktemp -d "$offsite_root/.offsite-work.XXXXXX")
trap 'rm -rf -- "$temp"' EXIT
object="korovin-stage-$stamp-$(openssl rand -hex 8).dump.age"
valid_object "$object"
# Age public key encryption; the private key is not needed or read.
age -r "$recipient" -o "$temp/$object" "$file"
plain_hash=$(sha256sum "$file" | cut -d' ' -f1)
cipher_hash=$(sha256sum "$temp/$object" | cut -d' ' -f1)
remote_cmd copyto "$temp/$object" "$target/$object" --immutable
# Download and compare ALL bytes; independent of S3 ETag/multipart details.
remote_cmd copyto "$target/$object" "$temp/download.age"
[[ $(sha256sum "$temp/download.age" | cut -d' ' -f1) = "$cipher_hash" ]]
# Fail closed if a public anonymous client can read our encrypted object.
anon=$(curl --noproxy '*' -sS --max-time 15 -o /dev/null -w '%{http_code}' "$offsite_endpoint/$bucket/stage/dumps/$object")
[[ $anon = 403 || $anon = 404 ]] || { echo "Anonymous read not demonstrably blocked (HTTP $anon); inspect bucket policy"; exit 1; }
# Record just names and hashes atomically (no auth secrets or player data).
receipt=$(mktemp "$offsite_root/.offsite-receipt.XXXXXX")
printf '%s\n%s\n%s\n%s\n' "$dump" "$object" "$plain_hash" "$cipher_hash" > "$receipt"
mv -- "$receipt" "$offsite_receipt"
# Rotation only after successful upload/download/private-access check. Only own
# timestamped encrypted objects under the dedicated prefix, never other objects.
cutoff=$(date -u -d '7 days ago' +%s)
remote_cmd lsf "$target" --files-only --max-depth 1 > "$temp/objects"
rotated=0
while IFS= read -r name; do
  valid_object "$name" || continue
  [[ $name != "$object" ]] || continue
  d=${name#korovin-stage-}
  t=${d:0:16}
  epoch=$(date -u -d "${t:0:4}-${t:4:2}-${t:6:2} ${t:9:2}:${t:11:2}:${t:13:2} UTC" +%s 2>/dev/null) || continue
  if [[ $epoch -lt $cutoff ]]; then
    remote_cmd deletefile "$target/$name"
    rotated=$((rotated+1))
  fi
done < "$temp/objects"
if [[ -x "$src/journal-remote.sh" ]]; then
  bash "$src/journal-remote.sh" rotate
fi
echo "Encrypted backup uploaded and byte-verified: $object"
echo "Anonymous access denied (HTTP $anon). Expired own encrypted dumps removed: $rotated."
echo 'OFFSITE UPLOAD PASSED'
