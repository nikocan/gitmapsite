import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  buildDotSystemContext,
  buildDotSovereignPrompt,
  parseSovereignReply,
  runDotChatWithFailover,
  verifyLiveUrl,
  searchDotSkills,
  DOT_TOOL_CATALOG,
  DOT_NAVIGATION_VIEWS,
  USER_NAVIGATION_VIEWS,
  ADMIN_NAVIGATION_VIEWS
} from "./dot-brain.mjs";

test("buildDotSystemContext canlı sistem özetini sır sızdırmadan üretir", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`
    CREATE TABLE apps (id TEXT PRIMARY KEY, owner_id TEXT);
    CREATE TABLE agent_projects (id TEXT PRIMARY KEY);
    CREATE TABLE user_keys (user_id TEXT, provider TEXT, enc TEXT);
    CREATE TABLE hostinger_deploy_runs (id TEXT PRIMARY KEY, user_id TEXT, domain TEXT, status TEXT, live_url TEXT, error TEXT, created TEXT, finished TEXT);
  `);
  db.prepare("INSERT INTO apps VALUES ('a1','u1'),('a2','u1')").run();
  db.prepare("INSERT INTO user_keys VALUES ('u1','openai','ENC:secret')").run();
  db.prepare("INSERT INTO hostinger_deploy_runs VALUES ('r1','u1','kafem.com','ok','https://kafem.com',NULL,'2026-12-10','2026-12-10')").run();

  const ctx = buildDotSystemContext({
    db,
    user: { id: "u1", github_token: "tok", hostinger_token: "htok" },
    screen: "studio",
    policy: "auto",
    query: "e-ticaret ödeme tasarımı"
  });

  assert.equal(ctx.policy.id, "auto");
  assert.equal(ctx.capabilities.appsCount, 2);
  assert.equal(ctx.capabilities.connectors.github, true);
  assert.equal(ctx.capabilities.connectors.hostinger, true);
  assert.deepEqual(ctx.capabilities.connectors.customProviders, ["openai"]);
  assert.equal(ctx.capabilities.lastHostingerDeploy.liveUrl, "https://kafem.com");
  assert.ok(ctx.capabilities.skillsCatalogCount > 10);
  assert.ok(!JSON.stringify(ctx).includes("ENC:secret"));
  assert.ok(!JSON.stringify(ctx).includes("htok"));
});

test("parseSovereignReply geçerli uiActions ve proposal nesnelerini ayrıştırır, tehlikeli seçicileri eler", () => {
  const raw = JSON.stringify({
    reply: "Bağlantılar ekranını açıyorum ve Hostinger VPS yayın çekmecesini hazırlıyorum.",
    tone: "ogretici",
    proposal: { kind: "publish", domain: "https://Kafem.com/test" },
    uiActions: [
      { type: "navigate", view: "baglantilar", label: "Bağlantılar açılıyor" },
      { type: "navigate", view: "javascript:alert(1)", label: "kötü" },
      { type: "highlight", selector: ".wh-pub", label: "Canlıya Al düğmesi" },
      { type: "highlight", selector: "<script>evil()</script>", label: "kötü" },
      { type: "open_publish_drawer", label: "Yayın çekmecesi" }
    ]
  });

  const out = parseSovereignReply(raw, { canWork: true });
  assert.equal(out.tone, "ogretici");
  assert.deepEqual(out.proposal, { kind: "publish", domain: "kafem.com" });
  assert.equal(out.uiActions.length, 3);
  assert.deepEqual(out.uiActions.map((a) => a.type), ["navigate", "highlight", "open_publish_drawer"]);
});

test("runDotChatWithFailover birincil model kesilince yedek modele geçip şeffaf not döner", async () => {
  const res = await runDotChatWithFailover({
    user: { id: "u1" },
    messages: [{ role: "user", content: "Durum nedir?" }],
    primaryChat: async () => { throw new Error("HTTP 429 rate limit"); },
    fallbackChat: async () => JSON.stringify({ reply: "Sistem sağlıklı, devam edebiliriz.", tone: "aciklayici", proposal: null, uiActions: [] })
  });

  assert.match(res.failoverNote, /yedek modelle kesintisiz devam edildi/i);
  assert.match(res.raw, /Sistem sağlıklı/);
});

test("verifyLiveUrl SSRF koruması uygular ve canlı HTTPS siteyi doğrular", async () => {
  const blocked = await verifyLiveUrl("http://127.0.0.1:8787", { allowLocal: false });
  assert.equal(blocked.ok, false);
  assert.match(blocked.error, /SSRF/i);

  const okRes = await verifyLiveUrl("uygulamam.com", {
    allowLocal: true,
    fetchImpl: async (url) => ({
      ok: true,
      status: 200,
      url,
      text: async () => "<!doctype html><html><head><title>Kafem Canlı</title></head><body>Merhaba</body></html>"
    })
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.https, true);
  assert.equal(okRes.title, "Kafem Canlı");
  assert.match(okRes.summary, /SSL aktif/);
});

test("searchDotSkills ve buildDotSovereignPrompt Türkçe beceri eşleşmesi ve onay sınırlarını taşır", () => {
  const skills = searchDotSkills("tasarım ui", 4);
  assert.ok(skills.length > 0);
  assert.ok(DOT_TOOL_CATALOG.some((t) => t.name === "yayin_hazirla" && t.auto === false));
  const prompt = buildDotSovereignPrompt({ channel: "text", timing: "10 Aralık 2026", context: { screen: "studio" }, policy: "auto" });
  assert.match(prompt, /CLAUDE\.md/);
  assert.match(prompt, /uiActions/);
});

test("v6.96.0: ana ekrandan yeni_proje önerisi, studio_control/approve_pending eylemleri ve liveScreen hata bağlamı ayrıştırılır", () => {
  const ctx = buildDotSystemContext({
    db: null,
    user: { id: "u1" },
    screen: "ana",
    liveScreen: { view: "studio", title: "Nova CRM", kind: "app", model: "gemini-2.5-flash", hasDocument: true, lastError: "404 model bulunamadı" }
  });
  assert.equal(ctx.liveScreen.title, "Nova CRM");
  assert.match(ctx.lastError, /404/);

  const raw = JSON.stringify({
    reply: "Diş kliniği randevu uygulamasını Stüdyo'da sıfırdan başlatıyorum.",
    tone: "aciklayici",
    proposal: { kind: "new_project", targetKind: "app", text: "Diş kliniği için online randevu ve tedavi takibi uygulaması oluştur." },
    uiActions: [
      { type: "start_new_project", kind: "app", prompt: "Diş kliniği için online randevu uygulaması oluştur.", label: "Yeni proje başlatılıyor" },
      { type: "studio_control", action: "onizleme_ac", label: "Önizleme açılıyor" },
      { type: "studio_control", action: "illegal_action", label: "Engellenmeli" },
      { type: "approve_pending", label: "Onay çalıştırılıyor" }
    ]
  });
  // canWork=false olsa bile (Yeni çalışma / #ana ekranı) new_project önerisi kabul edilmeli
  const parsed = parseSovereignReply(raw, { canWork: false });
  assert.equal(parsed.proposal.kind, "new_project");
  assert.equal(parsed.proposal.targetKind, "app");
  assert.equal(parsed.uiActions.length, 3);
  assert.deepEqual(parsed.uiActions.map((a) => a.type), ["start_new_project", "studio_control", "approve_pending"]);
});

test("v6.99.0: open_spatial_window ve run_ops_scan eylemleri güvenli pencere filtresiyle ayrıştırılır", () => {
  const raw = JSON.stringify({
    reply: "3B Mail Kutusu penceresini açıp SLA taramasını başlatıyorum.",
    tone: "aciklayici",
    proposal: null,
    uiActions: [
      { type: "open_spatial_window", window: "mail", focus: true, label: "3B Mail açılıyor" },
      { type: "open_spatial_window", window: "evil_window", focus: false, label: "Engellenmeli" },
      { type: "run_ops_scan", label: "SLA taranıyor" }
    ]
  });
  const parsed = parseSovereignReply(raw, { canWork: false });
  assert.equal(parsed.uiActions.length, 2);
  assert.deepEqual(parsed.uiActions[0], { type: "open_spatial_window", window: "mail", focus: true, label: "3B Mail açılıyor" });
  assert.deepEqual(parsed.uiActions[1], { type: "run_ops_scan", label: "SLA taranıyor" });
});

test("v6.114.0: genişletilmiş navigasyon görünümleri, pasif ret yasağı, düz metin sarılı JSON, blueprint ve suggestions ayrıştırması", () => {
  assert.equal(DOT_NAVIGATION_VIEWS.otomasyon, "Git8");
  assert.equal(DOT_NAVIGATION_VIEWS.temalar, "Temalar");
  assert.equal(DOT_NAVIGATION_VIEWS.magaza, "Keşfet");

  const prompt = buildDotSovereignPrompt({ channel: "text", timing: "11 Aralık 2026", context: { screen: "otomasyon" }, policy: "auto" });
  assert.match(prompt, /ASLA 'şu an açık bir proje veya Stüdyo oturumu yok/);
  assert.match(prompt, /blueprint/);
  assert.match(prompt, /suggestions/);

  // Model JSON dışında açıklama metni sarsa bile güvenli ayrıştırma çalışmalı
  const wrapped = `İşte planın:\n\`\`\`json\n${JSON.stringify({
    reply: "Harika! **Emlakçı Mobil** uygulamanı hazırladım.",
    tone: "aciklayici",
    proposal: { kind: "new_project", targetKind: "app", text: "Emlakçılar için portföy, müşteri takibi ve randevu planlama mobil uygulaması oluştur" },
    blueprint: {
      title: "Emlakçı <script>Portföy</script>",
      kind: "app",
      platform: "mobil",
      summary: "Portföy, müşteri CRM ve randevu takibini birleştiren mobil uygulama.",
      modules: ["Portföy & İlanlar", "Müşteri CRM", "Randevu Takvimi", "Fotoğraf Yükleme", "Notlar", "Fazla Modül"],
      templateId: "akisoperasyon",
      prompt: "Emlakçılar için portföy, müşteri takibi ve randevu planlama mobil uygulaması oluştur"
    },
    suggestions: ["Portföy odaklı olsun", "Portföy odaklı olsun", "Önce harita görünümü ekle", "<b>Müşteri CRM</b> öncelikli", "Dördüncü elenmeli"],
    uiActions: [{ type: "navigate", view: "otomasyon", label: "Git8 açılıyor" }]
  })}\n\`\`\`\nHazır olduğunda başlatabiliriz.`;

  const out = parseSovereignReply(wrapped, { canWork: false });
  assert.match(out.text, /Emlakçı Mobil/);
  assert.equal(out.proposal.kind, "new_project");
  assert.equal(out.blueprint.title, "Emlakçı scriptPortföy/script");
  assert.equal(out.blueprint.platform, "mobil");
  assert.equal(out.blueprint.templateId, "akisoperasyon");
  assert.equal(out.blueprint.modules.length, 5);
  assert.deepEqual(out.suggestions, ["Portföy odaklı olsun", "Önce harita görünümü ekle", "bMüşteri CRM/b öncelikli"]);
  assert.deepEqual(out.uiActions, [{ type: "navigate", view: "otomasyon", label: "Git8 açılıyor" }]);

  // canWork=false iken proposal.kind="work" hala engellenmeli
  const blockedWork = parseSovereignReply(JSON.stringify({
    reply: "Düzenliyorum",
    proposal: { kind: "work", text: "Açık projeyi değiştir" }
  }), { canWork: false });
  assert.equal(blockedWork.proposal, undefined);
});

test("v6.118.0: Siri tuval varyantları, webSearch, branchAction, beceri arama ve yeni UI eylemleri", () => {
  const toolNames = DOT_TOOL_CATALOG.map(t => t.name);
  for (const name of ["web_ara", "dal_durumu", "pr_ac"]) {
    assert.ok(toolNames.includes(name), "Katalog aracı eksik: " + name);
  }

  const matchedSkills = searchDotSkills("emlak portföy tasarım dashboard");
  assert.ok(Array.isArray(matchedSkills) && matchedSkills.length > 0);

  const raw = JSON.stringify({
    reply: "Dribbble esintili 3 varyant, canlı web araştırması ve dal önerisi hazırladım.",
    tone: "aciklayici",
    proposal: { kind: "new_project", targetKind: "site", text: "Modern SaaS kontrol paneli tasarla" },
    blueprint: {
      title: "SaaS Kontrol Paneli",
      kind: "site",
      platform: "web",
      summary: "Canlı metrikler ve ekip akışı için cam efektli kontrol paneli.",
      modules: ["Üst KPI", "Akış Grafiği", "Dal Durumu"],
      prompt: "Modern SaaS kontrol paneli tasarla"
    },
    webSearch: {
      query: "saas analytics dashboard ui",
      autoPreview: true
    },
    branchAction: {
      action: "open_pr",
      appId: "app-u1",
      branches: ["feat/ui-refresh"],
      into: "main"
    },
    uiActions: [
      { type: "open_canvas", tab: "design", label: "Tuval açılıyor" },
      { type: "web_search", query: "saas analytics dashboard ui", label: "Web aranıyor" },
      { type: "branch_inspect", branch: "feat/ui-refresh", label: "Dal inceleniyor" },
      { type: "unknown_evil_action", label: "Reddedilmeli" }
    ]
  });

  const parsed = parseSovereignReply(raw, { canWork: false, userQuery: "saas kontrol paneli tasarla" });
  assert.equal(parsed.blueprint.variants.length, 3);
  assert.ok(Array.isArray(parsed.blueprint.palette) && parsed.blueprint.palette.length >= 2);
  assert.ok(Array.isArray(parsed.blueprint.skills) && parsed.blueprint.skills.length >= 1);
  assert.equal(parsed.webSearch?.query, "saas analytics dashboard ui");
  assert.equal(parsed.webSearch?.autoPreview, true);
  assert.equal(parsed.branchAction?.action, "open_pr");
  assert.deepEqual(parsed.branchAction?.branches, ["feat/ui-refresh"]);
  assert.equal(parsed.branchAction?.into, "main");
  assert.deepEqual(
    parsed.uiActions.map(a => a.type),
    ["open_canvas", "web_search", "branch_inspect"]
  );
});

test("Yönetim görünümleri, iş bağlantıları ve OpenAI koordinatör istemi eski model kayıtlarını etkin saymaz", () => {
  for (const view of ["filo", "portfoy", "siparisler", "odemeler", "eposta", "kullanicilar", "core", "radar", "kesfet"]) {
    assert.ok(DOT_NAVIGATION_VIEWS[view], "Yönetim ekranı eksik: " + view);
  }

  const fakeDb = {
    prepare(sql) {
      return {
        all: () => (/user_keys/.test(sql) ? [{ provider: "hostinger" }, { provider: "openai" }, { provider: "gemini" }, { provider: "canva" }, { provider: "higgsfield" }] : []),
        get: () => (/mcp_servers/.test(sql) ? { n: 2 } : { n: 0 })
      };
    }
  };

  const gitCtx = buildDotSystemContext({
    db: fakeDb,
    user: { id: "adm-1", google_sub: "g-sub-123", github_login: "nikocan" },
    screen: "filo",
    adminMode: true
  });
  assert.equal(gitCtx.adminMode, true);
  assert.equal(gitCtx.persona, "git");
  assert.equal(gitCtx.coordinator.id, "git");
  assert.equal(gitCtx.coordinator.engine, "openai");
  assert.equal(gitCtx.capabilities.connectors.google, true);
  assert.equal(gitCtx.capabilities.connectors.github, true);
  assert.equal(gitCtx.capabilities.connectors.hostinger, true);
  assert.equal(gitCtx.capabilities.connectors.openai, true);
  assert.equal(gitCtx.capabilities.connectors.gemini, undefined);
  assert.equal(gitCtx.capabilities.connectors.canva, true);
  assert.equal(gitCtx.capabilities.connectors.higgsfield, undefined);
  assert.equal(gitCtx.capabilities.connectors.mcpServersCount, 2);

  const gitPrompt = buildDotSovereignPrompt({ channel: "text", timing: "12 Aralık 2026", context: gitCtx, adminMode: true });
  assert.match(gitPrompt, /Gitmapp Yönetim Asistanısın/);
  assert.match(gitPrompt, /Adın Oti/);
  assert.doesNotMatch(gitPrompt, /Gemini 4 Live/);

  const userPrompt = buildDotSovereignPrompt({ channel: "text", timing: "12 Aralık 2026", context: { screen: "studio" }, adminMode: false });
  assert.match(userPrompt, /Gitmapp Asistanısın. Adın Oti/);
  assert.ok(!USER_NAVIGATION_VIEWS.yonetim && !USER_NAVIGATION_VIEWS.filo && !USER_NAVIGATION_VIEWS.core);
  assert.ok(ADMIN_NAVIGATION_VIEWS.yonetim && ADMIN_NAVIGATION_VIEWS.filo && ADMIN_NAVIGATION_VIEWS.core);
  const catalogNames = DOT_TOOL_CATALOG.map(t => t.name);
  assert.ok(catalogNames.includes("gorunum_ayarla"));
  assert.ok(catalogNames.includes("web_ara"));
});

test("v7.3.0: gorsel_uret_nb3, uzamsal_duzen katalog araçları ve generate_visual / set_spatial_layout doğrulaması", () => {
  const names = DOT_TOOL_CATALOG.map((t) => t.name);
  assert.ok(names.includes("gorsel_uret_nb3"));
  assert.ok(names.includes("uzamsal_duzen"));

  const raw = JSON.stringify({
    reply: "Çerçevesiz geniş sahnede Nano Banana 3 görselini üretiyorum.",
    tone: "aciklayici",
    uiActions: [
      {
        type: "generate_visual",
        prompt: "Şeffaf zeminli 3B cam kahve fincanı <script>bad</script>",
        model: "nano-banana-3",
        aspect: "16:9",
        style: "spatial",
        background: "TRANSPARENT",
        resolution: "4K",
        task: "SVG_LAYERING",
        label: "NB3 üretimi"
      },
      { type: "generate_visual", prompt: "ab", label: "kısa engellenmeli" },
      { type: "set_spatial_layout", layout: "split", window: "design", label: "Yan yana sahne" },
      { type: "set_spatial_layout", layout: "evil_layout", label: "geçersiz reddedilmeli" },
      { type: "open_spatial_window", window: "preview", layout: "wide", focus: true, label: "Geniş önizleme" }
    ]
  });

  const parsed = parseSovereignReply(raw, { canWork: true });
  assert.equal(parsed.uiActions.length, 3);
  assert.equal(parsed.uiActions[0].type, "generate_visual");
  assert.equal(parsed.uiActions[0].background, "TRANSPARENT");
  assert.equal(parsed.uiActions[0].resolution, "4K");
  assert.equal(parsed.uiActions[0].task, "SVG_LAYERING");
  assert.doesNotMatch(parsed.uiActions[0].prompt, /[<>]/);
  assert.deepEqual(parsed.uiActions[1], { type: "set_spatial_layout", layout: "split", window: "design", label: "Yan yana sahne" });
  assert.deepEqual(parsed.uiActions[2], { type: "open_spatial_window", window: "preview", focus: true, layout: "wide", label: "Geniş önizleme" });
});

test("v7.7.0: Gemini Live kişisel ajan otopilot araçları, ses/metin yönergesi ve uiActions sanitizasyonu", () => {
  const names = DOT_TOOL_CATALOG.map((t) => t.name);
  assert.ok(names.includes("kisisel_ajan_otopilot_kur"));
  assert.ok(names.includes("kisisel_ajan_arayuz_gelistir"));
  assert.ok(names.includes("kisisel_ajan_paketle_ve_indir"));

  const voicePrompt = buildDotSovereignPrompt({ channel: "voice", timing: "12 Aralık 2026", context: {}, adminMode: false });
  assert.match(voicePrompt, /kisisel_ajan_otopilot_kur/);
  assert.match(voicePrompt, /kisisel_ajan_arayuz_gelistir/);
  assert.match(voicePrompt, /kisisel_ajan_paketle_ve_indir/);

  const parsed = parseSovereignReply(JSON.stringify({
    reply: "Acemi dostu otopilotla kişisel ajanını ve telefon paketini hazırlıyorum.",
    uiActions: [
      {
        type: "personal_agent_autopilot",
        goal: "Mailleri özetle ve müşteri takibi yap <script>alert(1)</script>",
        name: "Asistanım",
        templateId: "gunduz-sade",
        surfaceTheme: "light",
        label: "Otopilot Kurulum"
      },
      { type: "personal_agent_download", agentId: "DA_123", autoDownload: true, label: "İndir" }
    ]
  }), { canWork: true });

  assert.equal(parsed.uiActions.length, 2);
  assert.equal(parsed.uiActions[0].type, "personal_agent_autopilot");
  assert.equal(parsed.uiActions[0].templateId, "gunduz-sade");
  assert.equal(parsed.uiActions[0].surfaceTheme, "light");
  assert.doesNotMatch(parsed.uiActions[0].goal, /[<>]/);
  assert.deepEqual(parsed.uiActions[1], {
    type: "personal_agent_download",
    agentId: "DA_123",
    autoDownload: true,
    label: "İndir"
  });
});

test("v7.8.0: tek asistan yöneticiyi Kullanıcı/Stüdyo tarafında da tam yetkili tutar, normal kullanıcıyı izole eder", () => {
  const adminUserCtx = buildDotSystemContext({
    user: { id: "adm-1" },
    screen: "studio",
    adminMode: true,
    workspaceMode: "musteri"
  });
  assert.equal(adminUserCtx.adminMode, true);
  assert.equal(adminUserCtx.role, "admin");
  assert.equal(adminUserCtx.workspaceMode, "musteri");
  assert.ok(adminUserCtx.capabilities.views.includes("yonetim"));
  assert.ok(adminUserCtx.capabilities.views.includes("studio"));

  const adminPrompt = buildDotSovereignPrompt({
    channel: "voice",
    timing: "12 Aralık 2026",
    context: adminUserCtx,
    adminMode: true,
    workspaceMode: "musteri"
  });
  assert.match(adminPrompt, /Kullanıcı\/Stüdyo tarafında/);
  assert.match(adminPrompt, /doğrudan yönetim tarafına da geçebilirsin/);

  const nonAdminForgedCtx = buildDotSystemContext({
    user: { id: "usr-1" },
    screen: "yonetim",
    adminMode: false,
    workspaceMode: "admin"
  });
  assert.equal(nonAdminForgedCtx.adminMode, false);
  assert.equal(nonAdminForgedCtx.role, "user");
  assert.equal(nonAdminForgedCtx.workspaceMode, "musteri");
  assert.ok(!nonAdminForgedCtx.capabilities.views.includes("yonetim"));

  const nonAdminPrompt = buildDotSovereignPrompt({
    channel: "voice",
    timing: "12 Aralık 2026",
    context: nonAdminForgedCtx,
    adminMode: false,
    workspaceMode: "admin"
  });
  assert.match(nonAdminPrompt, /Gitmapp Asistanısın/);
  assert.doesNotMatch(nonAdminPrompt, /Core Agent/);
});

test("v7.10.0: Yönetim Komuta görünümü, sunucu/EczaB2B Oti katalog araçları ve adminMode uiActions süzgeci", () => {
  assert.equal(DOT_NAVIGATION_VIEWS["yonetim-komuta"], "Yönetim Komuta & Sohbet");
  assert.ok(ADMIN_NAVIGATION_VIEWS["yonetim-komuta"]);
  assert.ok(!USER_NAVIGATION_VIEWS["yonetim-komuta"]);

  const names = DOT_TOOL_CATALOG.map(t => t.name);
  for (const toolName of [
    "sunucu_ajanlari_listele",
    "sunucu_ajani_sec",
    "sunucu_ajanina_sor",
    "sunucu_ajanina_emir_ver",
    "yonetim_cikti_goster"
  ]) {
    assert.ok(names.includes(toolName), "Eksik katalog aracı: " + toolName);
  }

  const adminVoice = buildDotSovereignPrompt({
    channel: "voice",
    timing: "12 Aralık 2026",
    context: { activeFleetAgent: { id: "ecza1", name: "EczaB2B" }, fleetAgents: [{ id: "ecza1", name: "EczaB2B", assistant: "Oti" }] },
    adminMode: true
  });
  assert.match(adminVoice, /sunucu_ajanina_sor/);
  assert.match(adminVoice, /EczaB2B/);

  const userVoice = buildDotSovereignPrompt({
    channel: "voice",
    timing: "12 Aralık 2026",
    context: { activeFleetAgent: { id: "secret" }, fleetAgents: [{ id: "secret" }] },
    adminMode: false
  });
  assert.doesNotMatch(userVoice, /sunucu_ajanina_sor/);
  assert.doesNotMatch(userVoice, /secret/);

  const rawReply = JSON.stringify({
    reply: "EczaB2B Oti seçildi ve yönetici sunumu sahneye aktarıldı.",
    uiActions: [
      { type: "fleet_agent_select", agentId: "ecza1", agentName: "EczaB2B · Oti", label: "Oti seçildi" },
      {
        type: "admin_command_output",
        kind: "presentation",
        title: "EczaB2B Yönetim Sunumu <bad>",
        summary: "Canlı köprü verileriyle hazırlandı",
        metrics: [{ label: "Sipariş", value: "42", tone: "ok" }],
        slides: [{ title: "Giriş", body: "Oti özeti", note: "Canlı" }]
      }
    ]
  });

  const adminParsed = parseSovereignReply(rawReply, { adminMode: true });
  assert.equal(adminParsed.uiActions.length, 2);
  assert.equal(adminParsed.uiActions[0].type, "fleet_agent_select");
  assert.equal(adminParsed.uiActions[1].type, "admin_command_output");
  assert.equal(adminParsed.uiActions[1].kind, "presentation");

  const userParsed = parseSovereignReply(rawReply, { adminMode: false });
  assert.equal(userParsed.uiActions.length, 0, "Normal kullanıcıya yönetim eylemleri sızmamalı");
});

test("v9.8.1: OTI_LEADERSHIP_ETHOS, üslup sözü çıkarımı, susma kuralı ve branchRelations bağlamı", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const {
    OTI_LEADERSHIP_ETHOS,
    DOT_GROUNDING_RULES: grounding,
    extractStylePreference,
    isQuietTurn
  } = await import("./dot-brain.mjs");

  assert.ok(Array.isArray(OTI_LEADERSHIP_ETHOS) && OTI_LEADERSHIP_ETHOS.length >= 4);
  assert.equal(isQuietTurn("Sus ve sadece sonucu ver", ""), true);
  assert.equal(isQuietTurn("Detaylı anlat lütfen", "[Üslup] Kısa ve öz konuş: yanıtları en fazla 1-2 cümlede tut."), false);

  const p1 = extractStylePreference("Nedenini inceden anlat ve kısa kes", "");
  assert.match(p1, /\[Öğretme\]/);
  assert.match(p1, /Kısa ve öz konuş/);

  const p2 = extractStylePreference("Tamam şimdi sus, sadece uygula", p1);
  assert.match(p2, /Susmayı bil/);
  assert.match(p2, /\[Öğretme\]/);
  assert.equal(isQuietTurn("Devam et", p2), true);

  assert.equal(extractStylePreference("Tercihleri sıfırla", p2), "");
  assert.equal(extractStylePreference("Bana şunu anlat password=123", ""), null);

  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE apps(id TEXT PRIMARY KEY, owner_id TEXT, title TEXT, status TEXT, updated INT, url TEXT, github_repo TEXT);
      CREATE TABLE project_commits(app_id TEXT, sha TEXT, parent TEXT, message TEXT, html TEXT, created INT);
      CREATE TABLE project_branches(app_id TEXT, name TEXT, head TEXT);
      CREATE TABLE project_pulls(app_id TEXT, number INT, head TEXT, base TEXT, title TEXT, body TEXT, state TEXT, created INT, updated INT, merged_at INT);
      CREATE TABLE job_commits(app_id TEXT, branch TEXT, review_branch TEXT, status TEXT);
      INSERT INTO apps VALUES('app-1', 'u1', 'Kargo Takip', 'draft', 100, NULL, NULL);
      INSERT INTO project_commits VALUES
        ('app-1', 'c0', NULL, 'İlk sürüm', '<div>Ana</div>', 10),
        ('app-1', 'c1', 'c0', 'Alt yapı', '<div>Ana\nfunction apiKur(){return 1}</div>', 20),
        ('app-1', 'c2', 'c1', 'Üst ekran', '<div>Ana\nfunction apiKur(){return 1}\napiKur();</div>', 30);
      INSERT INTO project_branches VALUES('app-1', 'main', 'c0'), ('app-1', 'feat/altyapi', 'c1'), ('app-1', 'feat/arayuz', 'c2');
      INSERT INTO project_pulls VALUES
        ('app-1', 1, 'feat/altyapi', 'main', 'Alt yapı', '', 'open', 20, 20, NULL),
        ('app-1', 2, 'feat/arayuz', 'feat/altyapi', 'Arayüz', '', 'open', 30, 30, NULL);
      INSERT INTO job_commits VALUES('app-1', 'feat/arayuz', NULL, 'running');
    `);

    const ctx = buildDotSystemContext({ db, user: { id: "u1" }, query: "dalların sırası ne" });
    assert.equal(ctx.capabilities.activeAppId, "app-1");
    assert.ok(ctx.capabilities.branchRelations);
    assert.equal(ctx.capabilities.branchRelations.relations[0].kind, "stacked_base");
    assert.deepEqual(ctx.capabilities.branchRelations.mergeOrder.map(m => m.branch), ["feat/altyapi", "feat/arayuz"]);
    assert.equal(ctx.capabilities.activeBranches.find(b => b.name === "feat/arayuz")?.live, true);

    ctx.otiFollow = { preference: p2 };
    const textPrompt = buildDotSovereignPrompt({ channel: "text", timing: "17 Aralık 2026", context: ctx, policy: "auto" });
    const voicePrompt = buildDotSovereignPrompt({ channel: "voice", timing: "17 Aralık 2026", context: ctx, policy: "auto" });
    for (const prompt of [textPrompt, voicePrompt]) {
      assert.match(prompt, /AKTİF KULLANICI SÖZÜ/);
      assert.match(prompt, /branchRelations/);
      for (const rule of grounding) assert.ok(prompt.includes(rule), "Grounding kuralı korunmalı: " + rule.slice(0, 40));
      for (const eth of OTI_LEADERSHIP_ETHOS) assert.ok(prompt.includes(eth), "Ethos kuralı bulunmalı");
    }
  } finally {
    db.close();
  }

  const parsedPref = parseSovereignReply(JSON.stringify({
    reply: "Kısaca tamam.",
    stylePreference: "Kısa ve net cevap ver",
    uiActions: []
  }), {});
  assert.equal(parsedPref.stylePreference, "Kısa ve net cevap ver");

  const strippedSecret = parseSovereignReply(JSON.stringify({
    reply: "Tamam.",
    stylePreference: "token=abc123",
    uiActions: []
  }), {});
  assert.equal(strippedSecret.stylePreference, undefined);
});

