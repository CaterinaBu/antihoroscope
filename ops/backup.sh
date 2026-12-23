#!/usr/bin/env bash
# Only the dedicated staging database. Do not dump or modify other databases.
set -euo pipefail
umask 077
dest=/var/backups/korovin-stage
[[ $(id -u) = 0 && -d "$dest" && ! -L "$dest" ]] || exit 1
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp "$dest/.korovin-stage-XXXXXX")
trap 'rm -f -- "$tmp"' EXIT
runuser -u postgres -- pg_dump --format=custom --no-owner --no-acl --dbname=korovin_stage >"$tmp"
test -s "$tmp"
pg_restore --list "$tmp" >/dev/null
mv -- "$tmp" "$dest/korovin-stage-$stamp.dump"
# Only this service's timestamped dumps, after a verified replacement.
find "$dest" -maxdepth 1 -regextype posix-extended -type f \
  -regex '.*/korovin-stage-[0-9]{8}T[0-9]{6}Z[.]dump' -mmin +10079 -delete
echo "Backup verified: $stamp"
