// Proje türü tanıma: depodaki dosyalara bakıp çalışan bir Dockerfile üretir.
// Aynı fonksiyon VPS ajanında (scripts/setup-hostinger-vps.sh) birebir kopya olarak durur;
// project-detect.test.mjs iki kopyanın aynı kaldığını denetler. Yalnız saf JavaScript, bağımlılık yok.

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

export const detectProject = gmDetectProject;

// Bir klasörün ilk iki seviyesindeki dosyaları listeler (node_modules/.git hariç).
export function listProjectFiles(entries) {
  const set = new Set();
  for (const e of entries || []) {
    const p = String(e || "").replace(/^\.\/+/, "").replace(/\\/g, "/");
    if (!p || p.split("/").length > 2 || /(^|\/)(node_modules|\.git)(\/|$)/.test(p)) continue;
    set.add(p);
  }
  return set;
}

export const SUPPORTED_KINDS = [
  { kind: "node", label: "Node.js" }, { kind: "nextjs", label: "Next.js" }, { kind: "bun", label: "Bun" },
  { kind: "deno", label: "Deno" }, { kind: "python", label: "Python" }, { kind: "php", label: "PHP" },
  { kind: "go", label: "Go" }, { kind: "static", label: "Statik site" }, { kind: "docker", label: "Dockerfile" }
];
