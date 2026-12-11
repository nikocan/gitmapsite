import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { buildPart, validateCut, sanitizeSvg, cleanValue, canCopyExact, registerMagicCut, MAGIC_CUT_LIMITS } from "./magic-cut.mjs";

const card = (title, price) => ({ t: "article", s: { display: "flex", "flex-direction": "column", gap: "12px", padding: "24px", "border-top-left-radius": "16px", "background-color": "rgb(255, 255, 255)" },
  c: [{ t: "h3", s: { "font-size": "22px", "font-weight": "700" }, c: [title] }, { t: "p", s: { color: "rgb(99, 102, 241)" }, c: [price] },
    { t: "a", a: { href: "https://example.com/buy", onclick: "steal()" }, s: { "background-color": "rgb(17, 24, 39)", color: "rgb(255, 255, 255)" }, c: ["Satın al"] }] });

const sample = () => ({
  width: 1200, height: 520, bg: "#f8fafc", fg: "#0f172a",
  keyframes: ["@keyframes fade { from { opacity: 0 } to { opacity: 1 } }", "@keyframes bad { from { background: url(javascript:alert(1)) } }"],
  fonts: ["@font-face { font-family: Brand; src: url(https://cdn.example.com/brand.woff2) }"],
  root: {
    t: "section", w: 1200, h: 520,
    s: { display: "grid", "grid-template-columns": "repeat(3, 1fr)", gap: "24px", "font-family": "\"Brand Sans\", sans-serif", "animation-name": "fade", "animation-duration": "0.4s", position: "sticky" },
    c: [
      { t: "header", c: [{ t: "a", a: { href: "/" }, c: [{ t: "img", w: 140, h: 40, a: { src: "https://example.com/logo.png", alt: "Acme logo" } }] }] },
      card("Başlangıç paketi", "₺199"), card("Profesyonel", "₺499"), card("Kurumsal", "₺999"),
      { t: "img", w: 600, h: 300, a: { src: "https://example.com/hero.jpg", alt: "Ürün" } },
      { t: "svg", w: 24, h: 24, raw: '<svg viewBox="0 0 24 24" onload="x()"><script>alert(1)</script><path d="M0 0h24v24H0z" fill="currentColor"/><a href="javascript:alert(1)"><path d="M1 1"/></a></svg>' },
      { t: "script", c: ["alert(1)"] },
      { t: "form", c: [{ t: "input", a: { type: "password", name: "pass" } }, { t: "input", a: { type: "email", placeholder: "E-posta adresin" } }] }
    ]
  }
});

test("İlham modu düzeni korur, marka içeriğini ve fontu aktarmaz, zararlı kodu atar", () => {
  const part = buildPart(sample(), { mode: "ilham", title: "Fiyatlar", sourceUrl: "https://example.com/pricing" });
  assert.match(part.html, /^<section data-gm-part="mc-[0-9a-f]{8}" data-gm-source="example.com" data-gm-mode="ilham"/);
  assert.match(part.css, /grid-template-columns:repeat\(3, 1fr\)/);
  assert.match(part.css, /max-width:1200px/);
  assert.match(part.css, /position:relative/);
  assert.doesNotMatch(part.css, /Brand/);
  assert.doesNotMatch(part.css, /@font-face/);
  assert.match(part.css, /@keyframes mc-fade\{/);
  assert.doesNotMatch(part.css, /javascript/);
  assert.doesNotMatch(part.html, /Başlangıç paketi|Kurumsal|Satın al|example\.com\/hero|logo\.png|<script|onclick|onload|javascript:/);
  assert.match(part.html, /class="gm-logo/);
  assert.match(part.html, /data:image\/svg\+xml/);
  assert.match(part.html, /href="#"/);
  assert.match(part.html, /type="text" disabled/);
  assert.equal(part.stats.sensitive, 1);
  assert.equal(part.stats.repeated, 3);
  assert.equal(part.stats.droppedFonts, 1);
  assert.ok(part.stats.logos >= 1);
  assert.match(part.doc, /^<!doctype html>[\s\S]*<main class="gm-cut">/);
  assert.match(part.doc, /prefers-reduced-motion/);
});

test("Birebir modu metin, görsel ve güvenli fontu korur; şifre alanında reddeder", () => {
  const cut = sample();
  cut.root.c = cut.root.c.filter(n => n.t !== "form");
  const part = buildPart(cut, { mode: "birebir", sourceUrl: "https://example.com/" });
  assert.match(part.html, /Başlangıç paketi/);
  assert.match(part.html, /src="https:\/\/example\.com\/hero\.jpg"/);
  assert.match(part.css, /@font-face \{ font-family: Brand/);
  assert.doesNotMatch(part.html, /<script|onclick|javascript:/);
  assert.throws(() => buildPart(sample(), { mode: "birebir" }), err => err.status === 409);
});

test("piksele dönmüş ızgara izleri orantılı ve mobilde tek sütun olur", () => {
  const cut = sample();
  cut.root.s["grid-template-columns"] = "384px 384px 384px";
  cut.root.s["grid-template-rows"] = "355px";
  const part = buildPart(cut, { mode: "ilham" });
  assert.match(part.css, /grid-template-columns:repeat\(3, minmax\(0, 1fr\)\)/);
  assert.doesNotMatch(part.css, /grid-template-rows/);
  assert.match(part.css, /@media \(max-width:640px\)\{:is\(\[data-gm-part="mc-[0-9a-f]+"\],\[data-gm-part="mc-[0-9a-f]+"\] \*\)\.m0\{grid-template-columns:minmax\(0,1fr\)\}\}/);
});

test("Düzen modu gri iskelet üretir", () => {
  const part = buildPart(sample(), { mode: "duzen" });
  assert.match(part.html, /class="gm-bar"/);
  assert.match(part.css, /background-color:#f3f4f6/);
  assert.doesNotMatch(part.css, /rgb\(99, 102, 241\)/);
});

test("sınırlar ve temizleyiciler", () => {
  assert.throws(() => validateCut(null), err => err.status === 400);
  let deep = { t: "div", c: [] }, cur = deep;
  for (let i = 0; i < MAGIC_CUT_LIMITS.depth + 2; i++) { const n = { t: "div", c: [] }; cur.c.push(n); cur = n; }
  assert.throws(() => validateCut({ root: deep }), err => err.status === 413);
  const wide = { t: "div", c: Array.from({ length: 400 }, () => ({ t: "div", c: Array.from({ length: 4 }, () => ({ t: "span" })) })) };
  assert.throws(() => validateCut({ root: wide }), err => err.status === 413);
  assert.equal(sanitizeSvg("<div></div>"), "");
  assert.doesNotMatch(sanitizeSvg('<svg><use href="https://x.test/a.svg#i"/><use href="#ok"/></svg>'), /x\.test/);
  assert.equal(cleanValue("color", "red;}body{display:none"), "");
  assert.equal(cleanValue("background-image", 'url("javascript:alert(1)")'), "none");
  assert.equal(cleanValue("background-image", 'url("https://a.test/b.png")'), 'url("https://a.test/b.png")');
});

test("birebir izni yalnız kullanıcının doğrulanmış alan adında verilir", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE core_sites(id TEXT, user_id TEXT, url TEXT, verified_at TEXT)");
  db.prepare("INSERT INTO core_sites VALUES(?,?,?,?)").run("1", "u1", "https://www.acme.test", "2026-12-01");
  db.prepare("INSERT INTO core_sites VALUES(?,?,?,?)").run("2", "u1", "https://other.test", null);
  assert.equal(canCopyExact(db, "u1", "https://acme.test/pricing"), true);
  assert.equal(canCopyExact(db, "u1", "https://shop.acme.test/"), true);
  assert.equal(canCopyExact(db, "u1", "https://other.test/"), false);
  assert.equal(canCopyExact(db, "u2", "https://acme.test/"), false);
  assert.equal(canCopyExact(db, "u1", "https://evilacme.test/"), false);
});

test("uç nokta kesimi kaydeder ve hız sınırı uygular", () => {
  const db = new DatabaseSync(":memory:");
  const routes = {};
  const need = (ok, status, message) => { if (!ok) throw Object.assign(new Error(message), { status }); };
  registerMagicCut({ db, route: (m, p, h) => { routes[m + " " + p] = h; }, need, rid: (() => { let i = 0; return () => "id" + i++; })() });
  const post = routes["POST /api/magic-cut/part"];
  assert.throws(() => post({ user: null, body: {} }), err => err.status === 401);
  const res = post({ user: { id: "u1" }, body: { cut: sample(), mode: "ilham", sourceUrl: "https://example.com/pricing?token=gizli" } });
  assert.equal(res.canExact, false);
  assert.match(res.part.doc, /data-gm-part/);
  assert.throws(() => post({ user: { id: "u1" }, body: { cut: sample(), mode: "birebir", sourceUrl: "https://example.com/" } }), err => err.status === 403);
  const rows = db.prepare("SELECT source_host, source_path, mode, status FROM magic_cuts ORDER BY rowid").all();
  assert.deepEqual(rows.map(r => ({ ...r })), [
    { source_host: "example.com", source_path: "/pricing", mode: "ilham", status: "ok" },
    { source_host: "example.com", source_path: "/", mode: "birebir", status: "ret" }
  ]);
  for (let i = 0; i < 90; i++) post({ user: { id: "u2" }, body: { cut: { root: { t: "div" } } } });
  assert.throws(() => post({ user: { id: "u2" }, body: { cut: { root: { t: "div" } } } }), err => err.status === 429);
});

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
test("gerçek sunucuda girişsiz 401, üye 200, doğrulanmamış birebir 403", async t => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-mc-"));
  const env = { ...process.env, PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "owner@example.test", SECRET: randomBytes(32).toString("hex"), GITHUB_CLIENT_ID: "", GOOGLE_CLIENT_ID: "" };
  execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" });
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { if (child.exitCode === null && child.signalCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const ready = await Promise.race([once(child.stdout, "data").then(([b]) => b.toString()), once(child, "exit").then(() => { throw new Error("API başlamadı"); })]);
  const port = ready.match(/API :(\d+)/)[1];
  const request = async (method, path, body, token) => {
    const r = await fetch("http://127.0.0.1:" + port + "/api/" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, ...await r.json() };
  };
  const member = await request("POST", "auth/register", { email: "kesim@example.test", password: randomBytes(16).toString("hex"), name: "Kesim" });
  const body = { cut: sample(), mode: "ilham", sourceUrl: "https://example.com/" };
  assert.equal((await request("POST", "magic-cut/part", body)).status, 401);
  const ok = await request("POST", "magic-cut/part", body, member.token);
  assert.equal(ok.status, 200);
  assert.match(ok.part.doc, /data-gm-mode="ilham"/);
  assert.equal((await request("POST", "magic-cut/part", { ...body, mode: "birebir" }, member.token)).status, 403);
  assert.equal((await request("GET", "magic-cut/access?url=https%3A%2F%2Fexample.com", null, member.token)).canExact, false);
});
