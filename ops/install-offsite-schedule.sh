#!/usr/bin/env bash
# Install only after verified initial remote restore and owner confirmation
# that the recovery identity was securely copied outside this VPS.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && ${1:-} = --confirmed-offline-key-copy && $# = 2 && $2 =~ ^[a-fA-F0-9]{64}$ ]] || { echo 'Confirmation plus SHA256 of recovery key on local computer required'; exit 1; }
load_offsite
check_stage_closed
require_private_file "$recovery_key"
require_private_file "$offsite_receipt"
[[ "$(sha256sum "$recovery_key" | cut -d' ' -f1)" = "${2,,}" ]] || { echo 'Local and server recovery-key hashes differ; do not remove key'; exit 1; }
[[ $(age-keygen -y "$recovery_key") = "$recipient" ]] || { echo 'Recovery key recipient mismatch'; exit 1; }
lib=/usr/local/lib/korovin-stage
unit=/etc/systemd/system/korovin-stage-offsite.service
override=/etc/systemd/system/korovin-stage-backup.service.d
hook=$override/10-korovin-offsite.conf
[[ -d "$lib" && ! -L "$lib" && ! -e "$override" && ! -L "$override" ]] || { echo 'Existing backup drop-ins or missing dedicated lib; stop and inspect'; exit 1; }
for path in "$unit" "$hook" "$lib/offsite-common.sh" "$lib/offsite-backup.sh"; do
 [[ ! -e "$path" && ! -L "$path" ]] || { echo "Collision: $path"; exit 1; }
done
[[ -z $(systemctl show korovin-stage-backup.service -p OnSuccess --value) ]] || { echo 'Backup already has an OnSuccess hook'; exit 1; }
systemctl is-active --quiet korovin-stage-backup.timer
[[ $(systemctl show korovin-stage-backup.service -p Result --value) = success ]]
unit_created=false
lib_created=false
override_created=false
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $success != true ]]; then
  echo 'Schedule setup did not finish; rollback only dedicated off-site files.'
  set +e
  if [[ $override_created = true ]]; then rm -f -- "$hook"; rmdir -- "$override"; fi
  if [[ $unit_created = true ]]; then systemctl stop korovin-stage-offsite.service; rm -f -- "$unit"; fi
  if [[ $lib_created = true ]]; then rm -f -- "$lib/offsite-common.sh" "$lib/offsite-backup.sh"; fi
  systemctl daemon-reload
  echo 'Recovery key and remote backups retained; do not rerun blindly.'
 fi
 echo "Stage: $(systemctl is-active korovin-stage.service || true)"
 echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
 if [[ $success = true && $rc = 0 ]]; then echo 'OFFSITE SCHEDULE PASSED'; else echo 'OFFSITE SCHEDULE NOT COMPLETED'; fi
 exit "$rc"
}
trap cleanup EXIT
# Run the new service under its actual restricted unit. ProtectHome keeps
# the temporary private age key inaccessible to the uploading process.
lib_created=true
install -m 0644 "$src/offsite-common.sh" "$lib/offsite-common.sh"
install -m 0755 "$src/offsite-backup.sh" "$lib/offsite-backup.sh"
unit_created=true
install -m 0644 "$src/korovin-stage-offsite.service" "$unit"
systemd-analyze verify "$unit"
systemctl daemon-reload
before=$(sed -n '2p' "$offsite_receipt")
systemctl start korovin-stage-offsite.service
[[ $(systemctl show korovin-stage-offsite.service -p Result --value) = success ]]
after=$(sed -n '2p' "$offsite_receipt")
[[ $after != "$before" ]] && valid_object "$after"
echo 'Restricted systemd uploader verified.'
# The existing local backup timer remains the only schedule. After each
# successful local backup, systemd starts the separate encrypted uploader.
install -d -m 0755 "$override"
override_created=true
printf '[Unit]\nOnSuccess=korovin-stage-offsite.service\n' > "$hook"
chmod 0644 "$hook"
systemd-analyze verify /etc/systemd/system/korovin-stage-backup.service "$unit"
systemctl daemon-reload
[[ $(systemctl show korovin-stage-backup.service -p OnSuccess --value) = korovin-stage-offsite.service ]]
echo 'Testing local backup -> off-site hook.'
systemctl start korovin-stage-backup.service
complete=false
for i in {1..60}; do
 current=$(sed -n '2p' "$offsite_receipt")
 if [[ $current != "$after" ]] && valid_object "$current" && [[ $(systemctl show korovin-stage-offsite.service -p ActiveState --value) = inactive && $(systemctl show korovin-stage-offsite.service -p Result --value) = success ]]; then
   complete=true; break
 fi
 sleep 2
done
[[ $complete = true ]] || { echo 'OnSuccess upload did not complete'; exit 1; }
systemctl is-active --quiet korovin-stage-backup.timer
check_stage_closed
echo 'Daily timer + successful local backup -> encrypted verified off-site upload confirmed.'
# Owner supplied SHA256 from their local copy. Do NOT print the key or
# wipe any other files. Recoverability depends on secure offline custody.
[[ "$(sha256sum "$recovery_key" | cut -d' ' -f1)" = "${2,,}" ]]
rm -- "$recovery_key"
[[ ! -e "$recovery_key" ]]
echo 'Temporary server recovery key removed; retain the verified offline copy securely.'
success=true
