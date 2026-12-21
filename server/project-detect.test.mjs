import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { detectProject, listProjectFiles } from "./project-detect.mjs";

const make = (map) => [new Set(Object.keys(map)), (p) => map[p] ?? null];
const det = (map) => detectProject(...make(map));

test("hazır Dockerfile korunur ve EXPOSE portu okunur", () => {
  const r = det({ Dockerfile: "FROM x\nEXPOSE 5000\n", "package.json": "{}" });
  assert.equal(r.kind, "docker");
  assert.equal(r.port, 5000);
  assert.equal(r.dockerfile, null);
});

test("Node: start komutu varsa npm start, lock dosyası varsa npm ci", () => {
  const r = det({ "package.json": JSON.stringify({ scripts: { start: "node s.js", build: "x" } }), "package-lock.json": "{}" });
  assert.equal(r.kind, "node");
  assert.match(r.dockerfile, /npm ci/);
  assert.match(r.dockerfile, /RUN npm run build/);
  assert.match(r.dockerfile, /npm start/);
});

test("Node: start yoksa server.js ile başlatılır ve not düşülür", () => {
  const r = det({ "package.json": "{}", "server.js": "" });
  assert.match(r.dockerfile, /node server\.js/);
  assert.equal(r.notes.length, 1);
});

test("Next.js start komutu yoksa next start kullanılır", () => {
  const r = det({ "package.json": JSON.stringify({ dependencies: { next: "15" }, scripts: { build: "next build" } }) });
  assert.equal(r.kind, "nextjs");
  assert.match(r.dockerfile, /next start -p \$PORT/);
});

test("Vite: yalnız build varsa dist/ statik yayınlanır", () => {
  const r = det({ "package.json": JSON.stringify({ devDependencies: { vite: "5" }, scripts: { build: "vite build" } }) });
  assert.equal(r.kind, "node-static");
  assert.match(r.dockerfile, /COPY --from=build \/app\/dist/);
});

test("Bun ve pnpm paket yöneticileri tanınır", () => {
  assert.equal(det({ "package.json": JSON.stringify({ scripts: { start: "bun run x" } }), "bun.lockb": "" }).kind, "bun");
  assert.match(det({ "package.json": JSON.stringify({ scripts: { start: "x" } }), "pnpm-lock.yaml": "" }).dockerfile, /pnpm install/);
});

test("Node: başlatma yolu yoksa açıklayıcı hata döner", () => {
  assert.match(det({ "package.json": "{}" }).error, /start/);
});

test("Python: FastAPI, Flask, Django ve Procfile", () => {
  const fa = det({ "requirements.txt": "fastapi\n", "main.py": "" });
  assert.equal(fa.label, "FastAPI");
  assert.match(fa.dockerfile, /uvicorn main:app --host 0.0.0.0 --port \$PORT/);
  assert.match(fa.dockerfile, /pip install --no-cache-dir uvicorn/);
  const fl = det({ "requirements.txt": "flask\ngunicorn\n", "app.py": "" });
  assert.equal(fl.label, "Flask");
  assert.doesNotMatch(fl.dockerfile, /pip install --no-cache-dir gunicorn/);
  const dj = det({ "requirements.txt": "django\n", "manage.py": "", "shop/wsgi.py": "" });
  assert.match(dj.dockerfile, /gunicorn -b 0.0.0.0:\$PORT shop\.wsgi/);
  const pf = det({ "requirements.txt": "x\n", Procfile: "web: python run.py --port $PORT\n" });
  assert.match(pf.dockerfile, /python run\.py --port \$PORT/);
  assert.match(det({ "requirements.txt": "x\n" }).error, /Procfile/);
});

test("PHP ve Laravel belge kökü", () => {
  const php = det({ "index.php": "<?php" });
  assert.equal(php.kind, "php");
  assert.match(php.dockerfile, /APACHE_DOCUMENT_ROOT=\/var\/www\/html\n/);
  const lv = det({ "composer.json": "{}", artisan: "", "public/index.php": "" });
  assert.equal(lv.label, "Laravel (PHP)");
  assert.match(lv.dockerfile, /composer install/);
  assert.match(lv.dockerfile, /html\/public/);
});

test("Go çok aşamalı derleme", () => {
  const r = det({ "go.mod": "module x" });
  assert.equal(r.kind, "go");
  assert.equal(r.port, 8080);
  assert.match(r.dockerfile, /go build/);
});

test("Deno ve statik site, tanınmayan proje", () => {
  assert.match(det({ "deno.json": JSON.stringify({ tasks: { start: "deno run x" } }) }).dockerfile, /deno task start/);
  assert.match(det({ "public/index.html": "" }).dockerfile, /COPY public\//);
  assert.match(det({ "README.md": "" }).error, /tanınamadı/);
});

test("listProjectFiles node_modules ve derin yolları eler", () => {
  const s = listProjectFiles(["a.js", "node_modules/x.js", "src/b.js", "src/deep/c.js", "./d.py"]);
  assert.deepEqual([...s].sort(), ["a.js", "d.py", "src/b.js"]);
});

test("VPS ajanındaki kopya modülle birebir aynı ve aynı sonucu verir", () => {
  const mod = fs.readFileSync(new URL("./project-detect.mjs", import.meta.url), "utf8");
  const sh = fs.readFileSync(new URL("../scripts/setup-hostinger-vps.sh", import.meta.url), "utf8");
  const cut = (s) => s.slice(s.indexOf("// <gm-detect>"), s.indexOf("// </gm-detect>"));
  assert.ok(cut(mod).length > 1000);
  assert.equal(cut(sh), cut(mod), "scripts/setup-hostinger-vps.sh içindeki gmDetectProject güncellenmeli");
  const ctx = {};
  vm.runInNewContext(cut(sh) + "\nthis.f = gmDetectProject;", ctx);
  const fx = { "requirements.txt": "flask", "app.py": "" };
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.f(...make(fx)))), JSON.parse(JSON.stringify(det(fx))));
});
