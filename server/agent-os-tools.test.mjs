import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import {
  AGENT_OS_TOOLS,
  parseAgentToolDirective,
  runAgentOsLoop,
} from "./agent-os-tools.mjs";
import { inferModuleSpec } from "./dot-factory.mjs";

function makeTestEnv() {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, email TEXT);
    CREATE TABLE dot_agents(
      id TEXT PRIMARY KEY, owner_id TEXT, name TEXT, role_title TEXT, persona TEXT,
      category TEXT, version INT DEFAULT 1, updated TEXT
    );
    CREATE TABLE dot_modules(
      id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, slug TEXT, title TEXT,
      kind TEXT, icon TEXT, color TEXT, view_mode TEXT DEFAULT 'cards', rules_json TEXT DEFAULT '[]',
      description TEXT, schema_json TEXT,
      kpis_json TEXT, version INT DEFAULT 1, archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_records(
      id TEXT PRIMARY KEY, owner_id TEXT, module_id TEXT, agent_id TEXT,
      title TEXT, status TEXT, amount_kurus INT DEFAULT 0, data_json TEXT, source TEXT,
      archived INT DEFAULT 0, created TEXT, updated TEXT
    );
    CREATE TABLE dot_factory_approvals(
      id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT,
      payload_json TEXT, status TEXT, decided_at TEXT, created TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE dot_factory_audit(
      id INTEGER PRIMARY KEY AUTOINCREMENT, owner_id TEXT, agent_id TEXT, kind TEXT, summary TEXT, created TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE dot_agent_media(
      id TEXT PRIMARY KEY, owner_id TEXT, agent_id TEXT, asset_id TEXT,
      kind TEXT DEFAULT 'image', prompt TEXT DEFAULT '', model TEXT DEFAULT '',
      mime_type TEXT DEFAULT 'image/png', source_url TEXT DEFAULT '',
      archived INTEGER NOT NULL DEFAULT 0, created TEXT DEFAULT (datetime('now'))
    );
  `);

  db.prepare("INSERT INTO users VALUES('U1','u1@gitmapp.test')").run();
  db.prepare("INSERT INTO dot_agents VALUES('DA1','U1','Atlas OS','Kişisel Asistan','Yardımcı','ozel',1,datetime('now'))").run();

  const q = (sql) => db.prepare(sql);
  const rid = (n = 8) => randomBytes(n).toString("hex").slice(0, n);
  const nowSql = () => "2026-12-16 12:00:00";
  const audit = (ownerId, agentId, kind, summary) => {
    q("INSERT INTO dot_factory_audit(owner_id, agent_id, kind, summary) VALUES(?,?,?,?)").run(ownerId, agentId, kind, summary);
  };
  const createModuleInternal = (ownerId, agentId, spec) => {
    const id = "DM" + rid(6).toUpperCase();
    q(`INSERT INTO dot_modules(id, owner_id, agent_id, slug, title, kind, icon, color, view_mode, rules_json, description, schema_json, kpis_json, version, archived, created, updated)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,1,0,?,?)`)
      .run(
        id, ownerId, agentId,
        String(spec.title || "modul").toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        spec.title, spec.kind || "custom", spec.icon || "grid", spec.color || "#2563eb",
        spec.viewMode || "cards", JSON.stringify(spec.rules || []),
        spec.description || "", JSON.stringify(spec.fields || []), JSON.stringify(spec.kpis || []),
        nowSql(), nowSql()
      );
    return q("SELECT * FROM dot_modules WHERE id=?").get(id);
  };
  const moduleView = (m) => {
    const recs = q("SELECT * FROM dot_records WHERE module_id=? AND COALESCE(archived,0)=0").all(m.id);
    return {
      id: m.id,
      title: m.title,
      slug: m.slug,
      kind: m.kind,
      viewMode: m.view_mode || "cards",
      rules: JSON.parse(m.rules_json || "[]"),
      fields: JSON.parse(m.schema_json || "[]"),
      recordCount: recs.length,
      openCount: recs.filter((r) => r.status !== "tamamlandi").length,
    };
  };

  return {
    db, q, rid, nowSql, audit, createModuleInternal, moduleView, inferModuleSpec,
    user: { id: "U1", email: "u1@gitmapp.test" },
    agent: q("SELECT * FROM dot_agents WHERE id='DA1'").get(),
    fullPerms: {
      read_records: true, write_records: true, create_modules: true, evolve_schema: true,
      summarize_mail: true, web_research: true, generate_media: true,
      require_approval_external: true, require_approval_money: true, require_approval_archive: true,
    },
  };
}

test("parseAgentToolDirective doğrudan JSON, markdown kod bloğu ve düz metin fallback ayrıştırır", () => {
  assert.ok(AGENT_OS_TOOLS.length >= 15);
  assert.ok(AGENT_OS_TOOLS.some((t) => t.name === "brainstorm_ideas"));

  const direct = parseAgentToolDirective('{"tool":"list_apps","args":{"limit":5}}');
  assert.equal(direct.tool, "list_apps");
  assert.deepEqual(direct.args, { limit: 5 });

  const fenced = parseAgentToolDirective('```json\n{"tool":"web_research","args":{"query":"medikal crm"}}\n```');
  assert.equal(fenced.tool, "web_research");
  assert.equal(fenced.args.query, "medikal crm");

  const finalObj = parseAgentToolDirective('Özet: {"final":"İşlem tamam."}');
  assert.equal(finalObj.final, "İşlem tamam.");

  const plain = parseAgentToolDirective("Doğal düz yanıt");
  assert.equal(plain.tool, undefined);
  assert.equal(plain.final, "Doğal düz yanıt");
});

test("runAgentOsLoop çok adımlı web_research -> create_app -> add_record -> final döngüsünü [DIŞ VERİ] sınırıyla yürütür", async () => {
  const env = makeTestEnv();
  const seenPrompts = [];
  const steps = [
    '{"tool":"web_research","args":{"query":"Anadolu Medikal"}}',
    '{"tool":"create_app","args":{"title":"Medikal CRM","kind":"crm"}}',
    '{"tool":"add_record","args":{"title":"Anadolu Medikal","status":"acik","amountTl":42000}}',
    '{"final":"Anadolu Medikal araştırıldı, Medikal CRM kuruldu ve 42.000 TL fırsat eklendi."}',
  ];
  let callIdx = 0;

  const out = await runAgentOsLoop({
    q: env.q, rid: env.rid, nowSql: env.nowSql, audit: env.audit,
    user: env.user, agent: env.agent, perms: env.fullPerms,
    userMessage: "Anadolu Medikal'i araştır, CRM kur ve 42.000 TL fırsat ekle",
    aiReady: () => true,
    chat: async (messages) => {
      seenPrompts.push(messages);
      return { text: steps[callIdx++] || '{"final":"Bitti"}' };
    },
    webSearch: async (query) => ({
      provider: "Brave",
      sources: [{ title: `${query} Kurumsal`, url: "https://anadolumedikal.example", snippet: "B2B medikal tedarik" }],
      page: { url: "https://anadolumedikal.example", title: "Anadolu Medikal", text: "Medikal ekipman tedarikçisi" },
    }),
    createModuleInternal: env.createModuleInternal,
    moduleView: env.moduleView,
    inferModuleSpec: env.inferModuleSpec,
    maxSteps: 4,
  });

  assert.equal(out.toolTrace.length, 3);
  assert.deepEqual(out.toolTrace.map((t) => t.name), ["web_research", "create_app", "add_record"]);
  assert.ok(out.toolTrace.every((t) => t.ok));
  assert.equal(out.webSources.length, 1);
  assert.equal(out.webSources[0].url, "https://anadolumedikal.example");
  assert.ok(out.createdModuleId);
  assert.equal(out.touchedModuleId, out.createdModuleId);
  assert.match(out.reply, /42\.000 TL/);

  const obsMsg = seenPrompts[1].find((m) => String(m.content || "").includes("ARAÇ ÇIKTISI (web_research)"));
  assert.ok(obsMsg && obsMsg.content.includes("[DIŞ VERİ"), "Web verisi [DIŞ VERİ] etiketiyle sınırlandırılmalı");

  const rec = env.q("SELECT * FROM dot_records WHERE module_id=?").get(out.createdModuleId);
  assert.equal(rec.title, "Anadolu Medikal");
  assert.equal(rec.amount_kurus, 4200000);
  env.db.close();
});

test("update_record bulanık eşleşmeyle kayıt günceller ve generate_image dot_agent_media tablosuna yazar", async () => {
  const env = makeTestEnv();
  const mod = env.createModuleInternal("U1", "DA1", { title: "Satış CRM", kind: "crm" });
  env.q(`INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, archived, created, updated)
         VALUES('DR1','U1',?,'DA1','Anadolu Medikal Teklif','acik',1500000,'{}','text',0,datetime('now'),datetime('now'))`).run(mod.id);

  const assetUuid = "img_11111111-2222-3333-4444-555555555555";
  const replies = [
    '{"tool":"update_record","args":{"query":"Anadolu Medikal","status":"tamamlandı","amountTl":28500}}',
    '{"tool":"generate_image","args":{"prompt":"Minimalist medikal marka logosu","aspect":"1:1","style":"minimal"}}',
    '{"final":"Kayıt güncellendi ve logo Medya galerisine eklendi."}',
  ];
  let idx = 0;

  const out = await runAgentOsLoop({
    q: env.q, rid: env.rid, nowSql: env.nowSql, audit: env.audit,
    user: env.user, agent: env.agent, perms: env.fullPerms,
    activeModuleId: mod.id,
    userMessage: "Anadolu Medikal kaydını tamamlandı yap ve 28500 TL olsun, bir de logo üret",
    aiReady: () => true,
    chat: async () => ({ text: replies[idx++] }),
    generateImage: async () => ({ model: "gpt-image-1.5", images: [{ assetId: assetUuid, mimeType: "image/png" }] }),
    createModuleInternal: env.createModuleInternal,
    moduleView: env.moduleView,
    inferModuleSpec: env.inferModuleSpec,
  });

  const rec = env.q("SELECT status, amount_kurus FROM dot_records WHERE id='DR1'").get();
  assert.equal(rec.status, "tamamlandi");
  assert.equal(rec.amount_kurus, 2850000);

  assert.equal(out.mediaItems.length, 1);
  assert.equal(out.mediaItems[0].assetId, assetUuid);
  const mediaRow = env.q("SELECT * FROM dot_agent_media WHERE agent_id='DA1'").get();
  assert.equal(mediaRow.asset_id, assetUuid);
  assert.equal(mediaRow.model, "gpt-image-1.5");
  env.db.close();
});

test("delete_record ve delete_app doğrudan silme yapmaz, bekleyen onay kaydı oluşturur", async () => {
  const env = makeTestEnv();
  const mod = env.createModuleInternal("U1", "DA1", { title: "Sipariş CRM", kind: "crm" });
  env.q(`INSERT INTO dot_records(id, owner_id, module_id, agent_id, title, status, amount_kurus, data_json, source, archived, created, updated)
         VALUES('DR_KEEP','U1',?,'DA1','Kuzey Eczane Siparişi','acik',0,'{}','text',0,datetime('now'),datetime('now'))`).run(mod.id);

  const recDelOut = await runAgentOsLoop({
    q: env.q, rid: env.rid, nowSql: env.nowSql, audit: env.audit,
    user: env.user, agent: env.agent, perms: env.fullPerms,
    userMessage: "Kuzey Eczane kaydını sil",
    aiReady: () => true,
    chat: async () => ({ text: '{"tool":"delete_record","args":{"query":"Kuzey Eczane"}}' }),
    createModuleInternal: env.createModuleInternal,
    moduleView: env.moduleView,
    inferModuleSpec: env.inferModuleSpec,
  });
  assert.equal(recDelOut.approval?.kind, "archive_record");
  assert.equal(recDelOut.approval?.recordId, "DR_KEEP");
  assert.equal(env.q("SELECT archived FROM dot_records WHERE id='DR_KEEP'").get().archived, 0);

  const modDelOut = await runAgentOsLoop({
    q: env.q, rid: env.rid, nowSql: env.nowSql, audit: env.audit,
    user: env.user, agent: env.agent, perms: env.fullPerms,
    userMessage: "Sipariş CRM uygulamasını sil",
    aiReady: () => true,
    chat: async () => ({ text: '{"tool":"delete_app","args":{"appTitle":"Sipariş CRM"}}' }),
    createModuleInternal: env.createModuleInternal,
    moduleView: env.moduleView,
    inferModuleSpec: env.inferModuleSpec,
  });
  assert.equal(modDelOut.approval?.kind, "archive_app");
  assert.equal(modDelOut.approval?.moduleId, mod.id);
  assert.equal(env.q("SELECT archived FROM dot_modules WHERE id=?").get(mod.id).archived, 0);
  assert.equal(env.q("SELECT COUNT(*) n FROM dot_factory_approvals WHERE status='pending'").get().n, 2);
  env.db.close();
});

test("yetkisi kapalı araçlar çalıştırılmaz ve yan etki üretmez", async () => {
  const env = makeTestEnv();
  let webCalled = 0;
  let imgCalled = 0;
  const restricted = {
    ...env.fullPerms,
    web_research: false,
    generate_media: false,
    write_records: false,
  };
  const calls = [
    '{"tool":"web_research","args":{"query":"test"}}',
    '{"tool":"generate_image","args":{"prompt":"mavi ikon"}}',
    '{"tool":"add_record","args":{"title":"İzinsiz Kayıt"}}',
    '{"final":"Yetki engeli nedeniyle işlemler durduruldu."}',
  ];
  let idx = 0;

  const out = await runAgentOsLoop({
    q: env.q, rid: env.rid, nowSql: env.nowSql, audit: env.audit,
    user: env.user, agent: env.agent, perms: restricted,
    userMessage: "Araştır, görsel çiz ve kayıt ekle",
    aiReady: () => true,
    chat: async () => ({ text: calls[idx++] }),
    webSearch: async () => { webCalled++; return { sources: [] }; },
    generateImage: async () => { imgCalled++; return { images: [{ assetId: "img_1" }] }; },
    createModuleInternal: env.createModuleInternal,
    moduleView: env.moduleView,
    inferModuleSpec: env.inferModuleSpec,
  });

  assert.equal(webCalled, 0);
  assert.equal(imgCalled, 0);
  assert.equal(out.toolTrace.length, 3);
  assert.ok(out.toolTrace.every((t) => t.ok === false));
  assert.equal(env.q("SELECT COUNT(*) n FROM dot_records").get().n, 0);
  assert.equal(env.q("SELECT COUNT(*) n FROM dot_agent_media").get().n, 0);
  env.db.close();
});

test("install_tool, add_rule ve list_linked_apps çok adımlı döngüde çalışır", async () => {
  const env = makeTestEnv();
  const calls = [
    '{"tool":"install_tool","args":{"toolId":"urun-atama-zimmet"}}',
    '{"tool":"add_rule","args":{"ruleText":"miktar 3 altına düşerse uyar"}}',
    '{"tool":"list_linked_apps","args":{}}',
    '{"final":"Ürün Atama & Zimmet aracı sınır kuralıyla kuruldu."}',
  ];
  let idx = 0;

  const out = await runAgentOsLoop({
    q: env.q, rid: env.rid, nowSql: env.nowSql, audit: env.audit,
    user: env.user, agent: env.agent, perms: env.fullPerms,
    userMessage: "Ürün atama aracını kur, miktar 3 altına düşerse uyar ve bağlı uygulamaları listele",
    aiReady: () => true,
    chat: async () => ({ text: calls[idx++] }),
    createModuleInternal: env.createModuleInternal,
    moduleView: env.moduleView,
    inferModuleSpec: env.inferModuleSpec,
  });

  assert.equal(out.toolTrace.length, 3);
  assert.ok(out.toolTrace.every((t) => t.ok === true));
  assert.ok(out.createdModuleId);
  const modRow = env.q("SELECT * FROM dot_modules WHERE id=?").get(out.createdModuleId);
  assert.equal(modRow.title, "Ürün Atama & Zimmet Takibi");
  assert.equal(modRow.view_mode, "table");
  const rules = JSON.parse(modRow.rules_json || "[]");
  assert.ok(rules.some((r) => r.field === "miktar" && r.op === "lte" && r.value === 3));
  env.db.close();
});
