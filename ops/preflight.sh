#!/usr/bin/env bash
# Read-only. No credentials, process arguments or configuration contents printed.
set -u
printf '=== Resources ===\n'
free -m
df -h /
printf '=== Software ===\n'
for cmd in node npm git psql pg_isready curl openssl systemctl; do
  command -v "$cmd" || true
done
node -v 2>/dev/null || true
psql --version 2>/dev/null || true
printf '=== Listening TCP ports ===\n'
ss -ltn
printf '=== Relevant services ===\n'
systemctl list-units --type=service --state=running --no-pager | grep -Ei 'postgres|nginx|archive|quiz|node|caddy|apache' || true
printf '=== Staging conflicts ===\n'
for target in /opt/korovin-stage /etc/korovin-stage /var/backups/korovin-stage /etc/systemd/system/korovin-stage.service; do
  if [[ -e "$target" || -L "$target" ]]; then printf 'EXISTS %s\n' "$target"; fi
done
if getent passwd korovin-stage >/dev/null; then echo 'EXISTS user korovin-stage'; fi
if [[ $(id -u) = 0 ]] && command -v psql >/dev/null && pg_isready -q; then
  runuser -u postgres -- psql -X -At -d postgres -v ON_ERROR_STOP=1 <<'SQL'
SELECT 'EXISTS db '||datname FROM pg_database WHERE datname IN ('korovin_stage','korovin_stage_restorecheck');
SELECT 'EXISTS role '||rolname FROM pg_roles WHERE rolname='korovin_stage_app';
SQL
fi
