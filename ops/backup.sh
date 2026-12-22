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
# No automatic deletion until retention policy is agreed. The local copy is not off-site disaster recovery.
echo "Backup verified: $stamp"
