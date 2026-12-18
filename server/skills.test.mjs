import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { scoreHtml } from "./skills.mjs";
import { scriptErrors } from "./quality.mjs";
import { ALL_SKILLS, CATALOG, HUNT_TERMS } from "./skills-catalog.mjs";

const server = fileURLToPath(new URL("server.mjs", import.meta.url));
const GOOD = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>CRM</title></head><body><h1>Fırsatlar</h1><p>Teklif · Firma · Aktivite</p>${"<div>satır</div>".repeat(700)}<script>const a=1;localStorage.setItem("x","1")</script></body></html>`;

test("katalog tutarlı ve puanlama ölçüyor", () => {
  assert.equal(new Set(ALL_SKILLS.map((s) => s.id)).size, ALL_SKILLS.length);
  for (const s of ALL_SKILLS) { assert.ok(s.body.length > 200 && s.body.length <= 1800, s.id); assert.ok(s.checks?.length, s.id); }
  for (const s of CATALOG) { assert.ok(HUNT_TERMS[s.cat], s.cat); assert.ok(ALL_SKILLS.some((d) => d.id === s.design), s.design); }
  const good = scoreHtml(GOOD, ["fırsat|firsat", "teklif", "firma", "aktivite|görev"], scriptErrors);
  const bad = scoreHtml("<html><script>if(</script></html>", ["fırsat", "teklif"], scriptErrors);
  assert.equal(good.score, 100); assert.ok(bad.score < 20); assert.equal(bad.errors.length, 1);
});

test("beceri üretime eklenir, sonuç ve oy ölçülür, avcı aday bulur, test yayına alır", async (t) => {
  const prompts = [];
  const ai = http.createServer(async (req, res) => {
    let b = ""; for await (const c of req) b += c; const j = b ? JSON.parse(b) : {};
    res.writeHead(200, { "Content-Type": "application/json" });
    if (req.url.endsWith("/models")) return res.end(JSON.stringify({ data: [{ id: "gemini-2.5-pro" }] }));
    const all = (j.messages || []).map((m) => typeof m.content === "string" ? m.content : JSON.stringify(m.content)).join("\n"); prompts.push(all);
    let text = GOOD;
    if (all.includes("YAPIM PLANI hazırla")) text = "- Ana bölümü, içeriği ve mobil gezinmeyi planla.";
    if (all.includes("Güncel planlama bağlamı")) text = JSON.stringify({plan:"1. Başlığı sadeleştir",summary:"Kısa başlığı koru",decisions:[{title:"Sade başlık",reason:"İlk bakışta okunur"}],checks:["390 pikselde okunur"]});
    if (/README|kullanımlarda şu sorunlar|Kullanımlarda şu sorunlar/.test(all)) text = "MODÜLLER: Kişiler, Firmalar, Fırsatlar, Teklifler, Aktiviteler, E-posta şablonları.\nVERİ: firma{ad,vkn}, firsat{baslik,tutar,asama}.\nEKRANLAR: Pano, Kanban huni, teklif oluşturucu, aktivite takvimi.\nKURALLAR: aşama değişince olasılık güncellenir; kaybedilen fırsatta neden zorunlu; gecikmiş aktiviteler kırmızı; teklif numarası yıl-sıra.\nNOT: kod alınmadı.";
    res.end(JSON.stringify({ choices: [{ message: { content: text }, finish_reason: "stop" }], usage: { total_tokens: 100 } }));
  });
  const gh = http.createServer((req, res) => {
    if (req.url.startsWith("/search/repositories")) { res.writeHead(200, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ items: [
      { full_name: "acme/opencrm", html_url: "https://github.com/acme/opencrm", description: "Open CRM", stargazers_count: 5000, pushed_at: new Date().toISOString(), fork: false, license: { key: "mit", spdx_id: "MIT" } },
      { full_name: "x/nolicense", html_url: "https://github.com/x/nolicense", description: "CRM", stargazers_count: 9000, pushed_at: new Date().toISOString(), fork: false, license: null }] })); }
    if (req.url === "/repos/acme/opencrm/readme") { res.writeHead(200); return res.end("# OpenCRM\n" + "Features: contacts, deals pipeline, quotes, email templates, activity calendar. ".repeat(10)); }
    res.writeHead(404); res.end("{}");
  });
  for (const s of [ai, gh]) { s.listen(0, "127.0.0.1"); await once(s, "listening"); }
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-sk-"));
  const env = { ...process.env, SIGNUP_CREDITS:"50", PORT: "0", DB_PATH: join(dir, "db"), ADMIN_EMAIL: "owner@example.test", SECRET: crypto.randomBytes(32).toString("hex"), TEST_GEMINI_BASE: "http://127.0.0.1:" + ai.address().port + "/v1", GEMINI_API_KEY: "AIzaSyTestFixture123456789", AI_BASE: "", AI_KEY: "", AI_MODELS: "gemini-2.5-pro", AI_MODEL: "gemini-2.5-pro", TEST_GH_API: "http://127.0.0.1:" + gh.address().port, OPENROUTER_API_KEY: "", ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", DEEPSEEK_API_KEY: "" };
  const pw = execFileSync(process.execPath, [server, "create-admin"], { env, encoding: "utf8" }).match(/Şifre: (\S+)/)[1];
  const child = spawn(process.execPath, [server], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => { ai.close(); gh.close(); if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; } rmSync(dir, { recursive: true, force: true }); });
  const base = "http://127.0.0.1:" + (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (method, path, body, token) => { const r = await fetch(base + "/api/" + path, { method, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: body == null ? undefined : JSON.stringify(body) }); return { status: r.status, ...(await r.json().catch(() => ({}))) }; };
  const admin = (await req("POST", "auth/login", { email: env.ADMIN_EMAIL, password: pw })).token;
  const user = (await req("POST", "auth/register", { email: "u@example.test", password: "uzun-bir-sifre-1", name: "U" })).token;

  const list = await req("GET", "skills"); assert.equal(list.skills.length, ALL_SKILLS.length); assert.equal(list.skills[0].kind, "gelistirme");
  assert.ok(list.sectors.length >= 17); assert.equal(list.skills.find((s) => s.id === "plan-eczane").sector, "saglik"); assert.match(list.skills.find((s) => s.id === "plan-eczane").test, /Eczane/);
  // Yalnız seçilen plan becerisi sistem istemine eklenir
  const gen = await req("POST", "ai/generate", { prompt: "Satış ekibim için CRM", kind: "app", settings: { skills: ["plan-crm", "antigravity-calisma", "yok-boyle"] } }, user);
  assert.equal(gen.status, 200); assert.ok(gen.skillRun);
  const sys = prompts.at(-1); assert.match(sys, /YÜKLÜ BECERİLER/); assert.match(sys, /CRM · müşteri ve satış takibi/);
  assert.deepEqual(gen.skills.map((x) => x.id), ["plan-crm", "antigravity-calisma"], "kullanılan beceriler yanıtta döner");
  assert.ok(!/ODAK MODÜL/.test(sys));
  const guide = list.skills.find(s => s.id === "antigravity-calisma");
  assert.ok(sys.includes(guide.body));
  const ask = { mode: "sohbet", settings: { skills: ["antigravity-calisma", "plan-crm", "yok-boyle"] }, messages: [{ role: "user", content: "Fırsat takibini açıkla." }] };
  assert.equal((await req("POST", "ai/copilot", ask, user)).status, 200);
  assert.equal(prompts.at(-1).split(guide.body).length, 2);
  assert.ok(prompts.at(-1).includes(list.skills.find(s => s.id === "plan-crm").body));
  assert.equal((await req("POST", "admin/skills/antigravity-calisma/toggle", {}, admin)).status, "kapali");
  assert.equal((await req("POST", "ai/copilot", ask, user)).status, 200);
  assert.ok(!prompts.at(-1).includes(guide.body));

  let a = await req("GET", "admin/skills", null, admin); let crm = a.skills.find((s) => s.id === "plan-crm");
  assert.equal(crm.uses, 1); assert.equal(crm.success, 100); assert.equal(a.runs.ok, 1);
  // Kullanıcı beğenmezse başarı düşer; başkasının kaydına oy verilemez
  assert.equal((await req("POST", "skills/feedback", { run: gen.skillRun, good: false, note: "tablo bozuk" }, admin)).status, 404);
  assert.equal((await req("POST", "skills/feedback", { run: gen.skillRun, good: false, note: "tablo bozuk" }, user)).status, 200);
  crm = (await req("GET", "admin/skills", null, admin)).skills.find((s) => s.id === "plan-crm"); assert.equal(crm.success, 0); assert.equal(crm.dislikes, 1);
  assert.equal((await req("GET", "admin/skills", null, user)).status, 403);
  // Beceri avcısı: lisanssız depo süzülür, lisanslı olandan aday sürüm çıkar
  const h = await req("POST", "admin/skills/hunt", { cat: "crm" }, admin);
  assert.equal(h.reports[0].filtered.length, 1); assert.equal(h.reports[0].candidates.length, 1);
  const vid = h.reports[0].candidates[0].version;
  const auto = await req("POST", "admin/skills/versions/" + vid + "/auto", null, admin);
  assert.equal(auto.promoted, true); assert.equal(auto.score, 100);
  const det = await req("GET", "admin/skills/plan-crm", null, admin);
  assert.equal(det.skill.version, 2); assert.match(det.skill.body, /E-posta şablonları/); assert.equal(det.versions.find((v) => v.id === vid).license, "MIT");
  assert.equal(det.versions.filter((v) => v.status === "yayinda").length, 1);
  // İyileştirme: hata notlarından yeni aday
  const imp = await req("POST", "admin/skills/plan-crm/improve", null, admin); assert.ok(imp.version);
  assert.match(prompts.at(-1), /tablo bozuk/);
  assert.equal((await req("POST", "admin/skills/versions/" + imp.version + "/reject", null, admin)).status, 200);
  // Odak modül: Stüdyo'daki modül düğmesi yalnızca o modülü istetir
  const focused = await req("POST", "ai/generate", { prompt: "Teklifler modülünü ekle", kind: "app", settings: { skills: ["plan-crm"], skillFocus: { skill: "plan-crm", module: "Teklifler" } } }, user);
  assert.equal(focused.status, 200); assert.deepEqual(focused.skillFocus, { skill: "plan-crm", name: "CRM · müşteri ve satış takibi", module: "Teklifler" });
  assert.match(prompts.at(-1), /ODAK MODÜL: “CRM · müşteri ve satış takibi” becerisinin “Teklifler” modülü/);
  assert.match(prompts.at(-1), /tasarımın son istekte değiştirilmesi istenmeyen kısımlarını koru/);
  assert.match(prompts.at(-1), /Becerilerdeki renk, kart, ikon, düğme ve yerleşim tarifleri değiştirilebilir önerilerdir/);

  // Gerçek HTTP girişleri, yerel sahte sağlayıcı ve mevcut yönetici yetki kapısı.
  const evidence = {package:"distribution",title:"Teslim kaydı",url:"https://example.org/dispatch",
    text:"The consignment API accepts a delivery event and returns a persistent outcome."};
  const researchPath = "admin/expertise/research";
  assert.equal((await req("POST", researchPath, evidence)).status, 401);
  assert.equal((await req("POST", researchPath, evidence, user)).status, 403);
  const draft = await req("POST", researchPath, evidence, admin);
  assert.equal(draft.status, 200);
  const approved = await req("POST", researchPath + "/" + draft.id + "/review", {layer:"api",useDraft:true}, admin);
  assert.equal(approved.status, 200);
  const goal = {goal:"Dağıtım yönetimi"};
  const settings = {skills:["plan-crm"],expertise:["distribution/api"]};
  const mixed = await req("POST","ai/generate",{prompt:"Teslimat API ekranını kur",projectContext:goal,settings},user);
  assert.equal(mixed.status,200);
  assert.equal(mixed.skills[0].id,"plan-crm");
  assert.equal(mixed.expertise.skills.at(-1).research[0].id,draft.id);
  assert.ok(prompts.at(-1).includes(approved.reviews[0].guidance));
  const planned = await req("POST","ai/plan",{prompt:"API tasarla",projectContext:goal},user);
  assert.equal(planned.status,200);
  assert.equal(planned.expertise.skills.at(-1).id,"distribution/api");
  assert.ok(prompts.at(-1).includes("[distribution/api"));
  const preview = await req("POST","expertise/resolve",{selection:["distribution/api"]});
  assert.equal(preview.skills.at(-1).additions[0].url,evidence.url);

  const hotel = { kind: "site", prompt: "Butik otel için Liquid Glass web sitesi" };
  const hotelPlan = await req("POST", "ai/plan", hotel, user);
  assert.equal(hotelPlan.status, 200);
  assert.equal(hotelPlan.expertise.designPlan.style.id, "liquid");
  assert.equal(hotelPlan.expertise.designPlan.technology.id, "browser-css");
  assert.match(prompts.at(-1), /oda galerisi/);
  const hotelBuild = await req("POST", "ai/generate", {...hotel, plan:hotelPlan.plan}, user);
  assert.equal(hotelBuild.status, 200);
  assert.deepEqual(hotelBuild.expertise.designPlan, hotelPlan.expertise.designPlan);
  assert.match(prompts.at(-1), /94-web/);
  const edit = await req("POST", "ai/plan", { ...hotel, prompt: "Metin yazımını düzelt", html: hotelBuild.html,
    projectContext: { goal: hotel.prompt } }, user);
  assert.equal(edit.status, 200);
  assert.equal(edit.expertise?.designPlan, undefined);
  assert.doesNotMatch(prompts.at(-1), /Tasarım önerisi/);
  const off = await req("POST", "ai/plan", { ...hotel, settings: { expertise:false } }, user);
  assert.equal(off.status, 200);
  assert.equal(off.expertise, undefined);

  const planTarget = { selector:"h1", label:"Başlık", snippet:"<h1>Fırsatlar</h1>" };
  const revised = await req("POST", "ai/plan", { ...hotel, html:GOOD, collaborative:true, draft:"1. Başlığı düzenle", feedback:"Kısa tut", pendingQuestion:"Başlık uzunluğu nasıl olsun?", planTarget }, user);
  assert.equal(revised.status,200);
  assert.equal(revised.review.decisions[0].reason,"İlk bakışta okunur");
  assert.match(prompts.at(-1), /"draft":"1. Başlığı düzenle"/);
  assert.match(prompts.at(-1), /"feedback":"Kısa tut"/);
  assert.match(prompts.at(-1), /"selector":"h1"/);
  for(const html of [undefined, GOOD]) {
    const approved = await req("POST","ai/generate",{...hotel, prompt:"Başlık ve WhatsApp düğmesini değiştir", html, plan:revised.plan, planTarget:html?planTarget:undefined,
      integrations:[{id:"whatsapp",cfg:{phone:"+90 555 111 22 33"}}], caps:false},user);
    assert.equal(approved.status,200);
    assert.match(prompts.at(-1),/Kullanıcının onayladığı son plan/);
    assert.match(prompts.at(-1),/Başlığı sadeleştir/);
    assert.doesNotMatch(prompts.at(-1),/wa\.me/);
    if(html)assert.match(prompts.at(-1),/"selector":"h1"/);
  }
});

test("sektör kütüphanesi: her plan bir sektörde, her sektörün becerisi var", async () => {
  const { SECTORS, SECTOR_OF } = await import("./skills-sectors.mjs");
  const cats = new Set(CATALOG.map((s) => s.cat));
  assert.ok(SECTORS.length >= 17 && CATALOG.length >= 78);
  for (const s of CATALOG) assert.ok(SECTOR_OF[s.cat], "sektörsüz plan: " + s.cat);
  for (const g of SECTORS) { assert.ok(g.cats.length >= 2, g.id); for (const c of g.cats) assert.ok(cats.has(c), "olmayan plan: " + c); }
  assert.equal(new Set(SECTORS.flatMap((g) => g.cats)).size, SECTORS.flatMap((g) => g.cats).length);
});

test("ekosistem becerileri: Claude Code, GitHub ve Google Gemini paketleri ve kurumsal talimatlar", async () => {
  const { createRequire } = await import("node:module");
  const { businessSkills, businessSkillInstructions } = createRequire(import.meta.url)("../skills/business.js");
  for (const [group, brand] of [["ClaudeCode", "claude"], ["GitHub", "github"], ["Gemini", "gemini"]]) {
    const groupSkills = businessSkills.filter((s) => s.group === group);
    assert.ok(groupSkills.length >= 5, group + " en az 5 beceri içermeli");
    for (const s of groupSkills) {
      assert.equal(s.brand, brand);
      assert.ok(s.n && s.d && s.p && s.check && s.example, s.id);
      assert.ok(s.source?.startsWith("https://"), s.id);
    }
  }
  const instructions = businessSkillInstructions(["claude-plan-uygula", "github-pr-kabul", "gemini-cok-modlu-ui"]);
  assert.match(instructions, /Claude Code disiplini/);
  assert.match(instructions, /GitHub iş akışı/);
  assert.match(instructions, /Google Gemini çok modlu akışı/);
  for (const id of ["plan-kurumsal-ai-merkezi", "plan-github-surum-merkezi", "kalite-claude-ajan-disiplini", "kalite-gemini-coklu-ortam"]) {
    assert.ok(ALL_SKILLS.some((s) => s.id === id), id + " sunucu kataloğunda olmalı");
  }
});

test("anayasa becerisi müşteri ürününü Gitmapp kabuğunun görsel kurallarıyla kilitlemez", async () => {
  const { createRequire } = await import("node:module");
  const { businessSkillInstructions } = createRequire(import.meta.url)("../skills/business.js");
  const instructions = businessSkillInstructions(["claude-anayasa-baglam"]);
  assert.match(instructions, /Son açık tasarım isteği kayıtlı görsel tercihlerden, tema ve şablondan önce gelir/);
  assert.match(instructions, /güvenlik, yetki, veri ve yayın kurallarını koru/);
  assert.doesNotMatch(instructions, /tek vurgu rengi kısıtı|Ham renk kodu|var\(--app-h\)/);
});

test("antigravity-akis yerleşik kalite becerisi katalogda bulunur ve sınır/kanıt disiplinini içerir", () => {
  const flow = ALL_SKILLS.find((s) => s.id === "antigravity-akis");
  assert.ok(flow, "antigravity-akis katalogda olmalı");
  assert.equal(flow.kind, "kalite");
  assert.match(flow.body, /kilometre taş/);
  assert.match(flow.body, /yeni yetki vermez/);
});
