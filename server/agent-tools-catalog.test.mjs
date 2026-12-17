import test from "node:test";
import assert from "node:assert/strict";
import {
  READY_TOOLS_CATALOG,
  TOOL_CATEGORIES,
  evaluateModuleRules,
  findReadyTool,
  normalizeModuleRules,
  parseNaturalRule,
  queryReadyTools,
  registerToolsCatalog,
} from "./agent-tools-catalog.mjs";

test("READY_TOOLS_CATALOG 148 benzersiz araç ve 10 kategori içerir", () => {
  assert.equal(TOOL_CATEGORIES.length, 10);
  assert.equal(READY_TOOLS_CATALOG.length, 148);

  const ids = new Set();
  const byCat = {};
  for (const t of READY_TOOLS_CATALOG) {
    assert.ok(t.id && /^[a-z0-9-]+$/.test(t.id), `Geçersiz id: ${t.id}`);
    assert.ok(!ids.has(t.id), `Yinelenen araç id: ${t.id}`);
    ids.add(t.id);
    assert.ok(["kisisel", "is", "hibrit"].includes(t.scope), `Geçersiz scope: ${t.scope}`);
    assert.ok(["module", "app", "game", "site"].includes(t.outputKind), `Geçersiz outputKind: ${t.outputKind}`);
    assert.ok(["cards", "table", "board"].includes(t.viewMode), `Geçersiz viewMode: ${t.viewMode}`);
    assert.ok(t.moduleSpec?.fields?.length >= 2, `Alanlar eksik: ${t.id}`);
    assert.ok(t.studioPrompt?.length >= 20, `studioPrompt eksik: ${t.id}`);
    byCat[t.category] = (byCat[t.category] || 0) + 1;
  }

  for (const c of TOOL_CATEGORIES) {
    assert.ok((byCat[c.id] || 0) >= 12, `Kategori yetersiz: ${c.id} (${byCat[c.id]})`);
  }
});

test("queryReadyTools ve findReadyTool Türkçe arama, kategori, kapsam ve oyun filtresini destekler", () => {
  const urunRes = queryReadyTools({ q: "ürün atama" });
  assert.ok(urunRes.tools.some((t) => t.id === "urun-atama-zimmet"));

  const suTool = findReadyTool("su takibi");
  assert.ok(suTool);
  assert.equal(suTool.category, "saglik");

  const stokTool = findReadyTool("stok");
  assert.ok(stokTool);
  assert.equal(stokTool.category, "is");

  const oyunRes = queryReadyTools({ category: "oyun" });
  assert.equal(oyunRes.total, 16);
  assert.ok(oyunRes.tools.some((t) => t.outputKind === "game"));

  const isOnly = queryReadyTools({ scope: "is", limit: 200 });
  assert.ok(isOnly.total > 20);
  assert.ok(isOnly.tools.every((t) => t.scope === "is"));
});

test("evaluateModuleRules stok eşiği (lte), bütçe sınırı (gte), durum (eq) ve gecikme (overdue) kurallarını doğru çalıştırır", () => {
  const nowMs = Date.UTC(2026, 11, 17, 12, 0, 0); // 2026-12-17
  const rules = normalizeModuleRules([
    { id: "r_stok", label: "Kritik stok ≤ 10", field: "adet", op: "lte", value: 10, severity: "danger" },
    { id: "r_butce", label: "Bütçe ≥ 25000", field: "tutar", op: "gte", value: 25000, severity: "warn" },
    { id: "r_bekle", label: "Atama bekliyor", field: "atama_durumu", op: "eq", value: "Bekliyor", severity: "warn" },
    { id: "r_gec", label: "Termin geçti", field: "termin", op: "overdue", severity: "danger" },
  ]);

  const records = [
    {
      id: "R1",
      title: "Tansiyon Aleti",
      status: "acik",
      amountKurus: 120000,
      data: { adet: "4", atama_durumu: "Bekliyor", termin: "2026-12-10" },
    },
    {
      id: "R2",
      title: "Sunucu Alımı",
      status: "acik",
      amountKurus: 3200000, // 32.000 TL
      data: { adet: "20", atama_durumu: "Atandı", termin: "2026-12-25" },
    },
    {
      id: "R3",
      title: "Tamamlanmış İş",
      status: "tamamlandi",
      amountKurus: 100000,
      data: { adet: "25", termin: "2026-12-01" }, // Tamamlandı olduğu için overdue olmamalı
    },
    {
      id: "R4",
      title: "Boş Kayıt",
      status: "acik",
      amountKurus: 0,
      data: {}, // Değeri olmayan alan lte ile yanlış alarm vermemeli
    },
  ];

  const evalRes = evaluateModuleRules(rules, records, nowMs);
  assert.equal(evalRes.breachCount, 2);
  assert.equal(evalRes.alerts.length, 4);
  assert.deepEqual(evalRes.byRecordId.R1.map((x) => x.ruleId), ["r_stok", "r_bekle", "r_gec"]);
  assert.deepEqual(evalRes.byRecordId.R2.map((x) => x.ruleId), ["r_butce"]);
  assert.equal(evalRes.byRecordId.R3, undefined);
  assert.equal(evalRes.byRecordId.R4, undefined);
});

test("parseNaturalRule Türkçe doğal sınır ve gecikme ifadelerini kurala çevirir", () => {
  const fields = [
    { key: "adet", label: "Mevcut Adet", type: "number" },
    { key: "tutar", label: "Tutar (₺)", type: "currency" },
    { key: "termin", label: "Termin", type: "date" },
    { key: "durum", label: "Durum", type: "status" },
  ];

  const r1 = parseNaturalRule("stok 10 altına düşerse uyar", fields);
  assert.equal(r1.field, "adet");
  assert.equal(r1.op, "lte");
  assert.equal(r1.value, 10);

  const r2 = parseNaturalRule("tutar 25000 üstüne çıkarsa limit uyarısı", fields);
  assert.equal(r2.field, "tutar");
  assert.equal(r2.op, "gte");
  assert.equal(r2.value, 25000);

  const r3 = parseNaturalRule("termin geçerse kırmızı uyar", fields);
  assert.equal(r3.field, "termin");
  assert.equal(r3.op, "overdue");

  const r4 = parseNaturalRule("durum Beklemede olursa uyar", fields);
  assert.equal(r4.field, "durum");
  assert.equal(r4.op, "eq");
  assert.equal(r4.value, "Beklemede");
});

test("registerToolsCatalog uç noktaları filtreli listeler ve olmayan araçta 404 döner", async () => {
  const routes = new Map();
  const route = (method, path, fn) => routes.set(`${method} ${path}`, fn);
  const need = (cond, code, msg) => {
    if (!cond) {
      const e = new Error(msg);
      e.code = code;
      throw e;
    }
  };

  registerToolsCatalog({ route, need });

  const listFn = routes.get("GET /api/tools-catalog");
  const all = listFn({ url: new URL("http://test/api/tools-catalog?category=crm&limit=5") });
  assert.equal(all.totalCatalog, 148);
  assert.equal(all.total, 16);
  assert.equal(all.tools.length, 5);

  const getFn = routes.get("GET /api/tools-catalog/:id");
  const one = getFn({ params: { id: "urun-atama-zimmet" } });
  assert.equal(one.tool.title, "Ürün Atama & Zimmet Takibi");

  assert.throws(() => getFn({ params: { id: "olmayan-arac" } }), (err) => err.code === 404);
});
