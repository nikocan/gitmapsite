import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import {
  appUsesFullstackBackend,
  buildFullstackProjectFiles,
  buildZipBuffer,
  verifyFullstackSandbox,
} from "./fullstack-bundle.mjs";
import { registerHostingerDeploy } from "./hostinger-deploy.mjs";

const FULLSTACK_HTML = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Anne Günlüğü</title></head><body>
<h1>Anne Günlüğü</h1><script>
const col = window.GitmappDB.privateCollection("my_kicks");
window.GitmappAuth.me().then(() => col.list());
</script></body></html>`;

test("appUsesFullstackBackend ve buildFullstackProjectFiles 8 sıfır-bağımlılıklı dosya üretir", () => {
  assert.equal(appUsesFullstackBackend(FULLSTACK_HTML), true);
  assert.equal(appUsesFullstackBackend("<!doctype html><html><body><h1>Sade site</h1></body></html>"), false);

  const files = buildFullstackProjectFiles({ title: "Anne Günlüğü", slug: "anne-gunlugu", html: FULLSTACK_HTML });
  const names = files.map((f) => f.path);
  assert.deepEqual(names, [
    "package.json",
    "public/index.html",
    "server.mjs",
    "server.test.mjs",
    "Dockerfile",
    "docker-compose.yml",
    ".env.example",
    "README.md",
  ]);
  const pkg = JSON.parse(files.find((f) => f.path === "package.json").content);
  assert.equal(pkg.type, "module");
  assert.equal(pkg.dependencies, undefined);
  assert.match(files.find((f) => f.path === "Dockerfile").content, /FROM node:22-alpine/);
  assert.match(files.find((f) => f.path === "docker-compose.yml").content, /app_data:\/data/);
});

test("verifyFullstackSandbox bağımsız Node 22 + SQLite + GitmappAuth sunucusunu izole ortamda gerçekten test eder", async () => {
  const files = buildFullstackProjectFiles({ title: "Anne Günlüğü", slug: "anne-gunlugu", html: FULLSTACK_HTML });
  const res = await verifyFullstackSandbox(files, { timeoutMs: 25000 });
  assert.equal(res.ok, true, res.output);
  assert.equal(res.exitCode, 0);
  assert.equal(res.mode, "node-sandbox");
  assert.equal(res.filesCount, 8);
  assert.ok(res.passed >= 1, "en az 1 TAP testi geçmeli: " + res.output);
  assert.equal(res.failed, 0);
});

test("registerHostingerDeploy tam yığın uygulamada Node 22 Docker paketini, statik uygulamada nginx'i iter", async () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, slug TEXT, html TEXT, github_repo TEXT);`);
  db.prepare("INSERT INTO apps VALUES (?,?,?,?,?,?)").run("a1", "u1", "Hamilelik Fullstack", "hamilelik-fs", FULLSTACK_HTML, "");

  const routes = new Map();
  const route = (m, p, fn) => routes.set(`${m} ${p}`, fn);
  const need = (ok, code, msg) => { if (!ok) throw Object.assign(new Error(msg), { code }); };
  const ownApp = (u, id) => db.prepare("SELECT * FROM apps WHERE id=? AND owner_id=?").get(id, u.id);
  const ghCalls = [];
  const ghApi = async (tok, method, ep, body) => {
    ghCalls.push({ method, ep, body });
    if (method === "GET" && ep.includes("/contents/")) return { ok: false, status: 404, data: {} };
    if (method === "GET" && ep.startsWith("/repos/")) return { ok: true, status: 200, data: { default_branch: "main" } };
    return { ok: true, status: 200, data: {} };
  };
  const enc = (s) => Buffer.from(String(s)).toString("base64");
  const dec = (s) => Buffer.from(String(s), "base64").toString("utf8");
  const chunks = [];
  const fakeRes = { destroyed: false, writableEnded: false, writeHead() {}, write(s) { chunks.push(s); }, end() { this.writableEnded = true; } };
  const fetchImpl = async () => ({
    ok: true,
    body: new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode('data: {"type":"done","ok":true,"url":"https://anne.test"}\n\n'));
        c.close();
      },
    }),
  });

  registerHostingerDeploy({
    db, route, need, ownApp, ghApi,
    slugify: (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    encKey: enc, decKey: dec, appHost: "apps.test", allowLocal: true, fetchImpl,
  });

  const handler = routes.get("POST /api/deploy/hostinger");
  await handler({
    user: { id: "u1", github_token: "ghp_test", github_login: "niko" },
    body: { appId: "a1", vpsIp: "1.2.3.4", webhookSecret: "super-secret-1234", domain: "anne.test" },
    res: fakeRes,
    cors: {},
  });

  const pushed = ghCalls.filter((c) => c.method === "PUT").map((c) => c.ep.split("/contents/")[1]);
  assert.ok(pushed.includes("server.mjs"));
  assert.ok(pushed.includes("package.json"));
  assert.ok(pushed.includes("public/index.html"));
  assert.ok(pushed.includes("Dockerfile"));
  assert.ok(pushed.includes("docker-compose.yml"));
  const dfPut = ghCalls.find((c) => c.method === "PUT" && c.ep.endsWith("/contents/Dockerfile"));
  assert.match(Buffer.from(dfPut.body.content, "base64").toString("utf8"), /FROM node:22-alpine/);
});

test("gerçek sunucu: /api/apps/:id/fullstack/export ve /verify yetki + izolasyon", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-fs-srv-"));
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => resolve(p)); });
    s.on("error", reject);
  });
  const child = spawn(process.execPath, [new URL("./server.mjs", import.meta.url).pathname], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: path.join(dir, "fs.sqlite"),
      HOST: "127.0.0.1",
      SITE_URL: "http://127.0.0.1",
      SECRET: "fs-secret-key-0123456789abcdef0123456789",
      GEMINI_API_KEY: "",
      OPENAI_API_KEY: "",
      OPENROUTER_API_KEY: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => {
    child.kill("SIGTERM");
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
  });

  await new Promise((resolve, reject) => {
    let out = "";
    const timer = setTimeout(() => reject(new Error("Sunucu başlamadı: " + out)), 10000);
    const on = (d) => { out += d.toString(); if (out.includes(":" + port) || /dinliyor|hazır|listening/i.test(out)) { clearTimeout(timer); resolve(); } };
    child.stdout.on("data", on); child.stderr.on("data", on);
    child.on("exit", (code) => { clearTimeout(timer); reject(new Error("Sunucu çıktı " + code + ": " + out)); });
  });

  const call = async (m, p, body, tok) => {
    const r = await fetch(`http://127.0.0.1:${port}${p}`, {
      method: m,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: r.status, data: await r.json().catch(() => ({})) };
  };

  assert.equal((await call("POST", "/api/apps/fake/fullstack/export", {})).status, 401);
  assert.equal((await call("POST", "/api/apps/fake/fullstack/verify", {})).status, 401);
  assert.equal((await call("POST", "/api/apps/fake/fullstack/download", {})).status, 401);

  const u1 = await call("POST", "/api/auth/register", { email: "fs1@example.com", password: "Password123!", name: "FS1" });
  const u2 = await call("POST", "/api/auth/register", { email: "fs2@example.com", password: "Password123!", name: "FS2" });
  const app = await call("POST", "/api/apps", { title: "Anne Günlüğü", html: FULLSTACK_HTML, meta: { kind: "app" } }, u1.data.token);
  const appId = app.data.app.id;

  // Başka kullanıcı 403/404
  assert.ok((await call("POST", `/api/apps/${appId}/fullstack/export`, {}, u2.data.token)).status >= 403);
  assert.ok((await call("POST", `/api/apps/${appId}/fullstack/download`, {}, u2.data.token)).status >= 403);

  const exp = await call("POST", `/api/apps/${appId}/fullstack/export`, {}, u1.data.token);
  assert.equal(exp.status, 200);
  assert.equal(exp.data.isFullstack, true);
  assert.equal(exp.data.files.length, 8);

  const dl = await fetch(`http://127.0.0.1:${port}/api/apps/${appId}/fullstack/download`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + u1.data.token },
    body: JSON.stringify({ slug: "anne-gunlugu" }),
  });
  assert.equal(dl.status, 200);
  assert.equal(dl.headers.get("content-type"), "application/zip");
  assert.match(dl.headers.get("content-disposition") || "", /anne-gunlugu-fullstack\.zip/);
  const zipBuf = Buffer.from(await dl.arrayBuffer());
  assert.equal(zipBuf.subarray(0, 4).toString("binary"), "PK\x03\x04");
  const zipPath = path.join(dir, "bundle.zip");
  fs.writeFileSync(zipPath, zipBuf);
  const zipCount = execFileSync("python3", ["-c", "import sys, zipfile; zf=zipfile.ZipFile(sys.argv[1]); assert zf.testzip() is None; print(len(zf.namelist()))", zipPath], { encoding: "utf8" }).trim();
  assert.equal(zipCount, "8");

  const ver = await call("POST", `/api/apps/${appId}/fullstack/verify`, {}, u1.data.token);
  assert.equal(ver.status, 200);
  assert.equal(ver.data.verification.ok, true, ver.data.verification.output);
  assert.ok(ver.data.verification.passed >= 1);
  assert.equal(ver.data.verification.failed, 0);
});

test("buildZipBuffer geçerli 8 dosyalı ZIP arşivi üretir ve yol gezintisini reddeder", () => {
  const files = buildFullstackProjectFiles({ title: "Türkçe Başlık", slug: "turkce-baslik", html: FULLSTACK_HTML });
  const zip = buildZipBuffer(files);
  assert.equal(zip.subarray(0, 4).toString("binary"), "PK\x03\x04");
  assert.throws(() => buildZipBuffer([{ path: "../gizli.txt", content: "x" }]));
  assert.throws(() => buildZipBuffer([{ path: "/etc/passwd", content: "x" }]));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gm-zip-test-"));
  try {
    const zipPath = path.join(dir, "pkg.zip");
    const jsonPath = path.join(dir, "expected.json");
    fs.writeFileSync(zipPath, zip);
    fs.writeFileSync(jsonPath, JSON.stringify(files.map((f) => ({ path: f.path, content: f.content }))), "utf8");
    execFileSync("python3", [
      "-c",
      "import json, sys, zipfile\nzf=zipfile.ZipFile(sys.argv[1])\nassert zf.testzip() is None\nexp=json.load(open(sys.argv[2], encoding='utf-8'))\nassert zf.namelist()==[e['path'] for e in exp]\nfor e in exp:\n    assert zf.read(e['path']).decode('utf-8')==e['content'], e['path']",
      zipPath,
      jsonPath,
    ]);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("PublishCenter ve index.html Tam Yığın Docker, ZIP, Chromium ön-kontrol ve GitmappAuth metriklerini içerir", () => {
  const pc = fs.readFileSync(new URL("../spectrum/publish-center.js", import.meta.url), "utf8");
  const idx = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const needle of [
    "/fullstack/verify",
    "/fullstack/download",
    "/fullstack/export",
    "/fullstack/push-github",
    "/api/ai/verify-runtime",
    "mode: vpsMode",
    "gitmappAuthUsers",
    "gitmappDbRecords",
    "gitmappDbCollections",
    "hasGitmappAuthScript",
    "pc-fullstack-card",
    "Tarayıcıda Doğrula",
    "Sandbox’ta Test Et",
    "Docker Projesini İndir (.zip)",
  ]) {
    assert.ok(pc.includes(needle), `publish-center.js içinde eksik: ${needle}`);
  }
  assert.doesNotMatch(pc, /border-left\s*:\s*[2-9]px/i);
  assert.match(idx, /spectrum\/publish-center\.js\?v=9\.(?:52\.[4-9]|52\.\d{2,}|5[3-9]\.\d+|[6-9]\d\.\d+)/);
});

