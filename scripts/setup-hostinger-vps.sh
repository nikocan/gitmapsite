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
      const val = String(v).replace(/[\r\n]+/g, " ");
      lines.push(`${k}=${val}`);
    }
  }
  const envPath = path.join(appDir, ".env");
  fs.writeFileSync(envPath, lines.join("\n") + (lines.length ? "\n" : ""), { mode: 0o600 });
  return envPath;
}

// <gm-detect>
function gmDetectProject(files, read) {
  const has = (p) => files.has(p);
  const txt = (p) => { try { return String(read(p) || ""); } catch { return ""; } };
  const json = (p) => { try { return JSON.parse(txt(p) || "null"); } catch { return null; } };
  const notes = [];
  const out = (kind, label, port, lines, extra) => ({ kind, label, port, dockerfile: lines.join("\n") + "\n", notes, ...(extra || {}) });
  const procfileWeb = () => {
    const m = /^web:\s*(.+)$/m.exec(txt("Procfile"));
    return m ? m[1].trim().replace(/\$\{?PORT\}?/g, "$PORT") : "";
  };
  const shellCmd = (cmd) => 'CMD ["sh", "-c", ' + JSON.stringify(cmd) + "]";

  if (has("Dockerfile")) {
    const m = /^\s*EXPOSE\s+(\d{2,5})/im.exec(txt("Dockerfile"));
    return { kind: "docker", label: "Hazır Dockerfile", port: m ? Number(m[1]) : 80, dockerfile: null, notes };
  }

  // Deno
  if (has("deno.json") || has("deno.jsonc")) {
    const cfg = json("deno.json") || {};
    const entry = ["main.ts", "server.ts", "mod.ts", "main.js"].find(has);
    const cmd = cfg.tasks && cfg.tasks.start ? "deno task start" : entry ? "deno run -A " + entry : "";
    if (!cmd) return { error: "Deno projesi bulundu ama başlatma komutu yok. deno.json içine \"tasks\": { \"start\": \"...\" } ekle." };
    return out("deno", "Deno", 8000, [
      "FROM denoland/deno:2.1.4", "WORKDIR /app", "COPY . .", "RUN deno cache " + (entry || "main.ts") + " || true",
      "ENV PORT=8000", "EXPOSE 8000", shellCmd(cmd)
    ]);
  }

  // Node.js / Bun
  if (has("package.json")) {
    const pkg = json("package.json") || {};
    const scripts = pkg.scripts || {};
    const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
    const bun = has("bun.lockb") || has("bun.lock");
    const pm = bun ? "bun" : has("pnpm-lock.yaml") ? "pnpm" : has("yarn.lock") ? "yarn" : "npm";
    const install = { bun: "bun install", pnpm: "corepack enable && pnpm install --frozen-lockfile", yarn: "corepack enable && yarn install --frozen-lockfile", npm: has("package-lock.json") ? "npm ci --no-audit --no-fund" : "npm install --no-audit --no-fund" }[pm];
    const run = (s) => (pm === "npm" ? "npm run " : pm + " run ") + s;
    const entry = [pkg.main, "server.js", "server.mjs", "index.js", "index.mjs", "app.js"].filter(Boolean).find(has);
    let start = "";
    if (scripts.start) start = pm === "npm" ? "npm start" : pm + " run start";
    else if (deps.next) start = "npx next start -p $PORT";
    else if (procfileWeb()) start = procfileWeb();
    else if (entry) start = (bun ? "bun " : "node ") + entry;
    const base = bun ? "oven/bun:1" : "node:22-alpine";
    if (start) {
      if (!scripts.start) notes.push("package.json içinde start komutu yoktu; \"" + start + "\" ile başlatılıyor.");
      return out(bun ? "bun" : deps.next ? "nextjs" : "node", bun ? "Bun" : deps.next ? "Next.js" : "Node.js", 3000, [
        "FROM " + base, "WORKDIR /app", "COPY . .", "RUN " + install,
        ...(scripts.build ? ["RUN " + run("build")] : []),
        "ENV NODE_ENV=production", "ENV PORT=3000", "EXPOSE 3000", shellCmd(start)
      ]);
    }
    if (scripts.build) {
      const dir = deps.vite || deps["@vitejs/plugin-react"] ? "dist" : deps["react-scripts"] ? "build" : deps.astro ? "dist" : "dist";
      notes.push("Sunucu komutu yok; proje derlenip " + dir + "/ klasörü statik olarak yayınlanıyor.");
      return out("node-static", "Derlenmiş statik site (" + dir + "/)", 80, [
        "FROM " + base + " AS build", "WORKDIR /app", "COPY . .", "RUN " + install, "RUN " + run("build"),
        "FROM nginx:alpine", "COPY --from=build /app/" + dir + " /usr/share/nginx/html",
        "EXPOSE 80", 'CMD ["nginx", "-g", "daemon off;"]'
      ]);
    }
    return { error: "package.json var ama başlatma yolu bulunamadı. \"start\" ya da \"build\" komutu ekle veya server.js / index.js dosyası koy." };
  }

  // Python
  if (has("requirements.txt") || has("pyproject.toml") || has("Pipfile") || has("manage.py")) {
    const reqs = (txt("requirements.txt") + "\n" + txt("pyproject.toml") + "\n" + txt("Pipfile")).toLowerCase();
    const mod = ["main.py", "app.py", "server.py", "wsgi.py"].find(has);
    const modName = mod ? mod.replace(/\.py$/, "") : "app";
    let cmd = procfileWeb();
    let label = "Python";
    if (!cmd && has("manage.py")) {
      const wsgi = [...files].find((f) => /^[\w-]+\/wsgi\.py$/.test(f));
      cmd = wsgi ? "gunicorn -b 0.0.0.0:$PORT " + wsgi.split("/")[0] + ".wsgi" : "python manage.py runserver 0.0.0.0:$PORT";
      label = "Django";
    } else if (!cmd && /fastapi|starlette|uvicorn/.test(reqs)) {
      cmd = "uvicorn " + modName + ":app --host 0.0.0.0 --port $PORT";
      label = "FastAPI";
    } else if (!cmd && /flask/.test(reqs)) {
      cmd = "gunicorn -b 0.0.0.0:$PORT " + modName + ":app";
      label = "Flask";
    } else if (!cmd && mod) {
      cmd = "python " + mod;
    }
    if (!cmd) return { error: "Python projesi bulundu ama başlatılacak dosya yok. main.py / app.py ekle ya da Procfile içine \"web: ...\" satırı yaz." };
    const install = has("requirements.txt") ? "pip install --no-cache-dir -r requirements.txt"
      : has("pyproject.toml") ? "pip install --no-cache-dir ." : "pip install --no-cache-dir pipenv && pipenv install --system --deploy";
    const extras = [];
    if (/gunicorn/.test(cmd) && !/gunicorn/.test(reqs)) extras.push("gunicorn");
    if (/uvicorn/.test(cmd) && !/uvicorn/.test(reqs)) extras.push("uvicorn");
    if (extras.length) notes.push("Bağımlılıklarda yoktu, eklendi: " + extras.join(", "));
    return out("python", label, 8000, [
      "FROM python:3.12-slim", "WORKDIR /app", "ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1",
      "COPY . .", "RUN " + install, ...(extras.length ? ["RUN pip install --no-cache-dir " + extras.join(" ")] : []),
      "ENV PORT=8000", "EXPOSE 8000", shellCmd(cmd)
    ]);
  }

  // PHP
  if (has("composer.json") || has("index.php") || has("artisan")) {
    const laravel = has("artisan");
    const root = laravel || has("public/index.php") ? "/var/www/html/public" : "/var/www/html";
    return out("php", laravel ? "Laravel (PHP)" : "PHP", 80, [
      "FROM php:8.3-apache",
      "RUN docker-php-ext-install pdo pdo_mysql && a2enmod rewrite",
      ...(has("composer.json") ? ["COPY --from=composer:2 /usr/bin/composer /usr/bin/composer", "RUN apt-get update && apt-get install -y --no-install-recommends unzip git && rm -rf /var/lib/apt/lists/*"] : []),
      "WORKDIR /var/www/html", "COPY . .",
      ...(has("composer.json") ? ["RUN composer install --no-dev --optimize-autoloader --no-interaction"] : []),
      "ENV APACHE_DOCUMENT_ROOT=" + root,
      "RUN sed -ri -e 's!/var/www/html!${APACHE_DOCUMENT_ROOT}!g' /etc/apache2/sites-available/*.conf && chown -R www-data:www-data /var/www/html",
      "EXPOSE 80"
    ]);
  }

  // Go
  if (has("go.mod")) {
    return out("go", "Go", 8080, [
      "FROM golang:1.23-alpine AS build", "WORKDIR /src", "COPY . .",
      "RUN go mod download && CGO_ENABLED=0 go build -o /app/server .",
      "FROM alpine:3.20", "RUN apk add --no-cache ca-certificates", "WORKDIR /app",
      "COPY --from=build /app/server /app/server", "ENV PORT=8080", "EXPOSE 8080", 'CMD ["/app/server"]'
    ]);
  }

  // Statik site
  const staticDir = ["index.html", "public/index.html", "dist/index.html", "build/index.html", "docs/index.html"].find(has);
  if (staticDir) {
    const dir = staticDir.includes("/") ? staticDir.split("/")[0] + "/" : ".";
    return out("static", "Statik site", 80, [
      "FROM nginx:alpine", "COPY " + dir + " /usr/share/nginx/html",
      "RUN rm -f /usr/share/nginx/html/.env /usr/share/nginx/html/Dockerfile",
      "EXPOSE 80", 'CMD ["nginx", "-g", "daemon off;"]'
    ]);
  }
  return { error: "Proje türü tanınamadı. Depoya Dockerfile, package.json, requirements.txt, composer.json, go.mod ya da index.html ekle." };
}
// </gm-detect>

function listAgentFiles(appDir) {
  const files = new Set();
  for (const e of fs.readdirSync(appDir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    if (e.isFile()) files.add(e.name);
    else if (e.isDirectory()) {
      try {
        for (const c of fs.readdirSync(path.join(appDir, e.name), { withFileTypes: true })) {
          if (c.isFile()) files.add(e.name + "/" + c.name);
        }
      } catch {}
    }
  }
  return files;
}

function ensureDockerfile(appDir, log) {
  const res = gmDetectProject(listAgentFiles(appDir), (p) => fs.readFileSync(path.join(appDir, p), "utf8").slice(0, 200000));
  if (res.error) throw new Error(res.error);
  log(`Proje türü: ${res.label} (port ${res.port})`);
  for (const n of res.notes || []) log("Not: " + n);
  if (res.dockerfile) {
    fs.writeFileSync(path.join(appDir, "Dockerfile"), res.dockerfile, "utf8");
    log("Bu proje türü için Dockerfile otomatik oluşturuldu.");
  }
  return res.kind === "docker" ? detectContainerPort(fs.readFileSync(path.join(appDir, "Dockerfile"), "utf8")) : res.port;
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

    // 2. .env dosyasını yaz (webhook push'unda payload.env undefined ise mevcut .env korunur)
    const envPath = path.join(appDir, ".env");
    if (payload.env !== undefined && payload.env !== null) {
      writeEnvFile(appDir, payload.env);
      log(`.env dosyası yazıldı (${Object.keys(payload.env || {}).length} değişken)`);
    } else if (!fs.existsSync(envPath)) {
      fs.writeFileSync(envPath, "", { mode: 0o600 });
      log(".env dosyası bulunamadı; boş .env oluşturuldu");
    } else {
      log("Mevcut .env dosyası korundu");
    }

    // 3. Dockerfile ve port hazırla
    const containerPort = ensureDockerfile(appDir, log);
    const hostPort = await allocatePort(appName, state);
    const imageTag = `gitmapp-${appName}:latest`;
    const containerName = `gitmapp-${appName}`;
    const dataVolume = `gitmapp-data-${appName}`;

    // 4. Docker build & run
    log(`Docker imajı derleniyor (${imageTag})...`);
    await runCmd("docker", ["build", "-t", imageTag, appDir], {}, log);

    log(`Eski konteyner temizleniyor (${containerName})...`);
    await runCmd("docker", ["rm", "-f", containerName], {}, () => {}).catch(() => {});

    log(`Konteyner başlatılıyor (127.0.0.1:${hostPort} -> ${containerPort}, kalıcı veri: ${dataVolume})...`);
    await runCmd(
      "docker",
      [
        "run", "-d",
        "--restart", "always",
        "--name", containerName,
        "--env-file", envPath,
        "-v", `${dataVolume}:/data`,
        "-p", `127.0.0.1:${hostPort}:${containerPort}`,
        imageTag
      ],
      {},
      log
    );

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
    return res.end(JSON.stringify({ ok: true, service: "gitmapp-agent", version: 2, detect: ["node", "nextjs", "bun", "deno", "python", "php", "go", "static", "docker"], apps: Object.keys(state.apps || {}).length }));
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
