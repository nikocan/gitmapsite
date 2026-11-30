// Core Agent: tarama, sahiplik doğrulama, bağlayıcı protokolü ve gerçek Python bağlayıcıyla uçtan uca görevler.
// Çalıştırma: node --test server/core-agent.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, mkdirSync, existsSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeProbe, scanSite } from "./core-sites.mjs";

const SERVER = fileURLToPath(new URL("server.mjs", import.meta.url));
const AGENT = fileURLToPath(new URL("../core-agent/core_agent.py", import.meta.url));
const listen = async (s) => { s.listen(0, "127.0.0.1"); await once(s, "listening"); return "http://127.0.0.1:" + s.address().port; };

// Kasıtlı olarak zayıf yapılandırılmış hedef site
function weakSite(state) {
  return http.createServer((req, res) => {
    const p = new URL(req.url, "http://x").pathname;
    const send = (code, type, body, h = {}) => { res.writeHead(code, { "Content-Type": type, ...h }); res.end(body); };
    if (p === "/") return send(200, "text/html", `<!doctype html><html><head><meta name="generator" content="WordPress 5.1"><script src="/js/jquery-1.12.4.min.js"></script>${state.meta || ""}</head><body><h1>Firma</h1><form action="http://x.example/login"></form></body></html>`,
      { Server: "Apache/2.4.29 (Ubuntu)", "X-Powered-By": "PHP/7.2.1", "Set-Cookie": "PHPSESSID=abc; path=/", "Access-Control-Allow-Origin": req.headers.origin || "*", "Access-Control-Allow-Credentials": "true" });
    if (p === "/.git/HEAD") return send(200, "text/plain", "ref: refs/heads/main\n");
    if (p === "/.env") return send(200, "text/plain", "DB_PASSWORD=gizli\nAPP_KEY=x\n");
    if (p === "/.well-known/gitmapp-verify.txt" && state.token) return send(200, "text/plain", state.token);
    send(404, "text/html", "<html>yok</html>");
  });
}

test("tarayıcı: başlık, çerez, eski kütüphane ve derin taramada açık dosyalar", async () => {
  const site = weakSite({}); const base = await listen(site);
  try {
    const probe = makeProbe({ allowLocal: true });
    const basic = await scanSite(probe, base + "/");
    const ids = basic.findings.map((f) => f.id);
    for (const id of ["https", "csp", "clickjack", "nosniff", "banner", "powered", "cookie-PHPSESSID", "lib-jQuery", "generator"]) assert.ok(ids.includes(id), "bulgu eksik: " + id);
    assert.ok(!ids.some((i) => i.startsWith("exp")), "temel taramada derin kontrol yapılmamalı");
    assert.ok(basic.score < 70, "zayıf site düşük puan almalı: " + basic.score);
    const deep = await scanSite(probe, base + "/", { deep: true });
    const d = deep.findings.map((f) => f.id);
    assert.ok(d.includes("exp-git-HEAD") && d.includes("exp-env") && d.includes("cors"), d.join(","));
    assert.equal(deep.findings[0].sev, "kritik");
    await assert.rejects(scanSite(makeProbe(), base + "/"), /İç ağ/);
  } finally { site.close(); }
});

test("uçtan uca: site, doğrulama, bağlayıcı, salt okunur görevler, dalda düzenleme", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gm-core-")); const state = {};
  const site = weakSite(state); const siteBase = await listen(site);
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: crypto.randomBytes(32).toString("hex"), AI_KEY: "", CORE_ALLOW_LOCAL: "1", CORE_POLL_MS: "800", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  const port = await (async () => { const s = http.createServer(); const u = await listen(s); s.close(); return +u.split(":").pop(); })();
  env.PORT = String(port); env.API_URL = "http://127.0.0.1:" + port;
  const srv = spawn(process.execPath, [SERVER], { env, stdio: ["ignore", "pipe", "inherit"] }); await once(srv.stdout, "data");
  t.after(() => { srv.kill(); site.close(); rmSync(dir, { recursive: true, force: true }); });
  const api = env.API_URL;
  const call = async (m, p, body, tok) => { const r = await fetch(api + p, { method: m, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return { status: r.status, j: await r.json().catch(() => null) }; };
  const tok = (await call("POST", "/api/auth/register", { email: "c@gitmapp.test", password: "parola-1234", name: "Core" })).j.token;

  // Site + sahiplik
  const created = await call("POST", "/api/core/sites", { method: "agent", name: "Firma", url: siteBase + "/" }, tok); assert.equal(created.status, 200, JSON.stringify(created.j));
  const sid = created.j.site.id; assert.equal(created.j.site.verified, false);
  assert.equal((await call("POST", `/api/core/sites/${sid}/scan`, { deep: true }, tok)).status, 403, "doğrulanmadan derin tarama yok");
  assert.equal((await call("POST", `/api/core/sites/${sid}/verify`, {}, tok)).j.verified, false);
  state.token = created.j.site.verifyToken;
  const v = await call("POST", `/api/core/sites/${sid}/verify`, {}, tok); assert.deepEqual(v.j, { verified: true, by: "dosya" });
  const deep = await call("POST", `/api/core/sites/${sid}/scan`, { deep: true }, tok); assert.equal(deep.status, 200); assert.ok(deep.j.findings.some((f) => f.id === "exp-env"));
  const other = (await call("POST", "/api/auth/register", { email: "o@gitmapp.test", password: "parola-1234", name: "O" })).j.token;
  assert.equal((await call("GET", `/api/core/sites/${sid}`, null, other)).status, 404, "başka kullanıcı siteyi göremez");

  // Bağlayıcı yokken görev kuyruğa alınmaz
  assert.equal((await call("POST", `/api/core/sites/${sid}/tasks`, { type: "inspect" }, tok)).status, 400);
  const at = (await call("POST", `/api/core/sites/${sid}/agent-token`, {}, tok)).j; assert.match(at.token, /^gca_/);
  assert.equal((await fetch(api + "/api/core/agent/poll", { method: "POST", headers: { Authorization: "Agent gca_yanlisyanlisyanlisyanlis" } })).status, 401);

  // Sunucudaki uygulama: git deposu, .env ve unutulmuş anahtar
  const root = join(dir, "www"); mkdirSync(join(root, "public"), { recursive: true });
  writeFileSync(join(root, "index.php"), "<?php echo 'merhaba';\n"); writeFileSync(join(root, ".env"), "DB_PASSWORD=supergizli\nAPP_KEY=abc\n");
  writeFileSync(join(root, "config.js"), "const stripe = 'sk_live_" + "a".repeat(24) + "';\n"); writeFileSync(join(root, "package.json"), JSON.stringify({ dependencies: { express: "4.17.1" } }));
  const g = (...a) => execFileSync("git", a, { cwd: root, stdio: "pipe" }).toString();
  g("init", "-q", "-b", "main"); g("add", "-A"); g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "ilk");
  const cfgPath = join(dir, "core_agent.json"); const stateDir = join(dir, "agent-state");
  const py = (...a) => execFileSync("python3", [AGENT, ...a, "--config", cfgPath], { env: { ...process.env, HOME: dir }, stdio: "pipe", timeout: 60000 }).toString();
  py("setup", "--server", api, "--token", at.token, "--root", root);
  const cfg = JSON.parse(readFileSync(cfgPath, "utf8")); cfg.state_dir = stateDir; writeFileSync(cfgPath, JSON.stringify(cfg));
  const runTask = async (type, args, confirm) => {
    const q = await call("POST", `/api/core/sites/${sid}/tasks`, { type, args, confirm }, tok); assert.equal(q.status, 200, JSON.stringify(q.j));
    py("run", "--once");
    return (await call("GET", `/api/core/sites/${sid}`, null, tok)).j.tasks.find((x) => x.id === q.j.task.id);
  };
  const ins = await runTask("inspect"); assert.equal(ins.ok, true); assert.equal(ins.result.git[0].branch, "main"); assert.ok(ins.result.stacks["Node.js"]);
  assert.equal((await call("GET", `/api/core/sites/${sid}`, null, tok)).j.site.agent.online, true);
  const env1 = await runTask("read_file", { path: ".env" }); assert.equal(env1.result.secret, true); assert.deepEqual(env1.result.keys, ["DB_PASSWORD", "APP_KEY"]); assert.ok(!JSON.stringify(env1).includes("supergizli"), ".env değeri sızmamalı");
  const sec = await runTask("secrets"); assert.ok(sec.result.hits.some((h) => h.file === "config.js" && h.kind === "Stripe canlı anahtar")); assert.ok(!JSON.stringify(sec).includes("a".repeat(20)), "anahtar maskelenmeli");
  assert.equal((await call("POST", `/api/core/sites/${sid}/tasks`, { type: "read_file", args: { path: "../db" } }, tok)).status, 400, "sunucu üst klasöre çıkışı reddeder");
  execFileSync("ln", ["-s", dir, join(root, "kacis")]);
  const out = await runTask("read_file", { path: "kacis/core_agent.json" }); assert.equal(out.ok, false); assert.match(out.error, /Kök klasörün dışına/, "bağlayıcı sembolik bağlantıyla kaçışı reddeder");

  // Yazma: onaysız 428, onaylı ama bağlayıcı salt okunur → ret
  assert.equal((await call("POST", `/api/core/sites/${sid}/tasks`, { type: "branch", args: { name: "core/duzeltme" } }, tok)).status, 428);
  const ro = await runTask("branch", { name: "core/duzeltme" }, true); assert.equal(ro.ok, false); assert.match(ro.error, /allow_write/);
  assert.equal((await call("POST", `/api/core/sites/${sid}/tasks`, { type: "run", args: { name: "rm -rf /" } }, tok)).status, 400, "serbest komut gönderilemez");

  // İzin verilince: dal ayrı çalışma ağacında, canlı klasör değişmez
  cfg.allow_write = true; writeFileSync(cfgPath, JSON.stringify(cfg));
  const br = await runTask("branch", { name: "core/duzeltme" }, true); assert.equal(br.ok, true, br.error); assert.ok(br.result.worktree.startsWith(stateDir));
  const live = await runTask("write_file", { path: "index.php", content: "x" }, true); assert.equal(live.ok, false); assert.match(live.error, /Canlı klasöre doğrudan yazılmaz/);
  const w = await runTask("write_file", { path: "index.php", branch: "core/duzeltme", content: "<?php echo 'güncel';\n" }, true); assert.equal(w.ok, true, w.error); assert.equal(w.result.added, 1);
  const c = await runTask("commit", { branch: "core/duzeltme", message: "Karşılama metni" }, true); assert.equal(c.ok, true, c.error);
  assert.equal(readFileSync(join(root, "index.php"), "utf8"), "<?php echo 'merhaba';\n", "canlı dosya değişmemeli");
  assert.equal(g("branch", "--show-current").trim(), "main", "canlı klasör ana dalda kalmalı");
  assert.match(g("log", "--oneline", "core/duzeltme", "-n", "1"), /Karşılama metni/);
  assert.ok(!existsSync(join(root, ".core-agent")), "web kökünde ajan dosyası olmamalı");
  const sec2 = await runTask("write_file", { path: ".env", branch: "core/duzeltme", content: "X=1" }, true); assert.match(sec2.error, /Sır dosyalarına/);

  // İptal edilen token artık bağlanamaz
  await call("DELETE", `/api/core/sites/${sid}/agent`, null, tok);
  assert.throws(() => py("run", "--once"), /Token geçersiz/);
  const meta = (await call("GET", "/api/core/meta")).j; assert.equal(meta.methods.length, 5); assert.ok(meta.playbooks.length >= 6);
  const pyFile = await fetch(api + "/api/core/agent.py"); assert.match(await pyFile.text(), /Gitmapp Core Agent bağlayıcısı/);
});
