import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import {
  CURATED_SHOWCASE_ASSISTANTS,
  evaluateAssistantBlueprint,
  sanitizeBlueprintForShowcase,
} from "./assistant-showcase.mjs";

const serverPath = fileURLToPath(new URL("server.mjs", import.meta.url));

test("evaluateAssistantBlueprint puanlama, yerleştirme, güvenlik kapısı ve PII maskelemeyi doğru uygular", () => {
  assert.equal(CURATED_SHOWCASE_ASSISTANTS.length, 12);

  // 1) Öne Çıkan seviyesinde eksiksiz asistan
  const featuredEval = evaluateAssistantBlueprint(
    {
      name: "ERP Stok & Atama Şefi",
      role_title: "Depo kritik stok ve ürün atama otomasyon yöneticisi",
      persona: "Her sabah kritik eşik altındaki ürünleri raporlar, personele ürün atamalarını dengeler.",
      scope: "is",
      atmosphere: "safir",
    },
    [
      {
        title: "Stok Eşik Takibi",
        kind: "erp",
        viewMode: "table",
        description: "Depodaki ürün stok seviyelerini eşik kurallarıyla izler",
        fields: [
          { key: "urun", label: "Ürün", type: "text" },
          { key: "stok", label: "Mevcut Stok", type: "number" },
          { key: "durum", label: "Durum", type: "status" },
        ],
        kpis: [{ label: "Toplam", op: "count" }],
        rules: [{ id: "r1", label: "Kritik stok <= 10", field: "stok", op: "lte", value: 10, severity: "danger" }],
        records: [{ id: "R1", title: "Özel Müşteri Ahmet Yılmaz", amountKurus: 99000 }],
      },
      {
        title: "Ürün Atama Panosu",
        kind: "task",
        viewMode: "board",
        description: "Ekip içi ürün sorumluluğu dağılımı ve iş takibi",
        fields: [{ key: "sorumlu", label: "Sorumlu", type: "text" }],
        kpis: [{ label: "Açık", op: "open" }],
        rules: [{ id: "r2", label: "Atamasız kayıt", field: "sorumlu", op: "empty", value: "", severity: "warn" }],
      },
      {
        title: "Tedarik Siparişleri",
        kind: "erp",
        viewMode: "table",
        description: "Tedarikçi sipariş ve teslim tarihleri tablosu",
        fields: [{ key: "tedarikci", label: "Tedarikçi", type: "text" }],
        kpis: [{ label: "Toplam Tutar", op: "sum" }],
        rules: [],
      },
    ],
    { linkedApps: [{ title: "Depo Paneli", category: "is" }], connectors: [{ id: "google", connected: true }] }
  );
  assert.equal(featuredEval.safe, true);
  assert.ok(featuredEval.score >= 82, `Beklenen >= 82, gelen: ${featuredEval.score}`);
  assert.equal(featuredEval.placement, "featured");
  assert.equal(featuredEval.category, "is-erp");

  // 2) Keşfet seviyesinde (60-81) orta ölçekli asistan
  const discoverEval = evaluateAssistantBlueprint(
    {
      name: "Kişisel Su Koçu",
      role: "Günlük su ve uyku takibi yardımcısı",
      persona: "Kibar hatırlatmalarla günlük hedefe ulaştırır.",
      scope: "kisisel",
      atmosphere: "minimal",
    },
    [
      {
        title: "Su Takibi",
        kind: "custom",
        viewMode: "cards",
        description: "Günlük su tüketimi ölçer",
        fields: [{ key: "litre", label: "Miktar (ml)", type: "number" }],
        kpis: [{ label: "Kayıt", op: "count" }],
        rules: [{ id: "r_su", label: "Günlük hedef < 2000", field: "litre", op: "lt", value: 2000, severity: "warn" }],
      },
    ],
    { linkedApps: [], connectors: [] }
  );
  assert.equal(discoverEval.safe, true);
  assert.ok(discoverEval.score >= 60 && discoverEval.score < 82, `Beklenen 60-81, gelen: ${discoverEval.score}`);
  assert.equal(discoverEval.placement, "discover");
  assert.equal(discoverEval.category, "saglik");

  // 3) Yetersiz taslak (< 60 -> Geliştirmeye Açık)
  const weakEval = evaluateAssistantBlueprint(
    { name: "Deneme", role: "Asistan", persona: "", scope: "hibrit", atmosphere: "aurora" },
    [],
    {}
  );
  assert.ok(weakEval.score < 60);
  assert.equal(weakEval.placement, "needs_improvement");

  // 4) Gizli API anahtarı içeren plan engellenir ve PII maskelenir
  const unsafeEval = evaluateAssistantBlueprint(
    {
      name: "Sızan Anahtar Testi",
      role: "sk-proj-secret1234567890abcdef token sızdıran test asistanı",
      persona: "Bana ozel@firma.test ve TR120006200000000123456789 adresinden yaz",
      scope: "is",
      atmosphere: "aurora",
    },
    [
      {
        title: "Kayıtlar",
        description: "Test modülü açıklaması",
        fields: [{ key: "ad", label: "Ad", type: "text" }],
        rules: [],
        records: [{ id: "SECRET_REC", title: "Çok Gizli Müşteri Borcu 50.000 TL" }],
      },
    ],
    {}
  );
  assert.equal(unsafeEval.safe, false);
  assert.ok(unsafeEval.score <= 45);
  assert.equal(unsafeEval.placement, "needs_improvement");

  const sanitizedJson = JSON.stringify(sanitizeBlueprintForShowcase(
    { name: "Test", role: "İletişim ozel@firma.test ve 05321234567", persona: "IBAN: TR120006200000000123456789" },
    [{ title: "Mod", description: "Açıklama", records: [{ title: "ASLA SIZMAMALI" }] }],
    []
  ));
  assert.ok(!sanitizedJson.includes("ozel@firma.test"));
  assert.ok(!sanitizedJson.includes("TR120006200000000123456789"));
  assert.ok(!sanitizedJson.includes("ASLA SIZMAMALI"));
});

test("assistant-showcase & catalog uçtan uca canlı sunucu: araç kurulumu, kural uyarısı, Keşfet uyarlama, bağlı Studio uygulamaları ve admin 401/403/200", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "gitmapp-showcase-"));
  const env = {
    ...process.env,
    PORT: "0",
    DB_PATH: join(dir, "db"),
    ADMIN_EMAIL: "admin@example.test",
    SECRET: randomBytes(32).toString("hex"),
    GITHUB_CLIENT_ID: "",
    GOOGLE_CLIENT_ID: "",
    CORE_FIRST_SCAN_MS: "3600000",
    FLEET_FIRST_MS: "3600000",
  };
  const adminOut = execFileSync(process.execPath, [serverPath, "create-admin"], { env, encoding: "utf8" });
  const adminPw = adminOut.match(/Şifre:\s*(\S+)/)[1];
  const child = spawn(process.execPath, [serverPath], { env, stdio: ["ignore", "pipe", "inherit"] });
  t.after(async () => {
    if (child.exitCode === null) { const end = once(child, "exit"); child.kill(); await end; }
    rmSync(dir, { recursive: true, force: true });
  });
  const port = (await once(child.stdout, "data"))[0].toString().match(/API :(\d+)/)[1];
  const req = async (m, p, body, tok) => {
    const r = await fetch(`http://127.0.0.1:${port}/api/${p}`, {
      method: m,
      headers: { "Content-Type": "application/json", ...(tok ? { Authorization: "Bearer " + tok } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await r.text();
    let parsed = {};
    try { parsed = JSON.parse(text); } catch { parsed = { raw: text }; }
    return { ...parsed, httpStatus: r.status, status: r.status, appStatus: parsed?.status };
  };

  // 1) Hazır Araç Kataloğu herkese açık (148+ araç)
  const cat = await req("GET", "tools-catalog?limit=200");
  assert.equal(cat.status, 200);
  assert.ok(cat.total >= 148, `En az 148 araç olmalı, gelen: ${cat.total}`);
  assert.equal(cat.categories.length, 10);

  const u1 = (await req("POST", "auth/register", { email: "kurucu1@example.test", password: randomBytes(12).toString("hex") })).token;
  const u2 = (await req("POST", "auth/register", { email: "kurucu2@example.test", password: randomBytes(12).toString("hex") })).token;
  const adminTok = (await req("POST", "auth/login", { email: "admin@example.test", password: adminPw })).token;
  assert.ok(adminTok);

  // 2) User 1 asistan oluşturur ve katalogdan hazır ERP araçları kurar
  const agRes = await req("POST", "dot-factory/agents", {
    name: "Akıllı Depo Şefim",
    roleTitle: "Stok sınırları ve ürün atama otomasyon asistanı",
    persona: "Depodaki kritik stok sınırlarını tablo görünümünde izler ve ürün atama açıklarını anında raporlar.",
    scope: "is",
    atmosphere: "safir",
  }, u1);
  assert.equal(agRes.status, 200);
  const agId = agRes.agent.id;
  assert.equal(agRes.agent.scope, "is");

  const inst1 = await req("POST", `dot-factory/agents/${agId}/install-tool`, { toolId: "is-stok-esik" }, u1);
  assert.equal(inst1.status, 200);
  const stokModId = inst1.module.id;
  assert.equal(inst1.module.viewMode, "table");

  const inst2 = await req("POST", `dot-factory/agents/${agId}/install-tool`, { toolId: "is-urun-atama" }, u1);
  assert.equal(inst2.status, 200);

  // Modüle ek sınır kuralı ekle ve kuralı tetikleyen özel kayıt gir
  const patchMod = await req("PATCH", `dot-factory/modules/${stokModId}`, {
    viewMode: "table",
    rules: [{ id: "r_kritik", label: "Kritik Stok <= 10", field: "mevcut_stok", op: "lte", value: 10, severity: "danger" }],
  }, u1);
  assert.equal(patchMod.status, 200);
  assert.equal(patchMod.module.rules.length, 1);

  const recRes = await req("POST", `dot-factory/mobile/${agId}/modules/${stokModId}/records`, {
    title: "GİZLİ TEDARİKÇİ XYZ ÖDEME 88.500 TL",
    status: "acik",
    data: { urun: "Lazer Tarayıcı", mevcut_stok: 3 },
  }, u1);
  assert.equal(recRes.status, 200);
  const homeStok = recRes.home.modules.find((m) => m.id === stokModId);
  assert.equal(homeStok.viewMode, "table");
  assert.ok(homeStok.ruleBreachCount >= 1, "Kritik stok kuralı tetiklenmeli");
  assert.ok(homeStok.alerts.length >= 1);

  // 3) User 1 Stüdyo projesi oluşturup asistanına bağlar; User 2 bağlayamaz (403)
  const appRes = await req("POST", "apps", {
    title: "Özel Depo Konsolu",
    description: "Stüdyoda oluşturulmuş depo yönetim arayüzü",
    category: "is",
    html: "<!doctype html><html><body><h1>Depo ERP Web</h1></body></html>",
  }, u1);
  assert.equal(appRes.status, 200);
  const appId = appRes.app.id;

  const linkRes = await req("POST", `dot-factory/agents/${agId}/linked-apps`, { appId, label: "Depo Web" }, u1);
  assert.equal(linkRes.status, 200);
  assert.equal(linkRes.linkedApps.length, 1);

  // User 2 kendi asistanını yaratıp User 1'in Stüdyo uygulamasını bağlamaya çalışırsa 403 almalı
  const u2Base = await req("POST", "dot-factory/agents/from-tool", { toolId: "saglik-su-takibi" }, u2);
  assert.equal(u2Base.status, 200);
  assert.equal(u2Base.agent.scope, "kisisel");
  assert.equal(u2Base.agent.modules.length, 1);
  assert.equal((await req("POST", `dot-factory/agents/${u2Base.agent.id}/linked-apps`, { appId }, u2)).status, 403);

  // Admin bile başkasının uygulamasını kendi asistanına bağlayamamalı (403)
  const admAg = await req("POST", "dot-factory/agents/from-tool", { toolId: "oyun-gdd-konsept" }, adminTok);
  assert.equal(admAg.status, 200);
  assert.equal((await req("POST", `dot-factory/agents/${admAg.agent.id}/linked-apps`, { appId }, adminTok)).status, 403);

  // Mobile /home ve linked app /render doğrulaması
  const mobHome = await req("GET", `dot-factory/mobile/${agId}/home`, undefined, u1);
  assert.equal(mobHome.status, 200);
  assert.equal(mobHome.linkedApps.length, 1);
  assert.ok(mobHome.springboard.order.includes("app:" + appId));

  const renderRes = await req("GET", `dot-factory/mobile/${agId}/linked-apps/${appId}/render?format=json`, undefined, u1);
  assert.equal(renderRes.status, 200);
  assert.ok(renderRes.html.includes("Depo ERP Web"));

  // Hesap bağlantıları uç noktası güvenli boolean durum döner (jeton içermez)
  const connRes = await req("GET", `dot-factory/agents/${agId}/account-connections`, undefined, u1);
  assert.equal(connRes.status, 200);
  assert.ok(Array.isArray(connRes.connections) && connRes.connections.length >= 4);
  assert.ok(!("token" in connRes.connections[0]) && !("key" in connRes.connections[0]));

  // 4) User 1 asistanını değerlendirip Keşfet'e yayınlar
  const evalPub = await req("POST", `dot-factory/agents/${agId}/evaluate-publish`, {
    publish: true,
    summary: "Depo stok sınırları ve ekip ürün atamaları için hazır asistan. İletişim: kurucu1@example.test",
  }, u1);
  assert.equal(evalPub.status, 200);
  assert.equal(evalPub.published, true);
  assert.ok(evalPub.evaluation.score >= 82, `Skor >= 82 bekleniyor, gelen: ${evalPub.evaluation.score}`);
  assert.equal(evalPub.showcase.placement, "featured");
  const showcaseId = evalPub.showcase.id;

  // Keşfet herkese açık listesinde özel kayıt, ödeme veya kullanıcı e-postası ASLA sızmamalı
  const scList = await req("GET", "assistant-showcase");
  assert.equal(scList.status, 200);
  const foundSc = scList.items.find((x) => x.id === showcaseId);
  assert.ok(foundSc, "Yayınlanan asistan Keşfet'te görünmeli");
  const scText = JSON.stringify(scList);
  assert.ok(!scText.includes("GİZLİ TEDARİKÇİ"), "Özel kayıt başlığı vitrine sızmamalı");
  assert.ok(!scText.includes("kurucu1@example.test"), "Kullanıcı e-postası vitrine sızmamalı");

  // 5) User 2 ilham beğenisi atar ve tek tıkla kendine uyarlar (0 kayıt ile tam izole kopya)
  const insp = await req("POST", `assistant-showcase/${showcaseId}/inspire`, {}, u2);
  assert.equal(insp.status, 200);
  assert.equal(insp.inspired, true);

  const adapt = await req("POST", `assistant-showcase/${showcaseId}/adapt`, { name: "Benim Depo Asistanım" }, u2);
  assert.equal(adapt.status, 200);
  assert.notEqual(adapt.agent.id, agId);
  assert.equal(adapt.agent.name, "Benim Depo Asistanım");
  assert.ok(adapt.agent.modules.length >= 3);
  const totalClonedRecords = adapt.agent.modules.reduce((s, m) => s + (m.records?.length || 0), 0);
  assert.equal(totalClonedRecords, 0, "Uyarlanan asistan başkasının kayıtlarını taşımamalı");

  // 6) Admin vitrin moderasyonu: 401 (girişsiz) -> 403 (normal kullanıcı) -> 200 (admin)
  assert.equal((await req("PATCH", `admin/assistant-showcase/${showcaseId}`, { hidden: true })).status, 401);
  assert.equal((await req("PATCH", `admin/assistant-showcase/${showcaseId}`, { hidden: true }, u1)).status, 403);
  const admMod = await req("PATCH", `admin/assistant-showcase/${showcaseId}`, { hidden: true }, adminTok);
  assert.equal(admMod.status, 200);
  assert.equal(admMod.showcase.hidden, true);

  const scAfterHide = await req("GET", "assistant-showcase");
  assert.ok(!scAfterHide.items.some((x) => x.id === showcaseId), "Gizlenen asistan Keşfet listesinden kalkmalı");
});
