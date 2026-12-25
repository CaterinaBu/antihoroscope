#!/usr/bin/env bash
# Independent deletion intent journal. Only the dedicated bucket/prefix; no
# application credentials, no player identifiers, no arbitrary paths or deletes.
set -euo pipefail
umask 077
src=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source "$src/offsite-common.sh"
load_offsite
journal="korovin-s3:$bucket/stage/deletions"
ready_name=journal-v1.ready
ready_data=korovin-deletion-journal-v1
marker_data=korovin-delete-v1
bounded_remote() {
  timeout --kill-after=1s 11s env -i PATH=/usr/bin:/bin:/usr/local/bin HOME="$offsite_root" \
    rclone --config "$offsite_dir/rclone.conf" --s3-no-check-bucket \
    --contimeout 5s --timeout 10s --retries 1 --low-level-retries 1 --log-level ERROR "$@"
}
# Exact-byte check (including trailing newline). No key or marker in log output.
matches() { bounded_remote cat "$journal/$1" 2>/dev/null | cmp -s - <(printf '%s\n' "$2"); }
put() {
  local name=$1 value=$2 temp
  temp=$(mktemp)
  printf '%s\n' "$value" > "$temp"
  # On retry an existing immutable object may already have been written. The
  # actual downloaded bytes, not the copy exit code alone, decide success.
  bounded_remote copyto "$temp" "$journal/$name" --immutable >/dev/null 2>&1 || true
  rm -f -- "$temp"
  matches "$name" "$value"
}
listing() { remote_cmd lsjson "$journal" --files-only --max-depth 1 --use-server-modtime; }
case "${1:-}" in
 initialize)
  [[ $# = 1 ]]
  # Idempotent only for the exact expected sentinel; unknown objects make
  # listing validation fail, never overwrite/delete an existing foreign file.
  put "$ready_name" "$ready_data"
  listing | node "$src/journal-list.mjs" export >/dev/null
  ;;
 ready)
  [[ $# = 1 ]]
  matches "$ready_name" "$ready_data"
  ;;
 record)
  [[ $# = 2 && $2 =~ ^[a-f0-9]{64}$ ]]
  matches "$ready_name" "$ready_data"
  put "deleted-$2-$(openssl rand -hex 8).marker" "$marker_data"
  ;;
 export)
  [[ $# = 1 ]]
  matches "$ready_name" "$ready_data"
  listing | node "$src/journal-list.mjs" export
  ;;
 rotate)
  [[ $# = 1 ]]
  matches "$ready_name" "$ready_data"
  # Invoked only after a verified new dump AND successful dump rotation.
  # Restore tooling refuses snapshots older than seven days; use a further
  # day of margin. Never prune the sentinel or an unrecognized object.
  work=$(mktemp)
  trap 'rm -f -- "$work"' EXIT
  listing | node "$src/journal-list.mjs" rotate > "$work"
  n=0
  while IFS= read -r name; do
   [[ $name =~ ^deleted-[a-f0-9]{64}-[a-f0-9]{16}[.]marker$ ]]
   remote_cmd deletefile "$journal/$name"
   n=$((n+1))
  done < "$work"
  echo "Expired deletion markers removed: $n"
  ;;
 *) exit 1;;
esac
