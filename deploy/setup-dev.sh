#!/usr/bin/env bash
# Gitmapp TEST ortamı kurulumu — dev.gitmapp.com + api-dev.gitmapp.com + app-dev.gitmapp.com
# Canlı ortama DOKUNMAZ: ayrı klasör, ayrı veri, ayrı servis (port 8788), ayrı SECRET.
# Önkoşul: deploy/setup-vps.sh ve deploy/setup-api.sh daha önce çalışmış olmalı; GitHub'da develop dalı bulunmalı.
# Tekrar çalıştırmak güvenlidir: mevcut ayarlar ve test verisi korunur, komutlar güncellenir.
set -euo pipefail
REPO="https://github.com/nikocan/gitmapsite.git"
PROD_DIR="/var/www/gitmapp"
DIR="/var/www/gitmapp-dev"
CFG_DIR="/var/www/gitmapp-dev-config"
DATA="/var/lib/gitmapp-dev"
PROD_ENV="/etc/gitmapp/api.env"
ENVF="/etc/gitmapp/api-dev.env"
OPT="/opt/gitmapp"
PORT=8788
SERVER_IP="69.62.117.217"
HOSTS=(dev api-dev app-dev)
say(){ echo -e "\n\033[1;34m==> $*\033[0m"; }
fail(){ echo -e "\n\033[1;31mDURDU: $*\033[0m"; exit 1; }
asks(){ local v; read -r -s -p "$1" v </dev/tty || true; echo >&2; echo "$v"; }
[ "$(id -u)" -eq 0 ] || fail "root olarak çalıştırın (sudo)."
[ -d "$PROD_DIR/.git" ] && [ -f "$PROD_ENV" ] && [ -x "$OPT/node/bin/node" ] || fail "Canlı kurulum bulunamadı. Önce setup-vps.sh ve setup-api.sh."
systemctl is-active --quiet nginx || fail "nginx çalışmıyor."
command -v flock >/dev/null || apt-get install -y -qq util-linux

say "1/8 Komutlar kuruluyor (gitmapp-dev-update, gitmapp-dev-reset, gitmapp-ortam)"
git config --global --get-all safe.directory 2>/dev/null | grep -qx "$PROD_DIR" || git config --global --add safe.directory "$PROD_DIR"
git -C "$PROD_DIR" pull -q --ff-only || true
SRC="$PROD_DIR/deploy/bin"
[ -f "$SRC/gitmapp-dev-update" ] || SRC="$(cd "$(dirname "$0")" && pwd)/bin"
[ -f "$SRC/gitmapp-dev-update" ] || fail "deploy/bin komutları bulunamadı."
for c in gitmapp-dev-update gitmapp-dev-reset gitmapp-ortam; do install -m 755 "$SRC/$c" "/usr/local/bin/$c"; done

say "2/8 Test kodu ($DIR, develop dalı)"
git ls-remote --exit-code --heads "$REPO" develop >/dev/null || fail "GitHub'da develop dalı yok."
git config --global --get-all safe.directory 2>/dev/null | grep -qx "$DIR" || git config --global --add safe.directory "$DIR"
if [ -d "$DIR/.git" ]; then git -C "$DIR" fetch -q origin develop && git -C "$DIR" reset -q --hard origin/develop
else git clone -q --branch develop "$REPO" "$DIR"; fi
chown -R www-data:www-data "$DIR" 2>/dev/null || true
echo "Test kodu: $(git -C "$DIR" log -1 --format='%h %s' | cut -c1-80)"

say "3/8 Test ayarları ($ENVF)"
mkdir -p "$DATA/outbox"
id gitmapp >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin gitmapp
if [ ! -f "$ENVF" ]; then
  umask 077
  # Açık OPENAI_API_KEY varsa dev hesabı aynı kaynağı kullanır; eski yönlendirici anahtarı taşınmaz.
  # Ödeme, e-posta ve OAuth sırları KOPYALANMAZ; mevcut ayar dosyasına dokunulmaz.
  grep -vE '^(PORT|NODE_ENV|DB_PATH|SECRET|SITE_URL|API_URL|APP_HOST|CORS_EXTRA|MAIL_OUTBOX_DIR|OUTREACH_TICK_MS|DEPO_DIR|FIGMA_DIR|AI_BASE|AI_KEY|AI_FALLBACKS|AI_PROFILE_AUTO|ANTHROPIC_API_KEY|GEMINI_API_KEY|GOOGLE_API_KEY|OPENROUTER_API_KEY|DEEPSEEK_API_KEY|HOSTINGER_AI_KEY|TTS_API_KEY|TTS_BASE|STRIPE_[A-Z_]*|SMTP_[A-Z_]*|RESEND_API_KEY|MAIL_FROM|GITHUB_CLIENT_[A-Z]*|GOOGLE_CLIENT_[A-Z]*|CANVA_CLIENT_[A-Z]*|CHATGPT_PLAN_[A-Z_]*)=' "$PROD_ENV" > "$ENVF" || true
  cat >> "$ENVF" <<EOF
# --- TEST ORTAMI ---
PORT=$PORT
NODE_ENV=production
DB_PATH=$DATA/data.db
SECRET=$(openssl rand -hex 32)
SITE_URL=https://dev.gitmapp.com
API_URL=https://api-dev.gitmapp.com
APP_HOST=app-dev.gitmapp.com
CORS_EXTRA=https://dev.gitmapp.com
MAIL_OUTBOX_DIR=$DATA/outbox
OUTREACH_TICK_MS=2147483647
AI_BASE=https://api.openai.com/v1
AI_FALLBACKS=
AI_PROFILE_AUTO=0
TTS_BASE=https://api.openai.com/v1
EOF
  chmod 600 "$ENVF"; echo "Test ayarları oluşturuldu (e-postalar gönderilmez, $DATA/outbox klasörüne yazılır)."
else echo "Mevcut test ayarları korunuyor."; fi

say "4/8 Test servisi (gitmapp-api-dev)"
cat > /etc/systemd/system/gitmapp-api-dev.service <<EOF
[Unit]
Description=Gitmapp API (TEST)
After=network.target
[Service]
User=gitmapp
EnvironmentFile=$ENVF
ExecStart=$OPT/node/bin/node --no-warnings $DIR/server/server.mjs
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$DATA
[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload && systemctl enable -q gitmapp-api-dev

say "5/8 Veri: canlıdan ilk kopya"
if [ -f "$DATA/data.db" ]; then echo "Test verisi zaten var, korunuyor (yenilemek için: sudo gitmapp-dev-reset)."
else /usr/local/bin/gitmapp-dev-reset --yes; fi
systemctl restart gitmapp-api-dev
sleep 2; curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null || { journalctl -u gitmapp-api-dev -n 30 --no-pager; fail "Test API başlamadı."; }
echo "Test API çalışıyor."

say "6/8 nginx: dev, api-dev, app-dev (arama motorlarına kapalı, dev şifreli)"
mkdir -p "$CFG_DIR"
cat > "$CFG_DIR/config.js" <<'EOF'
window.GMS_CONFIG = { api: "https://api-dev.gitmapp.com", env: "test" };
document.addEventListener("DOMContentLoaded", function () {
  var b = document.createElement("div");
  b.textContent = "TEST ORTAMI";
  b.setAttribute("aria-hidden", "true");
  b.style.cssText = "position:fixed;left:12px;bottom:12px;z-index:2147483647;pointer-events:none;font:600 11px/1 system-ui,sans-serif;letter-spacing:.04em;padding:6px 9px;border-radius:7px;background:#17171a;color:#efe23a;box-shadow:0 2px 8px rgba(0,0,0,.25)";
  document.body.appendChild(b);
  document.title = "[TEST] " + document.title;
});
EOF
if [ ! -f /etc/nginx/gitmapp-dev.htpasswd ]; then
  PW=$(asks "  dev.gitmapp.com giriş şifresi belirleyin (kullanıcı adı: gitmapp): ")
  [ -n "$PW" ] || fail "Şifre boş olamaz."
  printf "gitmapp:%s\n" "$(openssl passwd -apr1 "$PW")" > /etc/nginx/gitmapp-dev.htpasswd
  chown root:www-data /etc/nginx/gitmapp-dev.htpasswd && chmod 640 /etc/nginx/gitmapp-dev.htpasswd
fi
cat > /etc/nginx/sites-available/dev.gitmapp.com <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name dev.gitmapp.com;
    root $DIR;
    index index.html;
    auth_basic "Gitmapp TEST";
    auth_basic_user_file /etc/nginx/gitmapp-dev.htpasswd;
    location = /config.js { alias $CFG_DIR/config.js; add_header Cache-Control "no-store"; }
    location / { try_files \$uri \$uri/ /index.html; }
    location ~ /\.(git|github) { deny all; return 404; }
    location /deploy/ { deny all; return 404; }
    add_header X-Robots-Tag "noindex, nofollow" always;
    add_header X-Content-Type-Options nosniff always;
    gzip on; gzip_types text/html text/css application/javascript application/json;
}
NGINX
for H in api-dev app-dev; do
cat > /etc/nginx/sites-available/$H.gitmapp.com <<NGINX
server {
    listen 80;
    listen [::]:80;
    server_name $H.gitmapp.com;
    client_max_body_size 6m;
    add_header X-Robots-Tag "noindex, nofollow" always;
    location / {
        proxy_pass http://127.0.0.1:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Forwarded-Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_read_timeout 300s;
        proxy_send_timeout 300s;
    }
}
NGINX
done
for H in "${HOSTS[@]}"; do ln -sf /etc/nginx/sites-available/$H.gitmapp.com /etc/nginx/sites-enabled/$H.gitmapp.com; done
if ! nginx -t; then for H in "${HOSTS[@]}"; do rm -f /etc/nginx/sites-enabled/$H.gitmapp.com; done; fail "nginx ayarı hatalı, test ayarı geri alındı. Canlıya dokunulmadı."; fi
systemctl reload nginx

say "7/8 DNS ve HTTPS"
for H in "${HOSTS[@]}"; do
  for i in $(seq 1 30); do IP=$(getent ahostsv4 "$H.gitmapp.com" 2>/dev/null | awk 'NR==1{print $1}' || true); [ "$IP" = "$SERVER_IP" ] && break; echo "  $H.gitmapp.com DNS bekleniyor… ($i/30)"; sleep 20; done
  [ "$IP" = "$SERVER_IP" ] || fail "$H.gitmapp.com A kaydı $SERVER_IP göstermiyor. hPanel › DNS'ten ekleyip betiği tekrar çalıştırın."
done
LE_EMAIL=$(grep -h '^ADMIN_EMAIL=' "$PROD_ENV" | cut -d= -f2 || true)
if [ -n "$LE_EMAIL" ]; then LE_ARGS=(-m "$LE_EMAIL"); else LE_ARGS=(--register-unsafely-without-email); fi
certbot --nginx -d dev.gitmapp.com -d api-dev.gitmapp.com -d app-dev.gitmapp.com --non-interactive --agree-tos "${LE_ARGS[@]}" --redirect --keep-until-expiring

say "8/8 Otomatik güncelleme (develop → test, 2 dakikada bir)"
echo "*/2 * * * * root /usr/local/bin/gitmapp-dev-update >> /var/log/gitmapp-dev.log 2>&1" > /etc/cron.d/gitmapp-dev && chmod 644 /etc/cron.d/gitmapp-dev
git -C "$DIR" tag -l 'dev-reset-*' | sort | tail -1 > "$DATA/.last-reset-tag" || true

say "TAMAM ✓"
/usr/local/bin/gitmapp-ortam
echo "Test sitesi: https://dev.gitmapp.com  (kullanıcı: gitmapp)"
echo "Komutlar: gitmapp-ortam · sudo gitmapp-dev-reset · tail -f /var/log/gitmapp-dev.log"
