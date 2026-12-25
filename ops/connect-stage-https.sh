#!/usr/bin/env bash
# Add only the isolated Korovin HTTPS virtual host, with the legal gate CLOSED.
# Never modify the archive vhost, stop nginx, open firewall ports or use real VK secrets.
set -euo pipefail
umask 077
[[ $(id -u) = 0 && ${1:-} = --confirmed-https ]] || { echo 'Run as root after approving this HTTPS vhost and graceful nginx reload'; exit 1; }
recover=false
if [[ ${2:-} = --reuse-issued-certificate ]]; then
  recover=true
elif [[ -n ${2:-} ]]; then
  echo 'Unexpected recovery argument'; exit 1
fi
src=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
domain=korovin.83-222-25-70.sslip.io
ip=83.222.25.70
origin="https://$domain"
envfile=/etc/korovin-stage/api.env
webroot=/var/www/korovin-stage
conf=/etc/nginx/sites-available/korovin-stage
link=/etc/nginx/sites-enabled/korovin-stage
certdir="/etc/letsencrypt/live/$domain"
renewal="/etc/letsencrypt/renewal/$domain.conf"
envbackup=/etc/korovin-stage/api.env.before-https
# Make the checks direct, never through an inherited HTTP(S) proxy.
directcurl() { curl --noproxy '*' --ipv4 "$@"; }
for cmd in git node npm runuser curl nginx certbot systemctl getent openssl timeout cmp stat; do
  command -v "$cmd" >/dev/null || { echo "Missing $cmd"; exit 1; }
done
[[ -f "$envfile" && ! -L "$envfile" ]] || { echo 'Stage env missing'; exit 1; }
grep -qx 'LEGAL_ENABLED=false' "$envfile" || { echo 'Legal gate must stay closed'; exit 1; }
grep -qx 'APP_ORIGINS=' "$envfile" || { echo 'Origin config already set; stop and inspect'; exit 1; }
for flag in PAYMENT_MODE=off BANNER_ENABLED=false NOTIFICATION_SETTINGS=false REMINDERS_ENABLED=false CONTENT_ALERTS_ENABLED=false; do
  grep -qx "$flag" "$envfile" || { echo 'Unexpected enabled integration; stop'; exit 1; }
done
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
systemctl is-active --quiet nginx.service
if [[ $recover != true ]]; then
[[ $(awk '/^MemAvailable:/ {print $2}' /proc/meminfo) -ge 524288 ]] || { echo 'Less than 512 MiB available RAM; stop before build'; exit 1; }
[[ $(df -Pk /var/tmp | awk 'END {print $4}') -ge 1048576 ]] || { echo 'Less than 1 GiB available in /var/tmp; stop before build'; exit 1; }
fi
[[ "$(directcurl -fsS --max-time 4 http://127.0.0.1:4203/config)" = '{"legal":null,"available":false}' ]]
[[ "$(getent ahostsv4 "$domain" | awk '{print $1}' | sort -u)" = "$ip" ]] || { echo 'New hostname does not resolve exclusively to expected VPS IP'; exit 1; }
nginx -t
[[ -d /etc/nginx/sites-available && -d /etc/nginx/sites-enabled ]] || { echo 'Expected sites-enabled layout missing'; exit 1; }
# Capture effective config for checks only; never print it because it may contain unrelated secrets.
cfg=$(nginx -T 2>/dev/null)
grep -Fq 'include /etc/nginx/sites-enabled/*' <<<"$cfg" || { echo 'Expected sites-enabled include not found'; exit 1; }
if grep -Fq "$domain" <<<"$cfg"; then echo 'Korovin domain already exists in nginx'; exit 1; fi
unset cfg
for path in "$conf" "$link"; do
  [[ ! -e "$path" && ! -L "$path" ]] || { echo "Collision: $path"; exit 1; }
done
if [[ $recover = true ]]; then
  # Reuse only the files left by our specific failed run; no CA request and no rebuild.
  [[ -d "$webroot" && ! -L "$webroot" && -d "$webroot/antihoroscope" && ! -L "$webroot/antihoroscope" ]]
  [[ -s "$webroot/antihoroscope/index.html" && -d "$webroot/acme/.well-known/acme-challenge" ]]
  grep -q '/antihoroscope/assets/' "$webroot/antihoroscope/index.html"
  [[ -s "$certdir/fullchain.pem" && -s "$certdir/privkey.pem" && -f "$renewal" ]]
  openssl x509 -in "$certdir/fullchain.pem" -noout -checkend 86400
  openssl x509 -in "$certdir/fullchain.pem" -noout -checkhost "$domain" | grep -Fqx "Hostname $domain does match certificate"
  [[ -f "$envbackup" && ! -L "$envbackup" && $(stat -c '%u:%a' "$envbackup") = 0:600 ]] || { echo "Missing or unsafe stage environment backup"; exit 1; }
  cmp -s "$envfile" "$envbackup" || { echo 'Stage env differs from rollback backup; stop and inspect'; exit 1; }
  echo 'Reusing issued certificate and previously built static files.'
else
  for path in "$webroot" "$certdir" "$renewal" "$envbackup"; do
    [[ ! -e "$path" && ! -L "$path" ]] || { echo "Collision: $path"; exit 1; }
  done
fi
[[ $(git -C "$src" remote get-url origin) = https://github.com/CaterinaBu/antihoroscope.git ]] || { echo 'Unexpected source'; exit 1; }
[[ -z $(git -C "$src" status --porcelain --untracked-files=no) ]] || { echo 'Source has modified tracked files'; exit 1; }

# Build without root npm, in a private disposable directory. Do not touch live Pages.
temp=
new_conf=false
new_link=false
env_changed=false
success=false
cleanup() {
  local code=$?
  trap - EXIT
  if [[ $success != true ]]; then
    echo 'HTTPS setup did not finish; rolling back only our new vhost and dedicated API origin.'
    if [[ $env_changed = true ]]; then
      cp -p "$envbackup" "$envfile"
      systemctl restart korovin-stage.service || code=1
    fi
    if [[ $new_link = true ]]; then rm -f -- "$link"; fi
    if [[ $new_conf = true ]]; then rm -f -- "$conf"; fi
    if [[ $new_conf = true || $new_link = true ]]; then
      if nginx -t; then systemctl reload nginx || code=1; else code=1; fi
    fi
    echo 'Any newly issued certificate and web files were left intact for inspection. Do not rerun blindly.'
  fi
  if [[ -n $temp ]]; then rm -rf -- "$temp"; fi
  echo "Historical Archive: $(systemctl is-active historical-archive.service || true)"
  echo "Korovin: $(systemctl is-active korovin-stage.service || true)"
  exit "$code"
}
trap cleanup EXIT
if [[ $recover != true ]]; then
temp=$(mktemp -d /var/tmp/korovin-stage-web.XXXXXX)
git -C "$src" archive HEAD | tar -xf - -C "$temp"
chown -R korovin-stage:korovin-stage "$temp"
chmod 0700 "$temp"
runuser -u korovin-stage -- nice -n 10 bash -c 'cd "$1" && npm ci --ignore-scripts --no-audit --no-fund --cache "$1/.npm-cache" && VITE_API_URL=/api VITE_LOCAL_PREVIEW=false npm run build' _ "$temp"
test -f "$temp/dist/index.html"
install -d -m 0755 "$webroot" "$webroot/antihoroscope" "$webroot/acme/.well-known/acme-challenge"
cp -a "$temp/dist/." "$webroot/antihoroscope/"
chown -R root:root "$webroot"
chmod -R a+rX,go-w "$webroot"
# No test/prod content switch or configuration of the public VK application.
cat >"$conf" <<NGINX
server {
    listen 80;
    server_name $domain;
    access_log off;
    error_log /var/log/nginx/korovin-stage-error.log crit;
    location ^~ /.well-known/acme-challenge/ {
        root $webroot/acme;
        try_files \$uri =404;
    }
    location / { return 404; }
}
NGINX
chmod 0644 "$conf"
new_conf=true
ln -s "$conf" "$link"
new_link=true
nginx -t
systemctl reload nginx
# Verify challenge path over public HTTP before requesting any certificate.
probe="$(openssl rand -hex 16)"
printf '%s' "$probe" >"$webroot/acme/.well-known/acme-challenge/$probe"
chmod 0644 "$webroot/acme/.well-known/acme-challenge/$probe"
[[ "$(directcurl -fsS --max-time 15 "http://$domain/.well-known/acme-challenge/$probe")" = "$probe" ]] || { echo 'HTTP validation path not reachable'; exit 1; }
rm -f "$webroot/acme/.well-known/acme-challenge/$probe"
# Use the existing Certbot account; certonly webroot never edits nginx itself.
# If certificate issuance is unavailable, stop; do not retry around CA limits.
certbot certonly --webroot -w "$webroot/acme" --cert-name "$domain" -d "$domain" --non-interactive --deploy-hook 'nginx -t && systemctl reload nginx'
test -s "$certdir/fullchain.pem"
test -s "$certdir/privkey.pem"
fi

# Separate file configured for the new host only. No access log of signed VK URL params.
cat >"$conf" <<NGINX
server {
    listen 80;
    server_name $domain;
    access_log off;
    error_log /var/log/nginx/korovin-stage-error.log crit;
    location ^~ /.well-known/acme-challenge/ {
        root $webroot/acme;
        try_files \$uri =404;
    }
    location / { return 301 https://$domain\$request_uri; }
}
server {
    listen 443 ssl;
    server_name $domain;
    ssl_certificate $certdir/fullchain.pem;
    ssl_certificate_key $certdir/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    root $webroot;
    access_log off;
    error_log /var/log/nginx/korovin-stage-error.log crit;
    add_header Referrer-Policy no-referrer always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-Robots-Tag "noindex, nofollow" always;
    location = / { return 302 /antihoroscope/\$is_args\$args; }
    location /antihoroscope/ {
        try_files \$uri \$uri/ /antihoroscope/index.html;
    }
    location ^~ /api/ {
        client_max_body_size 16k;
        proxy_pass http://127.0.0.1:4203/;
        proxy_http_version 1.1;
        proxy_connect_timeout 3s;
        proxy_read_timeout 50s;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For \$remote_addr;
    }
    location / { return 404; }
}
NGINX
chmod 0644 "$conf"
new_conf=true
if [[ $new_link != true ]]; then
  ln -s "$conf" "$link"
  new_link=true
fi
nginx -t
# Change only the dedicated runtime's origin allowlist; preserve legal gate and synthetic secret.
if [[ $recover != true ]]; then cp -p "$envfile" "$envbackup"; fi
env_changed=true
sed -i "s|^APP_ORIGINS=$|APP_ORIGINS=$origin|" "$envfile"
chmod 0600 "$envfile"
systemctl restart korovin-stage.service
ready=false
for i in {1..15}; do
  if directcurl --max-time 2 -fsS http://127.0.0.1:4203/ready >/dev/null 2>&1; then ready=true; break; fi
  sleep 1
done
[[ $ready = true ]] || { echo 'Stage restart failed readiness'; exit 1; }
systemctl reload nginx
echo '=== HTTPS verification: wait for nginx workers to load new certificate ==='
tls_ready=false
for i in {1..30}; do
  if directcurl --resolve "$domain:443:127.0.0.1" --connect-timeout 2 --max-time 4 -fsS "$origin/api/ready" >/dev/null 2>&1; then
    tls_ready=true
    break
  fi
  sleep 1
done
if [[ $tls_ready != true ]]; then
  echo 'Local HTTPS verification did not pass; diagnostic:'
  directcurl --resolve "$domain:443:127.0.0.1" --max-time 5 -fsS "$origin/api/ready" || true
  timeout 6 openssl s_client -connect 127.0.0.1:443 -servername "$domain" </dev/null 2>/dev/null | openssl x509 -noout -subject -ext subjectAltName || true
  exit 1
fi
echo 'Local TLS and API readiness verified.'
directcurl -fsS --max-time 15 "$origin/api/ready"; echo
[[ "$(directcurl -fsS --max-time 15 "$origin/api/config")" = '{"legal":null,"available":false}' ]] || { echo "Unexpected public config"; exit 1; }
# Origin allowed but no real user account can be created while legal gate is closed.
[[ "$(directcurl -sS --max-time 15 -o /dev/null -w '%{http_code}' -H "Origin: $origin" -H 'Content-Type: application/json' -d '{}' "$origin/api/session")" = 503 ]] || { echo "Expected closed legal gate HTTP 503"; exit 1; }
[[ "$(directcurl -sS --max-time 15 -o /dev/null -w '%{http_code}' -H 'Origin: https://example.invalid' -H 'Content-Type: application/json' -d '{}' "$origin/api/session")" = 403 ]] || { echo "Expected blocked foreign origin HTTP 403"; exit 1; }
directcurl -fsS --max-time 15 "$origin/antihoroscope/" | grep -q '/antihoroscope/assets/' || { echo "Stage frontend missing"; exit 1; }
systemctl is-active --quiet historical-archive.service
systemctl is-active --quiet korovin-stage.service
success=true
echo "Test frontend: $origin/antihoroscope/"
echo 'HTTPS READY; legal gate closed. No real VK profile, payment or message can be processed.'
