#!/usr/bin/env bash
# ==============================================================================
# Gitmapp Hostinger VPS Kurulum & Otomatik Deploy Betiği (Ubuntu 22.04 / 24.04)
# ==============================================================================
# Bu betik sunucuda tek komutla şunları kurar ve yapılandırır:
#   1. Docker Engine + Docker Compose eklentisi
#   2. Caddy web sunucusu (otomatik Let's Encrypt SSL + ters vekil)
#   3. Node.js 22 + /opt/gitmapp-agent/server.js (GitHub Webhook & Deploy Ajanı)
#   4. systemd servisi (gitmapp-agent.service) — arka planda 7/24 çalışır
#
# Kullanım:
#   sudo bash scripts/setup-hostinger-vps.sh
#
# İsteğe bağlı ortam değişkenleri:
#   AGENT_PORT=9090                  # Webhook/Deploy ajan portu (varsayılan: 9090)
#   GITMAPP_WEBHOOK_SECRET="..."     # Boş bırakılırsa güvenli rastgele sır üretilir
#   CADDY_EMAIL="admin@alanadin.com" # Let's Encrypt bildirim e-postası (isteğe bağlı)
# ==============================================================================
set -euo pipefail

AGENT_DIR="/opt/gitmapp-agent"
APPS_DIR="/var/www/apps"
CADDY_SITES_DIR="/etc/caddy/sites"
CADDYFILE="/etc/caddy/Caddyfile"
AGENT_PORT="${AGENT_PORT:-9090}"
CADDY_EMAIL="${CADDY_EMAIL:-}"

say()  { echo -e "\n\033[1;36m==> $*\033[0m"; }
ok()   { echo -e "\033[1;32m  ✓ $*\033[0m"; }
warn() { echo -e "\033[1;33m  ! $*\033[0m"; }
fail() { echo -e "\033[1;31mHATA: $*\033[0m" >&2; exit 1; }

[ "$(id -u)" -eq 0 ] || fail "Bu betik root olarak çalıştırılmalıdır: sudo bash $0"
[ -f /etc/os-release ] || fail "/etc/os-release bulunamadı; Ubuntu tabanlı sunucu bekleniyor."
# shellcheck disable=SC1091
. /etc/os-release
if [ "${ID:-}" != "ubuntu" ] && [ "${ID_LIKE:-}" != *"ubuntu"* ] && [ "${ID_LIKE:-}" != *"debian"* ]; then
  warn "Ubuntu/Debian dışı dağıtım algılandı (${ID:-bilinmiyor}); devam ediliyor."
fi

export DEBIAN_FRONTEND=noninteractive

# ------------------------------------------------------------------------------
# 1. Temel paketler
# ------------------------------------------------------------------------------
say "1/6 Temel sistem paketleri güncelleniyor..."
apt-get update -qq
apt-get install -y -qq ca-certificates curl gnupg lsb-release git debian-keyring debian-archive-keyring apt-transport-https openssl
ok "Temel paketler hazır"

# ------------------------------------------------------------------------------
# 2. Docker & Docker Compose kurulumu
# ------------------------------------------------------------------------------
say "2/6 Docker Engine ve Docker Compose kuruluyor..."
if ! command -v docker >/dev/null 2>&1; then
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${ID:-ubuntu}/gpg" | gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg
  ARCH="$(dpkg --print-architecture)"
  CODENAME="${VERSION_CODENAME:-$(lsb_release -cs)}"
  echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/${ID:-ubuntu} ${CODENAME} stable" > /etc/apt/sources.list.d/docker.list
  apt-get update -qq
  apt-get install -y -qq docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  ok "Docker Engine ve Docker Compose kuruldu"
else
  if ! docker compose version >/dev/null 2>&1; then
    apt-get install -y -qq docker-compose-plugin || true
  fi
  ok "Docker zaten kurulu: $(docker --version)"
fi
systemctl enable --now docker
ok "Docker servisi aktif"

# ------------------------------------------------------------------------------
# 3. Caddy web sunucusu (Otomatik HTTPS / Let's Encrypt SSL + Reverse Proxy)
# ------------------------------------------------------------------------------
say "3/6 Caddy web sunucusu kuruluyor (Otomatik SSL + Ters Vekil)..."
if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq
  apt-get install -y -qq caddy
  ok "Caddy kuruldu: $(caddy version)"
else
  ok "Caddy zaten kurulu: $(caddy version)"
fi

mkdir -p "$CADDY_SITES_DIR"
if [ ! -f "$CADDYFILE" ]; then
  {
    if [ -n "$CADDY_EMAIL" ]; then
      printf "{\n\temail %s\n}\n\n" "$CADDY_EMAIL"
    fi
    printf "# Gitmapp otomatik alan adı yapılandırmaları\nimport %s/*.caddy\n" "$CADDY_SITES_DIR"
  } > "$CADDYFILE"
elif ! grep -q "import ${CADDY_SITES_DIR}/\*.caddy" "$CADDYFILE"; then
  printf "\n# Gitmapp otomatik alan adı yapılandırmaları\nimport %s/*.caddy\n" "$CADDY_SITES_DIR" >> "$CADDYFILE"
fi

caddy validate --config "$CADDYFILE" >/dev/null
systemctl enable --now caddy
systemctl reload caddy || systemctl restart caddy
ok "Caddy servisi aktif ve ${CADDY_SITES_DIR}/*.caddy izleniyor"

# ------------------------------------------------------------------------------
# 4. Node.js 22 kurulumu (Gitmapp Webhook & Deploy Ajanı için)
# ------------------------------------------------------------------------------
say "4/6 Node.js çalışma ortamı denetleniyor..."
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed -E 's/^v([0-9]+).*/\1/')"
  if [ "${NODE_MAJOR:-0}" -ge 20 ]; then
    NEED_NODE=0
    ok "Node.js zaten uygun sürümde: $(node -v)"
  fi
fi
if [ "$NEED_NODE" -eq 1 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y -qq nodejs
  ok "Node.js kuruldu: $(node -v)"
fi

# ------------------------------------------------------------------------------
# 5. Gitmapp Deploy & Webhook Ajanı (/opt/gitmapp-agent/server.js)
# ------------------------------------------------------------------------------
say "5/6 Gitmapp Deploy Ajanı (${AGENT_DIR}/server.js) oluşturuluyor..."
mkdir -p "$AGENT_DIR" "$APPS_DIR"

ENV_FILE="${AGENT_DIR}/.env"
if [ -f "$ENV_FILE" ] && grep -q '^WEBHOOK_SECRET=' "$ENV_FILE"; then
  WEBHOOK_SECRET="$(grep '^WEBHOOK_SECRET=' "$ENV_FILE" | head -n1 | cut -d= -f2-)"
  ok "Mevcut WEBHOOK_SECRET korundu (${ENV_FILE})"
else
  WEBHOOK_SECRET="${GITMAPP_WEBHOOK_SECRET:-$(openssl rand -hex 32)}"
  cat > "$ENV_FILE" <<EOF
PORT=${AGENT_PORT}
WEBHOOK_SECRET=${WEBHOOK_SECRET}
APPS_DIR=${APPS_DIR}
CADDY_SITES_DIR=${CADDY_SITES_DIR}
CADDYFILE=${CADDYFILE}
PORT_MIN=3100
PORT_MAX=3999
STATE_FILE=${AGENT_DIR}/apps.json
EOF
  chmod 600 "$ENV_FILE"
  ok "Yeni WEBHOOK_SECRET oluşturuldu ve ${ENV_FILE} dosyasına kaydedildi"
fi

cat > "${AGENT_DIR}/server.js" <<'AGENT_JS'
#!/usr/bin/env node
"use strict";

// Gitmapp Hostinger VPS Deploy & GitHub Webhook Ajanı (bağımlılıksız Node.js)
// - POST /deploy  : Gitmapp PublishDrawer'dan doğrudan tetiklenen canlı SSE deploy akışı
// - POST /webhook : GitHub push webhook'ları ile otomatik yeniden deploy
// - GET  /health  : Servis sağlık kontrolü

const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");
const { spawn, execFileSync } = require("node:child_process");

const PORT = Number(process.env.PORT || 9090);
const WEBHOOK_SECRET = String(process.env.WEBHOOK_SECRET || "").trim();
const APPS_DIR = process.env.APPS_DIR || "/var/www/apps";
const CADDY_SITES_DIR = process.env.CADDY_SITES_DIR || "/etc/caddy/sites";
const CADDYFILE = process.env.CADDYFILE || "/etc/caddy/Caddyfile";
const PORT_MIN = Number(process.env.PORT_MIN || 3100);
const PORT_MAX = Number(process.env.PORT_MAX || 3999);
const STATE_FILE = process.env.STATE_FILE || "/opt/gitmapp-agent/apps.json";

if (!WEBHOOK_SECRET || WEBHOOK_SECRET.length < 16) {
  console.error("WEBHOOK_SECRET en az 16 karakter olmalıdır.");
  process.exit(1);
}

fs.mkdirSync(APPS_DIR, { recursive: true });
fs.mkdirSync(CADDY_SITES_DIR, { recursive: true });

const activeDeploys = new Set();

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return { apps: {} };
  }
}

function saveState(state) {
  const tmp = STATE_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, STATE_FILE);
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a || ""), "utf8");
  const bb = Buffer.from(String(b || ""), "utf8");
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

function verifyAuth(req, rawBody) {
  const direct = req.headers["x-gitmapp-secret"] || "";
  if (direct && safeEqual(direct, WEBHOOK_SECRET)) return true;

  const auth = String(req.headers["authorization"] || "");
  if (auth.startsWith("Bearer ") && safeEqual(auth.slice(7).trim(), WEBHOOK_SECRET)) return true;

  const sig = String(req.headers["x-hub-signature-256"] || "");
  if (sig.startsWith("sha256=")) {
    const expected = "sha256=" + crypto.createHmac("sha256", WEBHOOK_SECRET).update(rawBody).digest("hex");
    if (safeEqual(sig, expected)) return true;
  }
  return false;
}

function sanitizeAppName(raw) {
  const s = String(raw || "").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
  if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(s)) return null;
  return s;
}

function sanitizeDomain(raw) {
  const d = String(raw || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  if (!d || d.length > 253) return null;
  if (!/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d)) return null;
  return d;
}

function sanitizeRepoUrl(raw) {
  const u = String(raw || "").trim();
  if (!/^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9._-]+\/[a-zA-Z0-9._-]+(?:\.git)?$/.test(u)) return null;
  return u.endsWith(".git") ? u : u + ".git";
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.once("listening", () => srv.close(() => resolve(true)));
    srv.listen(port, "127.0.0.1");
  });
}

async function allocatePort(appName, state) {
  const existing = state.apps[appName]?.port;
  if (existing && existing >= PORT_MIN && existing <= PORT_MAX) return existing;
  const used = new Set(Object.values(state.apps).map((a) => a.port));
  for (let p = PORT_MIN; p <= PORT_MAX; p++) {
    if (used.has(p)) continue;
    if (await isPortFree(p)) return p;
  }
  throw new Error(`Boş port bulunamadı (${PORT_MIN}-${PORT_MAX})`);
}

function runCmd(cmd, args, opts, onLine) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { ...opts, stdio: ["ignore", "pipe", "pipe"] });
    let buf = "";
    const flush = (chunk) => {
      buf += chunk.toString("utf8");
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || "";
      for (const line of lines) {
        const clean = line.replace(/(https:\/\/)[^@\s]+@/g, "$1***@").trimEnd();
        if (clean) onLine(clean);
      }
    };
    child.stdout.on("data", flush);
    child.stderr.on("data", flush);
    child.on("error", reject);
    child.on("close", (code) => {
      if (buf.trim()) onLine(buf.replace(/(https:\/\/)[^@\s]+@/g, "$1***@").trimEnd());
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args[0] || ""} çıkış kodu: ${code}`));
    });
  });
}

function writeEnvFile(appDir, envObj) {
  const lines = [];
  if (envObj && typeof envObj === "object") {
    for (const [k, v] of Object.entries(envObj)) {
      if (!/^[A-Z0-9_]{1,80}$/.test(k)) continue;
      if (v === undefined || v === null || v === "") continue;
      const val = String(v).replace(/\r?\n/g, " ");
      lines.push(`${k}=${/[\s"'$`]/.test(val) ? JSON.stringify(val) : val}`);
    }
  }
  const envPath = path.join(appDir, ".env");
  fs.writeFileSync(envPath, lines.join("\n") + (lines.length ? "\n" : ""), { mode: 0o600 });
  return envPath;
}

function ensureDockerfile(appDir, log, overridePort = 0) {
  const dfPath = path.join(appDir, "Dockerfile");
  if (fs.existsSync(dfPath)) return overridePort || detectContainerPort(fs.readFileSync(dfPath, "utf8"));

  const pkgPath = path.join(appDir, "package.json");
  if (fs.existsSync(pkgPath)) {
    let pkg = {};
    try { pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8")) || {}; } catch {}
    const scripts = pkg.scripts && typeof pkg.scripts === "object" ? pkg.scripts : {};
    const hasBuild = !!scripts.build;
    const hasStart = !!scripts.start;

    if (hasStart) {
      const port = overridePort || 3000;
      log("Dockerfile bulunamadı; Node.js / Next.js için otomatik Dockerfile oluşturuluyor...");
      const content = [
        "FROM node:22-alpine",
        "WORKDIR /app",
        "COPY package*.json ./",
        "RUN npm install --no-audit --no-fund",
        "COPY . .",
        ...(hasBuild ? ["RUN npm run build"] : []),
        "ENV NODE_ENV=production",
        `ENV PORT=${port}`,
        `EXPOSE ${port}`,
        'CMD ["npm", "start"]'
      ].join("\n") + "\n";
      fs.writeFileSync(dfPath, content, "utf8");
      return port;
    }

    if (hasBuild) {
      const port = overridePort || 80;
      log("Dockerfile bulunamadı; statik SPA (Vite/React/Vue/Astro) için 2 aşamalı Dockerfile oluşturuluyor...");
      const spaConf = [
        "server {",
        `  listen ${port};`,
        "  root /usr/share/nginx/html;",
        "  index index.html;",
        "  location / {",
        "    try_files $uri $uri/ /index.html;",
        "  }",
        "}"
      ].join("\n") + "\n";
      fs.writeFileSync(path.join(appDir, ".gitmapp-nginx.conf"), spaConf, "utf8");
      const content = [
        "FROM node:22-alpine AS builder",
        "WORKDIR /app",
        "COPY package*.json ./",
        "RUN npm install --no-audit --no-fund",
        "COPY . .",
        "RUN npm run build",
        "RUN mkdir -p /out && (test -d dist && cp -r dist/. /out/ || test -d build && cp -r build/. /out/ || test -d out && cp -r out/. /out/)",
        "FROM nginx:alpine",
        "COPY .gitmapp-nginx.conf /etc/nginx/conf.d/default.conf",
        "COPY --from=builder /out /usr/share/nginx/html",
        `EXPOSE ${port}`,
        'CMD ["nginx", "-g", "daemon off;"]'
      ].join("\n") + "\n";
      fs.writeFileSync(dfPath, content, "utf8");
      return port;
    }

    const port = overridePort || 3000;
    log("Dockerfile bulunamadı; Node.js için varsayılan Dockerfile oluşturuluyor...");
    const content = [
      "FROM node:22-alpine",
      "WORKDIR /app",
      "COPY package*.json ./",
      "RUN npm install --no-audit --no-fund",
      "COPY . .",
      "ENV NODE_ENV=production",
      `ENV PORT=${port}`,
      `EXPOSE ${port}`,
      'CMD ["npm", "start"]'
    ].join("\n") + "\n";
    fs.writeFileSync(dfPath, content, "utf8");
    return port;
  }

  const port = overridePort || 80;
  log("Dockerfile bulunamadı; statik web uygulaması için nginx:alpine Dockerfile oluşturuluyor...");
  const staticDf = [
    "FROM nginx:alpine",
    "COPY . /usr/share/nginx/html",
    "RUN rm -f /usr/share/nginx/html/.env /usr/share/nginx/html/Dockerfile",
    `EXPOSE ${port}`,
    'CMD ["nginx", "-g", "daemon off;"]'
  ].join("\n") + "\n";
  fs.writeFileSync(dfPath, staticDf, "utf8");
  return port;
}

function detectContainerPort(dockerfileText) {
  const m = String(dockerfileText || "").match(/^\s*EXPOSE\s+(\d{2,5})/im);
  if (m) {
    const p = Number(m[1]);
    if (p > 0 && p < 65536) return p;
  }
  return 3000;
}

function configureCaddy(appName, domain, port) {
  const siteFile = path.join(CADDY_SITES_DIR, `${appName}.caddy`);
  const backup = fs.existsSync(siteFile) ? fs.readFileSync(siteFile, "utf8") : null;
  const block = [
    `# Gitmapp uygulaması: ${appName}`,
    `${domain} {`,
    `    encode gzip zstd`,
    `    reverse_proxy localhost:${port}`,
    `}`,
    ""
  ].join("\n");

  fs.writeFileSync(siteFile, block, "utf8");
  try {
    execFileSync("caddy", ["validate", "--config", CADDYFILE], { stdio: "pipe" });
    execFileSync("systemctl", ["reload", "caddy"], { stdio: "pipe" });
  } catch (err) {
    if (backup !== null) fs.writeFileSync(siteFile, backup, "utf8");
    else fs.rmSync(siteFile, { force: true });
    throw new Error("Caddy yapılandırması doğrulanamadı: " + (err.stderr?.toString() || err.message));
  }
}

async function deployApp(payload, emit) {
  const appName = sanitizeAppName(payload.appName);
  const domain = sanitizeDomain(payload.domain);
  const repoUrl = sanitizeRepoUrl(payload.repoUrl);
  const branch = /^[a-zA-Z0-9._/-]{1,80}$/.test(String(payload.branch || "")) ? String(payload.branch) : "main";
  const gitToken = typeof payload.gitToken === "string" ? payload.gitToken.trim() : "";

  if (!appName) throw new Error("Geçersiz uygulama adı (appName).");
  if (!domain) throw new Error("Geçersiz alan adı (domain).");
  if (!repoUrl) throw new Error("Geçersiz GitHub repo adresi (repoUrl).");
  if (activeDeploys.has(appName)) throw new Error(`${appName} için başka bir deploy zaten çalışıyor.`);

  activeDeploys.add(appName);
  const log = (line) => emit({ type: "log", line });

  try {
    const state = loadState();
    const appDir = path.join(APPS_DIR, appName);
    const cloneUrl = gitToken
      ? repoUrl.replace(/^https:\/\//, `https://x-access-token:${encodeURIComponent(gitToken)}@`)
      : repoUrl;

    // 1. Repo çek / güncelle
    emit({ type: "step", step: 2, status: "running", title: "Adım 2: Docker Build Alınıyor", detail: "Depo sunucuya çekiliyor..." });
    if (fs.existsSync(path.join(appDir, ".git"))) {
      log(`Depo güncelleniyor: ${appDir}`);
      await runCmd("git", ["-C", appDir, "remote", "set-url", "origin", cloneUrl], {}, log);
      await runCmd("git", ["-C", appDir, "fetch", "--depth", "1", "origin", branch], {}, log);
      await runCmd("git", ["-C", appDir, "reset", "--hard", "FETCH_HEAD"], {}, log);
      await runCmd("git", ["-C", appDir, "remote", "set-url", "origin", repoUrl], {}, log);
    } else {
      fs.rmSync(appDir, { recursive: true, force: true });
      log(`Depo klonlanıyor: ${repoUrl} -> ${appDir}`);
      await runCmd("git", ["clone", "--depth", "1", "--branch", branch, cloneUrl, appDir], {}, log);
      if (gitToken) {
        await runCmd("git", ["-C", appDir, "remote", "set-url", "origin", repoUrl], {}, log);
      }
    }

    // 2. .env dosyasını yaz
    const envPath = writeEnvFile(appDir, payload.env);
    log(`.env dosyası yazıldı (${Object.keys(payload.env || {}).length} değişken)`);

    // 3. Dockerfile ve port hazırla
    const rawOverride = Number(payload.containerPort || 0);
    const overridePort = Number.isInteger(rawOverride) && rawOverride >= 1 && rawOverride <= 65535 ? rawOverride : 0;
    const containerPort = ensureDockerfile(appDir, log, overridePort);
    const hostPort = await allocatePort(appName, state);
    const imageTag = `gitmapp-${appName}:latest`;
    const containerName = `gitmapp-${appName}`;

    // 4. Docker build & run
    log(`Docker imajı derleniyor (${imageTag})...`);
    await runCmd("docker", ["build", "-t", imageTag, appDir], {}, log);

    log(`Eski konteyner temizleniyor (${containerName})...`);
    await runCmd("docker", ["rm", "-f", containerName], {}, () => {}).catch(() => {});

    log(`Konteyner başlatılıyor (127.0.0.1:${hostPort} -> ${containerPort})...`);
    await runCmd(
      "docker",
      [
        "run", "-d",
        "--restart", "always",
        "--name", containerName,
        "--env-file", envPath,
        "-p", `127.0.0.1:${hostPort}:${containerPort}`,
        imageTag
      ],
      {},
      log
    );

    // Yerel TCP hazırlık kontrolü (en fazla 4 sn, ölümcül değil)
    let portReady = false;
    for (let i = 0; i < 8; i++) {
      portReady = await new Promise((resolve) => {
        const s = net.connect({ host: "127.0.0.1", port: hostPort });
        s.setTimeout(500, () => { s.destroy(); resolve(false); });
        s.on("connect", () => { s.destroy(); resolve(true); });
        s.on("error", () => { s.destroy(); resolve(false); });
      });
      if (portReady) break;
      await new Promise((r) => setTimeout(r, 500));
    }
    log(portReady ? `Konteyner yerel portta hazır (127.0.0.1:${hostPort})` : `Uyarı: konteyner portu (${hostPort}) henüz yanıt vermedi; logları kontrol et.`);

    emit({ type: "step", step: 2, status: "done", title: "Adım 2: Docker Build Tamamlandı", detail: `Konteyner localhost:${hostPort} üzerinde çalışıyor` });

    // 5. Caddy reverse proxy + otomatik Let's Encrypt SSL
    emit({ type: "step", step: 3, status: "running", title: "Adım 3: SSL Sertifikası ve Domain Bağlanıyor", detail: `${domain} -> localhost:${hostPort}` });
    configureCaddy(appName, domain, hostPort);
    log(`Caddy güncellendi ve yeniden yüklendi: https://${domain}`);

    state.apps[appName] = {
      appName,
      domain,
      repoUrl,
      branch,
      port: hostPort,
      containerPort,
      updatedAt: new Date().toISOString()
    };
    saveState(state);

    emit({ type: "step", step: 3, status: "done", title: "Adım 3: SSL Sertifikası ve Domain Aktif", detail: `https://${domain}` });
    return { ok: true, appName, domain, port: hostPort, url: `https://${domain}` };
  } finally {
    activeDeploys.delete(appName);
  }
}

function readBody(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > limit) {
        req.destroy();
        return reject(new Error("İstek gövdesi çok büyük"));
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    const state = loadState();
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ ok: true, service: "gitmapp-agent", version: "2.0", apps: Object.keys(state.apps || {}).length }));
  }

  if (req.method !== "POST" || (url.pathname !== "/deploy" && url.pathname !== "/webhook")) {
    res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Bulunamadı" }));
  }

  let rawBody;
  try {
    rawBody = await readBody(req);
  } catch (err) {
    res.writeHead(413, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: err.message }));
  }

  if (!verifyAuth(req, rawBody)) {
    res.writeHead(401, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Yetkisiz istek (Webhook Secret doğrulanamadı)" }));
  }

  let body;
  try {
    body = JSON.parse(rawBody.toString("utf8") || "{}");
  } catch {
    res.writeHead(400, { "Content-Type": "application/json; charset=utf-8" });
    return res.end(JSON.stringify({ error: "Geçersiz JSON gövdesi" }));
  }

  // GitHub push webhook'u geldiyse kayıtlı uygulama eşleşmesini bul
  if (req.headers["x-github-event"] === "push" && body.repository) {
    const repoClone = String(body.repository.clone_url || "").toLowerCase();
    const state = loadState();
    const match = Object.values(state.apps || {}).find((a) => String(a.repoUrl || "").toLowerCase() === repoClone);
    if (!match) {
      res.writeHead(202, { "Content-Type": "application/json; charset=utf-8" });
      return res.end(JSON.stringify({ ok: true, skipped: true, reason: "Bu repo henüz Gitmapp üzerinden sunucuya bağlanmadı." }));
    }
    body = { ...match, env: undefined };
  }

  const wantsStream = String(req.headers["accept"] || "").includes("text/event-stream");
  const logs = [];
  const emit = (ev) => {
    if (wantsStream) {
      if (!res.destroyed && !res.writableEnded) {
        res.write("data: " + JSON.stringify(ev) + "\n\n");
      }
    } else {
      logs.push(ev);
    }
  };

  if (wantsStream) {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive"
    });
  }

  try {
    const result = await deployApp(body, emit);
    if (wantsStream) {
      emit({ type: "done", ...result });
      res.end();
    } else {
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ...result, logs }));
    }
  } catch (err) {
    const message = err && err.message ? err.message : String(err);
    if (wantsStream) {
      emit({ type: "error", error: message });
      res.end();
    } else {
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: false, error: message, logs }));
    }
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Gitmapp Deploy Ajanı 0.0.0.0:${PORT} üzerinde dinliyor`);
});
AGENT_JS

chmod 755 "${AGENT_DIR}/server.js"
ok "Ajan kodu yazıldı: ${AGENT_DIR}/server.js"

# ------------------------------------------------------------------------------
# 6. systemd servisi & güvenlik duvarı (UFW)
# ------------------------------------------------------------------------------
say "6/6 gitmapp-agent systemd servisi yapılandırılıyor..."
cat > /etc/systemd/system/gitmapp-agent.service <<EOF
[Unit]
Description=Gitmapp Hostinger VPS Deploy & GitHub Webhook Ajanı
After=network-online.target docker.service caddy.service
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${AGENT_DIR}
EnvironmentFile=${ENV_FILE}
ExecStart=$(command -v node) ${AGENT_DIR}/server.js
Restart=always
RestartSec=3
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now gitmapp-agent.service
systemctl restart gitmapp-agent.service

if command -v ufw >/dev/null 2>&1 && ufw status 2>/dev/null | grep -q "Status: active"; then
  ufw allow 22/tcp >/dev/null || true
  ufw allow 80/tcp >/dev/null || true
  ufw allow 443/tcp >/dev/null || true
  ufw allow "${AGENT_PORT}/tcp" >/dev/null || true
  ok "UFW güvenlik duvarı kuralları güncellendi (22, 80, 443, ${AGENT_PORT})"
fi

SERVER_IP="$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"

echo ""
echo "=============================================================================="
echo "  Gitmapp Hostinger VPS Kurulumu Tamamlandı!"
echo "=============================================================================="
echo "  VPS IP Adresi   : ${SERVER_IP}"
echo "  Agent URL       : http://${SERVER_IP}:${AGENT_PORT}/deploy"
echo "  Webhook Secret  : ${WEBHOOK_SECRET}"
echo "  Sağlık Kontrolü : http://${SERVER_IP}:${AGENT_PORT}/health"
echo ""
echo "  Hostinger DNS Zone Ayarı:"
echo "    Tür: A   |   Ad: @   |   Değer: ${SERVER_IP}"
echo ""
echo "  Servis Durumu   : systemctl status gitmapp-agent --no-pager"
echo "  Canlı Loglar    : journalctl -u gitmapp-agent -f"
echo "=============================================================================="
