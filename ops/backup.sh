#!/usr/bin/env bash
# Only the dedicated staging database. Do not dump or modify other databases.
set -euo pipefail
umask 077
rotate() {
  # Only completed dumps of this exact service, never arbitrary files/symlinks.
  find "$1" -maxdepth 1 -regextype posix-extended -type f \
    -regex '.*/korovin-stage-[0-9]{8}T[0-9]{6}Z[.]dump' -mmin +10079 -delete
}
if [[ ${1:-} = --self-test-rotation ]]; then
  # This is the exact rotation function used above, in an isolated directory.
  d=$(mktemp -d /var/tmp/korovin-rotation-test.XXXXXX)
  trap 'rm -rf -- "$d"' EXIT
  old="$d/korovin-stage-20000101T000000Z.dump"
  young="$d/korovin-stage-20000102T000000Z.dump"
  other="$d/archive-20000101T000000Z.dump"
  partial="$d/.korovin-stage-partial"
  touch "$old" "$young" "$other" "$partial"
  touch -d '8 days ago' "$old" "$other" "$partial"
  ln -s "$other" "$d/korovin-stage-20000103T000000Z.dump"
  rotate "$d"
  [[ ! -e "$old" && -f "$young" && -f "$other" && -f "$partial" && -L "$d/korovin-stage-20000103T000000Z.dump" ]]
  echo 'Rotation PASS: own expired dump removed; recent, foreign, partial and symlink retained.'
  exit 0
fi
[[ $# = 0 ]] || exit 1
dest=/var/backups/korovin-stage
[[ $(id -u) = 0 && -d "$dest" && ! -L "$dest" ]] || exit 1
exec 9>"$dest/.backup.lock"
flock -n 9 || { echo 'Backup already running'; exit 1; }
stamp=$(date -u +%Y%m%dT%H%M%SZ)
out="$dest/korovin-stage-$stamp.dump"
[[ ! -e "$out" && ! -L "$out" ]] || { echo 'Backup stamp collision'; exit 1; }
tmp=$(mktemp "$dest/.korovin-stage-XXXXXX")
trap 'rm -f -- "$tmp"' EXIT
runuser -u postgres -- pg_dump --format=custom --no-owner --no-acl --dbname=korovin_stage >"$tmp"
test -s "$tmp"
pg_restore --list "$tmp" >/dev/null
mv -- "$tmp" "$out"
rotate "$dest"
echo "Backup verified: $stamp"
