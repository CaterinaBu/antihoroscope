#!/usr/bin/env bash
# Isolated journal broker and retention, ONLY after the new closed empty stage
# release is deployed and the separately verified S3 daily hook is active.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
[[ $(id -u) = 0 && $# = 1 && $1 = --confirmed-empty-journal ]] || exit 1
load_offsite
check_stage_closed
[[ $(cat /opt/korovin-stage/app/RELEASE_COMMIT) = "$(git -C "$src/.." rev-parse HEAD)" ]]
[[ $(systemctl show korovin-stage-backup.service -p OnSuccess --value) = korovin-stage-offsite.service ]]
[[ $(systemctl show korovin-stage-offsite.service -p Result --value) = success ]]
[[ $(systemctl show korovin-stage-offsite.service -p ActiveState --value) = inactive ]] || { echo 'Wait for backup uploader to finish'; exit 1; }
[[ ! -e "$recovery_key" ]] || { echo 'Recovery identity must be kept offline'; exit 1; }
lib=/usr/local/lib/korovin-stage
unit=/etc/systemd/system/korovin-stage-deletion.service
files=(journal-remote.sh journal-list.mjs deletion-journal-service.mjs)
[[ -d "$lib" && ! -L "$lib" && -f "$lib/offsite-backup.sh" && ! -L "$lib/offsite-backup.sh" ]]
[[ ! -e "$unit" && ! -L "$unit" && ! -e /run/korovin-stage-deletion ]] || { echo 'Journal service collision; inspect first'; exit 1; }
for name in "${files[@]}"; do [[ ! -e "$lib/$name" && ! -L "$lib/$name" ]]; done
# Only upgrade our known installed uploader, not arbitrary changed scripts.
cmp -s "$lib/offsite-backup.sh" <(git -C "$src/.." show bc4f14f8929f8cc92edc4ebce53ee6f0e7a01e96:ops/offsite-backup.sh)
cmp -s "$lib/offsite-common.sh" "$src/offsite-common.sh"
require_private_file "$offsite_receipt"
work=$(mktemp -d /var/tmp/korovin-journal-install.XXXXXX)
cp -p "$lib/offsite-backup.sh" "$work/old-uploader"
success=false
cleanup(){
 local rc=$?
 trap - EXIT
 if [[ $success != true ]]; then
  set +e
  echo 'Journal setup incomplete; rollback only our new service and uploader script.'
  systemctl disable --now korovin-stage-deletion.service >/dev/null 2>&1
  rm -f -- "$unit"
  install -m 0755 "$work/old-uploader" "$lib/offsite-backup.sh"
  for name in "${files[@]}"; do rm -f -- "$lib/$name"; done
  systemctl daemon-reload
  echo 'S3 objects left intact; do not rerun blindly.'
 fi
 rm -rf -- "$work"
 echo "Stage: $(systemctl is-active korovin-stage.service || true)"
 echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
 if [[ $success = true && $rc = 0 ]]; then echo 'DELETION JOURNAL INSTALL PASSED'; else echo 'DELETION JOURNAL INSTALL NOT COMPLETED'; fi
 exit "$rc"
}
trap cleanup EXIT
install -m 0755 "$src/journal-remote.sh" "$lib/journal-remote.sh"
for name in journal-list.mjs deletion-journal-service.mjs; do install -m 0644 "$src/$name" "$lib/$name"; done
bash "$lib/journal-remote.sh" initialize
initial=$(bash "$lib/journal-remote.sh" export)
[[ -z $initial ]] || { echo 'Expected empty journal at first setup'; exit 1; }
anon=$(curl --noproxy '*' -sS --max-time 15 -o /dev/null -w '%{http_code}' "$offsite_endpoint/$bucket/stage/deletions/journal-v1.ready")
[[ $anon = 403 || $anon = 404 ]]
install -m 0644 "$src/korovin-stage-deletion.service" "$unit"
systemd-analyze verify "$unit"
systemctl daemon-reload
systemctl start korovin-stage-deletion.service
sock=/run/korovin-stage-deletion/journal.sock
for i in {1..20}; do [[ -S "$sock" && $(stat -c '%U:%G:%a' "$sock") = root:korovin-stage:660 ]] && break; sleep 1; done
[[ $(stat -c '%U:%G:%a' "$sock") = root:korovin-stage:660 ]]
code=$(runuser -u korovin-stage -- curl --noproxy '*' --unix-socket "$sock" -sS --max-time 20 -o /dev/null -w '%{http_code}' http://localhost/ready)
[[ $code = 204 ]]
[[ $(runuser -u korovin-stage -- curl --noproxy '*' --unix-socket "$sock" -sS --max-time 5 -o /dev/null -w '%{http_code}' -X POST http://localhost/marker/invalid) = 400 ]]
if runuser -u nobody -- curl --noproxy '*' --unix-socket "$sock" -fsS --max-time 3 http://localhost/ready >/dev/null 2>&1; then echo 'Unexpected access from unrelated user'; exit 1; fi
if runuser -u korovin-stage -- test -r "$offsite_dir/rclone.conf"; then echo 'App can read private S3 config; stop'; exit 1; fi
echo 'Private S3 journal, constrained socket and access isolation verified.'
# Retention only after off-site backup verification and its successful rotation.
install -m 0755 "$src/offsite-backup.sh" "$lib/offsite-backup.sh"
before=$(sed -n '2p' "$offsite_receipt")
systemctl start korovin-stage-offsite.service
[[ $(systemctl show korovin-stage-offsite.service -p Result --value) = success ]]
after=$(sed -n '2p' "$offsite_receipt")
[[ $before != "$after" ]] && valid_object "$after"
systemctl enable korovin-stage-deletion.service
systemctl is-active --quiet korovin-stage-deletion.service
systemctl is-active --quiet korovin-stage-backup.timer
check_stage_closed
echo 'Daily backup hook with journal retention verified; legal remains disabled.'
success=true
