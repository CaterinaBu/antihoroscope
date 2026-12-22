#!/usr/bin/env bash
# Install a local-only, feature-disabled staging API on an already provisioned host.
# Fail on any collision. Never install OS packages, open a port, configure nginx,
# modify existing PostgreSQL settings, or touch a different application's files.
set -euo pipefail
umask 077
[[ $(id -u) = 0 ]] || { echo 'Run as root after preflight'; exit 1; }
[[ ${1:-} = --confirmed-preflight ]] || { echo 'Run read-only ops/preflight.sh and confirm first'; exit 1; }
src=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
for cmd in node npm git psql pg_isready pg_dump pg_restore curl openssl systemctl systemd-analyze runuser ss; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }
done
[[ $(command -v node) = /usr/bin/node ]] || { echo 'Expected /usr/bin/node; adapt service after review'; exit 1; }
[[ $(node -p 'Number(process.versions.node.split(".")[0])') -ge 20 ]] || { echo 'Node 20+ required'; exit 1; }
[[ -z $(ss -H -ltn 'sport = :4203') ]] || { echo 'Port 4203 already in use'; exit 1; }
[[ $(awk '/MemAvailable:/ {print int($2/1024)}' /proc/meminfo) -ge 512 ]] || { echo 'Available RAM below 512 MiB'; exit 1; }
[[ $(df -Pk / | awk 'NR==2{print $4}') -ge 1048576 ]] || { echo 'Free disk below 1 GiB'; exit 1; }
for path in /opt/korovin-stage /etc/korovin-stage /var/backups/korovin-stage /usr/local/lib/korovin-stage /etc/systemd/system/korovin-stage.service /etc/systemd/system/korovin-stage-backup.service /etc/systemd/system/korovin-stage-backup.timer; do
  [[ ! -e "$path" && ! -L "$path" ]] || { echo "Collision: $path"; exit 1; }
done
! getent passwd korovin-stage >/dev/null || { echo 'User already exists'; exit 1; }
! getent group korovin-stage >/dev/null || { echo 'Group already exists'; exit 1; }
pg_isready -q || { echo 'Existing local PostgreSQL not ready'; exit 1; }
conflicts=$(runuser -u postgres -- psql -X -At -d postgres -v ON_ERROR_STOP=1 <<'SQL'
SELECT datname FROM pg_database WHERE datname IN ('korovin_stage','korovin_stage_restorecheck');
SELECT rolname FROM pg_roles WHERE rolname='korovin_stage_app';
SQL
)
[[ -z "$conflicts" ]] || { echo 'Dedicated DB/role name already exists; stopping'; exit 1; }
# The source clone must be from the intended repository, with clean tracked files.
commit=$(git -C "$src" rev-parse HEAD)
[[ -z $(git -C "$src" status --porcelain --untracked-files=no) ]] || { echo 'Source has modified tracked files'; exit 1; }
[[ $(git -C "$src" remote get-url origin) = https://github.com/CaterinaBu/antihoroscope.git ]] || { echo 'Unexpected origin'; exit 1; }
echo "Installing isolated commit $commit"
useradd --system --user-group --home-dir /opt/korovin-stage --shell /usr/sbin/nologin korovin-stage
install -d -m 0750 -o root -g korovin-stage /opt/korovin-stage
install -d -m 0750 -o korovin-stage -g korovin-stage /opt/korovin-stage/app
git -C "$src" archive HEAD server src content package.json package-lock.json | tar -xf - -C /opt/korovin-stage/app
chown -R korovin-stage:korovin-stage /opt/korovin-stage/app
runuser -u korovin-stage -- bash -c 'cd /opt/korovin-stage/app && npm ci --omit=dev --ignore-scripts --no-audit --no-fund --cache /opt/korovin-stage/app/.npm-cache'
# Drop write permission from runtime release (configuration is a separate root-only file).
chown -R root:korovin-stage /opt/korovin-stage/app
chmod -R g+rX,g-w,o-rwx /opt/korovin-stage/app
db_password=$(openssl rand -hex 32)
fake_vk_secret=$(openssl rand -hex 32)
# The password is hex-only, passed to local psql on stdin, never in command arguments or output.
runuser -u postgres -- psql -X -q -d postgres -v ON_ERROR_STOP=1 <<SQL
CREATE ROLE korovin_stage_app LOGIN PASSWORD '$db_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 12;
CREATE DATABASE korovin_stage OWNER korovin_stage_app;
REVOKE CONNECT ON DATABASE korovin_stage FROM PUBLIC;
SQL
install -d -m 0700 /etc/korovin-stage /var/backups/korovin-stage
cat > /etc/korovin-stage/api.env <<ENV
DATABASE_URL=postgresql://korovin_stage_app:$db_password@127.0.0.1:5432/korovin_stage
DB_EXPECTED_NAME=korovin_stage
DB_EXPECTED_ROLE=korovin_stage_app
VK_APP_ID=54305603
VK_APP_SECRET=$fake_vk_secret
HOST=127.0.0.1
PORT=4203
APP_ORIGINS=
LEGAL_ENABLED=false
PAYMENT_MODE=off
BANNER_ENABLED=false
NOTIFICATION_SETTINGS=false
REMINDERS_ENABLED=false
CONTENT_ALERTS_ENABLED=false
ENV
chmod 0600 /etc/korovin-stage/api.env
unset db_password fake_vk_secret
# If local auth rejects the connection, service readiness fails. Never edit pg_hba.conf automatically.
install -d -m 0755 /usr/local/lib/korovin-stage
install -m 0755 "$src/ops/backup.sh" /usr/local/lib/korovin-stage/backup.sh
install -m 0644 "$src/ops/korovin-stage.service" /etc/systemd/system/
install -m 0644 "$src/ops/korovin-stage-backup.service" /etc/systemd/system/
install -m 0644 "$src/ops/korovin-stage-backup.timer" /etc/systemd/system/
systemd-analyze verify /etc/systemd/system/korovin-stage.service /etc/systemd/system/korovin-stage-backup.service /etc/systemd/system/korovin-stage-backup.timer
systemctl daemon-reload
systemctl start korovin-stage.service
ready=false
for i in {1..20}; do
  if curl --max-time 2 -fsS http://127.0.0.1:4203/ready >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
if [[ $ready != true ]]; then
  systemctl stop korovin-stage.service || true
  echo 'Stage readiness failed; do not rerun install. Send journal errors after checking for secrets.'
  exit 1
fi
curl -fsS http://127.0.0.1:4203/health; echo
curl -fsS http://127.0.0.1:4203/config; echo
[[ $(curl -sS -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' -d '{}' http://127.0.0.1:4203/session) = 503 ]]
systemctl start korovin-stage-backup.service
systemctl enable korovin-stage.service
systemctl enable --now korovin-stage-backup.timer
echo 'Isolated local stage ready. No network proxy or legal/VK integration enabled.'
