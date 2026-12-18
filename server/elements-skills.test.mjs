// v6.0 — Elementler kitaplığı (bağlantıdan alma) ve beceri içe aktarma (SKILL.md → Topluluk becerileri)
import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import zlib from "node:zlib";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanLibrary } from "./elements-lib.mjs";
import { candidatesOf, frontmatter, guessLicense } from "./skill-import.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const SKILL_A = "---\nname: dashboard-polish\ndescription: Make admin dashboards clean and readable.\n---\n# Dashboard polish\nUse a left sidebar, KPI cards on top, tables with sticky headers and sortable columns. Keep 8px spacing grid.";
const SKILL_FIGMA = "---\nname: figma-only\ndescription: Calls use_figma to create nodes in a Figma file.\n---\nAlways call use_figma with a script that creates frames.";
function makeZip(entries) {
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const L = [], C = []; let off = 0;
  for (const [name, text] of entries) { const d = Buffer.from(text), z = zlib.deflateRawSync(d), nb = Buffer.from(name);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc(d), 14); lh.writeUInt32LE(z.length, 18); lh.writeUInt32LE(d.length, 22); lh.writeUInt16LE(nb.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc(d), 16); ch.writeUInt32LE(z.length, 20); ch.writeUInt32LE(d.length, 24); ch.writeUInt16LE(nb.length, 28); ch.writeUInt32LE(off, 42);
    L.push(lh, nb, z); C.push(ch, nb); off += 30 + nb.length + z.length; }
  const cd = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...L, cd, e]);
}

test("yardımcılar: kitaplık temizliği, beceri adayları, lisans tahmini, hazır Tabler kitaplığı", () => {
  const c = cleanLibrary({ groups: [{ title: "Butonlar", items: [{ name: "A", html: '<button onclick="alert(1)" class="btn">Tamam</button><script>alert(2)</script>' }, { name: "boş", html: " " }] }, { title: "Boş", items: [] }] });
  assert.equal(c.count, 1); assert.equal(c.groups.length, 1); assert.equal(c.groups[0].items[0].html, '<button class="btn">Tamam</button>', "betik ve olay öznitelikleri kaldırılır");
  assert.deepEqual(frontmatter(SKILL_A), { name: "dashboard-polish", description: "Make admin dashboards clean and readable." });
  const cs = candidatesOf([{ p: "skills/a/SKILL.md", t: SKILL_A }, { p: "README.md", t: "# Proje" }, { p: "docs/x.md", t: "---\nname: x\ndescription: y\n---\nz" }]);
  assert.deepEqual(cs.map((x) => x.name), ["dashboard-polish", "x"]);
  assert.equal(guessLicense("The MIT License (MIT)\nPermission is hereby granted, free of charge"), "MIT"); assert.equal(guessLicense("Apache License, Version 2.0"), "Apache-2.0"); assert.equal(guessLicense("özel"), null);
  const lib = JSON.parse(readFileSync(fileURLToPath(new URL("../elements/tabler.json", import.meta.url)), "utf8"));
  const n = lib.groups.reduce((a, g) => a + g.items.length, 0);
  assert.equal(lib.license, "MIT"); assert.ok(n >= 400, "Tabler kitaplığı en az 400 element: " + n);
  assert.ok(lib.groups.some((g) => g.title === "Button") && lib.groups.some((g) => g.title === "Table") && lib.groups.some((g) => g.title === "Modal"));
  assert.ok(lib.groups.every((g) => g.items.every((i) => !/<script/i.test(i.html) && !/(src|href)="\/static\//.test(i.html))), "betik yok, görseller mutlak adreste");
  assert.ok(lib.css[0].startsWith("https://cdn.jsdelivr.net/npm/@tabler/core@"));
});

test("API: bağlantıdan element kitaplığı ve beceri içe aktarma", async (t) => {
  const page = `<!doctype html><html><head><title>Örnek UI</title><link rel="stylesheet" href="/css/ui.css"></head><body><nav><a href="/">x</a></nav><main><h2>Butonlar</h2><div class="card"><h3 class="card-title">Ana buton</h3><button class="btn">Tamam</button></div><img src="/img/a.png"></main></body></html>`;
  const site = http.createServer((q, r) => { if (q.url === "/elements.html") { r.writeHead(200, { "Content-Type": "text/html" }); return r.end(page); } if (q.url === "/x.json") { r.writeHead(200, { "Content-Type": "application/json" }); return r.end("{}"); } r.writeHead(404); r.end(); });
  site.listen(0, "127.0.0.1"); await once(site, "listening"); t.after(() => site.close());
  const siteBase = "http://127.0.0.1:" + site.address().port;
  const seen = [];
  const ai = http.createServer(async (req, res) => { let b = ""; for await (const c of req) b += c; const json = (o) => { res.writeHead(200, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
    if (req.url.endsWith("/models")) return json({ data: [{ id: "gemini-2.5-pro" }] });
    const j = JSON.parse(b); seen.push(j); const u = JSON.stringify(j.messages.at(-1).content);
    const out = /figma-only/.test(u) ? { uygun: false, neden: "Yalnızca Figma eklentisi adımları var" } : { uygun: true, name: "Yönetim paneli cilası", who: "Yönetim panelleri", body: "DÜZEN: solda menü, üstte KPI kartları.\nTABLO: sabit başlık, sıralanabilir sütunlar.\nSTİL: 8px boşluk ızgarası, tek vurgu rengi, okunur yoğunluk.", checks: ["<table|tablo", "kpi|özet"] };
    const sys = String(j.messages[0].content?.[0]?.text ?? j.messages[0].content);
    const content = sys.includes("beceri editörü") ? JSON.stringify(out) : "<!doctype html><html><head><title>Panel</title></head><body><h1>Panel</h1></body></html>";
    json({ choices: [{ message: { content }, finish_reason: "stop" }], usage: { total_tokens: 30 } }); });
  ai.listen(0, "127.0.0.1"); await once(ai, "listening"); t.after(() => ai.close());

  const dir = mkdtempSync(join(tmpdir(), "gitmapp-v600-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), SECRET: randomBytes(32).toString("hex"), ADMIN_EMAIL: "y@gitmapp.test", GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "", ELEMENTS_ALLOW_LOCAL: "1", TEST_GEMINI_BASE: "http://127.0.0.1:" + ai.address().port + "/v1", GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_MODEL: "gemini-2.5-pro", AI_BASE: "", AI_KEY: "" };
  const pw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const call = async (method, p, body, tok) => { const r = await fetch(base + "/api/" + p, { method, headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const adm = (await call("POST", "auth/login", { email: env.ADMIN_EMAIL, password: pw })).token;
  const usr = (await call("POST", "auth/register", { email: "u" + randomBytes(3).toString("hex") + "@example.test", password: "uzun-bir-sifre-1" })).token;

  // Elementler
  assert.equal((await call("POST", "admin/elements/fetch", { url: siteBase + "/elements.html" }, usr)).status, 403);
  const f = await call("POST", "admin/elements/fetch", { url: siteBase + "/elements.html" }, adm);
  assert.equal(f.status, 200, f.error + " " + JSON.stringify(f)); assert.match(f.html, /Ana buton/); assert.equal(f.url, siteBase + "/elements.html");
  assert.equal((await call("POST", "admin/elements/fetch", { url: siteBase + "/x.json" }, adm)).status, 415);
  assert.equal((await call("POST", "admin/elements/fetch", { url: "javascript:alert(1)" }, adm)).status, 400);
  const lib = { name: "Örnek UI", source: siteBase + "/elements.html", css: [siteBase + "/css/ui.css", "javascript:x"], groups: [{ title: "Butonlar", items: [{ name: "Ana buton", html: '<button class="btn">Tamam</button>' }] }] };
  assert.equal((await call("POST", "admin/elements/libs", lib, adm)).status, 400, "lisans zorunlu");
  const s = await call("POST", "admin/elements/libs", { ...lib, license: "MIT" }, adm); assert.equal(s.status, 200, s.error); assert.equal(s.lib.count, 1);
  const pubList = await call("GET", "elements/libs"); assert.equal(pubList.libs.length, 1, "kitaplık herkese açık listelenir");
  const full = await call("GET", "elements/libs/" + s.lib.id); assert.deepEqual(full.lib.css, [siteBase + "/css/ui.css"], "yalnızca http(s) stil adresleri"); assert.equal(full.lib.groups[0].items[0].name, "Ana buton");
  assert.equal((await call("DELETE", "admin/elements/libs/" + s.lib.id, null, usr)).status, 403);
  assert.equal((await call("DELETE", "admin/elements/libs/" + s.lib.id, null, adm)).ok, true); assert.equal((await call("GET", "elements/libs")).libs.length, 0);

  // Beceri içe aktarma
  const zip = makeZip([["skills-main/LICENSE", "The MIT License (MIT)\n\nPermission is hereby granted, free of charge, to any person"], ["skills-main/skills/dashboard/SKILL.md", SKILL_A], ["skills-main/skills/figma/SKILL.md", SKILL_FIGMA], ["skills-main/README.md", "# Beceriler"]]);
  assert.equal((await call("POST", "admin/skills/import/scan", { source: { kind: "zip", b64: zip.toString("base64") } }, usr)).status, 403);
  const sc = await call("POST", "admin/skills/import/scan", { source: { kind: "zip", b64: zip.toString("base64"), name: "skills-main.zip" } }, adm);
  assert.equal(sc.status, 200, sc.error); assert.equal(sc.license, "MIT"); assert.deepEqual(sc.candidates.map((c) => c.name).sort(), ["dashboard-polish", "figma-only"]);
  const tx = await call("POST", "admin/skills/import/scan", { source: { kind: "text", text: "Her formda alan etiketleri görünür olsun ve hata mesajı alanın altında çıksın. Zorunlu alanları işaretle.", source: "https://example.com/beceri" } }, adm);
  assert.equal(tx.status, 200, tx.error); assert.equal(tx.candidates.length, 1);
  assert.equal((await call("POST", "admin/skills/import/scan", { source: { kind: "zip", b64: makeZip([["a/README.md", "yok"]]).toString("base64") } }, adm)).status, 422);
  assert.equal((await call("POST", "admin/skills/import", { items: sc.candidates }, adm)).status, 400, "lisans zorunlu");
  const im = await call("POST", "admin/skills/import", { items: sc.candidates, license: "MIT" }, adm);
  assert.equal(im.status, 200, im.error); assert.equal(im.added.length, 1); assert.equal(im.skipped.length, 1); assert.match(im.skipped[0].why, /Figma/);
  assert.ok(JSON.stringify(seen[0].messages).includes("Dashboard polish"), "SKILL.md yapay zekâya gitti");
  const comm = await call("GET", "skills/community"); assert.equal(comm.skills.length, 1);
  const cs = comm.skills[0]; assert.equal(cs.name, "Yönetim paneli cilası"); assert.equal(cs.license, "MIT"); assert.match(cs.id, /^topluluk-/); assert.match(cs.body, /DÜZEN/);
  const all = await call("GET", "skills"); assert.ok(all.skills.some((x) => x.id === cs.id && x.kind === "topluluk"), "beceri yayında ve yüklenebilir");
  // Kullanıcı yükleyince üretim istemine eklenir
  const g = await call("POST", "ai/generate", { prompt: "Bir yönetim paneli yap", kind: "app", settings: { skills: [cs.id] } }, usr);
  assert.equal(g.status, 200, g.error); assert.ok(JSON.stringify(seen.at(-1).messages).includes("Yönetim paneli cilası") && g.skills.some((x) => x.id === cs.id), "beceri üretimde kullanıldı");
  assert.equal((await call("DELETE", "admin/skills/community/" + cs.id, null, adm)).ok, true); assert.equal((await call("GET", "skills/community")).skills.length, 0);
});
