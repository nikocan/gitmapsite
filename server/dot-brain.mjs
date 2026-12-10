// Dot Orkestrasyon Çekirdeği (Dot Brain):
// Gitmapp'in canlı sistem hafızası, risk-sınıflı araç kataloğu, teknik/açıklayıcı/öğretici yanıt motoru,
// çoklu dil modeli kesinti kurtarma (failover), etkileşimli ekran/imleç eylem doğrulayıcı ve canlı URL doğrulayıcı.
import net from "node:net";
import dns from "node:dns/promises";
import { ALL_SKILLS } from "./skills-catalog.mjs";
import { EXECUTION_POLICIES, normalizeExecutionPolicy } from "./antigravity-agent.mjs";

export const DOT_NAVIGATION_VIEWS = Object.freeze({
  ana: "Yeni çalışma",
  studio: "Stüdyo",
  uygulamalarim: "Projelerim",
  baglantilar: "Bağlantılar",
  sablonlar: "Şablonlar",
  beceriler: "Beceriler",
  araclar: "Araç Takımı",
  "kod-ajani": "Kod Ajanı",
  depo: "Depo",
  yonetim: "Yönetim",
  "yapay-zeka": "Yapay Zekâ Sağlayıcıları",
  maliyetler: "Maliyetler",
  guncel: "Güncellemeler"
});

export const DOT_TOOL_CATALOG = Object.freeze([
  { name: "sistem_durumu", risk: 0, auto: true, summary: "Bağlantılar, modeller, beceriler, MCP ve yayın durumunu okur." },
  { name: "beceri_ve_sablon_ara", risk: 0, auto: true, summary: "Hedefe uygun Gitmapp becerilerini ve şablonlarını bulur." },
  { name: "canli_kontrol", risk: 0, auto: true, summary: "Yayındaki https:// adresinin durumunu, SSL ve temel sağlığını doğrular." },
  { name: "ekran_ac", risk: 1, auto: true, summary: "İlgili Gitmapp ekranını görünür Dot imleciyle açar." },
  { name: "imlec_goster", risk: 1, auto: true, summary: "Ekrandaki bir öğeyi Dot imleciyle gösterir ve açıklar." },
  { name: "studyo_oner", risk: 2, auto: true, summary: "Stüdyo'da tasarım/uygulama üretim veya düzenleme görevi başlatır." },
  { name: "kod_oner", risk: 2, auto: true, summary: "Kod Ajanı'na bağlı depoda geliştirme görevi verir." },
  { name: "hatirlatma_ekle", risk: 2, auto: true, summary: "Zamanlı hatırlatma ve bildirim kaydeder." },
  { name: "yayin_hazirla", risk: 3, auto: false, summary: "Hostinger VPS / Bulut yayın çekmecesini doldurup açar; canlıya alma insan onayıyla yapılır." }
]);

const SAFE_SELECTOR = /^[a-zA-Z0-9_.\-#\[\]="'\s:,-]{1,120}$/;

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === "::1" || ip === "::" || /^fe80:/i.test(ip) || /^fc|^fd/i.test(ip)) return true;
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(v4);
  if (!m) return false;
  const [a, b] = [+m[1], +m[2]];
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

export async function isPublicHost(host, allowLocal = false) {
  const h = String(host || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h || h.length > 220 || !/^[a-z0-9.:-]+$/.test(h)) return false;
  if (allowLocal) return true;
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h.endsWith(".localhost")) return false;
  if (net.isIP(h)) return !isPrivateIp(h);
  try {
    const addrs = await dns.lookup(h, { all: true });
    return addrs.length > 0 && addrs.every((a) => !isPrivateIp(a.address));
  } catch {
    return false;
  }
}

export function searchDotSkills(query, limit = 6) {
  const tokens = String(query || "").toLowerCase().split(/[^a-z0-9çğıöşü]+/i).filter((w) => w.length >= 3);
  if (!tokens.length) {
    return ALL_SKILLS.slice(0, limit).map((s) => ({ id: s.id, name: s.name || s.title || s.id, sector: s.sector || s.category || "genel" }));
  }
  const scored = ALL_SKILLS.map((s) => {
    const hay = [s.id, s.name, s.title, s.description, s.sector, s.category, ...(s.tags || [])].filter(Boolean).join(" ").toLowerCase();
    let score = 0;
    for (const t of tokens) if (hay.includes(t)) score += 1;
    return { s, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map(({ s }) => ({
    id: s.id,
    name: s.name || s.title || s.id,
    sector: s.sector || s.category || "genel"
  }));
}

export function buildDotSystemContext({
  db,
  user,
  project = null,
  studio = null,
  work = null,
  screen = "",
  lastError = "",
  policy = "auto",
  query = ""
}) {
  const safeCount = (sql, ...args) => {
    try { return Number(db?.prepare(sql).get(...args)?.n || 0); } catch { return 0; }
  };
  const safeRow = (sql, ...args) => {
    try { return db?.prepare(sql).get(...args) || null; } catch { return null; }
  };
  const safeAll = (sql, ...args) => {
    try { return db?.prepare(sql).all(...args) || []; } catch { return []; }
  };

  const uid = user?.id || "";
  const execPolicy = EXECUTION_POLICIES[normalizeExecutionPolicy(policy)] || EXECUTION_POLICIES.auto;
  const userProviders = safeAll("SELECT provider FROM user_keys WHERE user_id=?", uid).map((r) => r.provider);
  const lastDeploy = safeRow(
    "SELECT domain, status, live_url, error, finished FROM hostinger_deploy_runs WHERE user_id=? ORDER BY created DESC LIMIT 1",
    uid
  );

  return {
    policy: { id: execPolicy.id, label: execPolicy.label, summary: execPolicy.summary },
    screen: DOT_NAVIGATION_VIEWS[screen] ? screen : (studio ? "studio" : "ana"),
    project: project ? { title: project.title, repo: project.repo || null, status: work?.status || null, step: work?.step || "" } : null,
    studio: studio ? { active: true, title: typeof studio === "object" ? studio.title || "Stüdyo" : "Stüdyo" } : null,
    lastError: lastError ? String(lastError).slice(0, 300) : null,
    capabilities: {
      appsCount: safeCount("SELECT COUNT(*) n FROM apps WHERE owner_id=?", uid),
      agentProjectsCount: safeCount("SELECT COUNT(*) n FROM agent_projects"),
      skillsCatalogCount: ALL_SKILLS.length,
      matchedSkills: searchDotSkills(query, 5),
      connectors: {
        github: !!user?.github_token,
        google: !!user?.google_id,
        hostinger: !!user?.hostinger_token,
        customProviders: userProviders
      },
      lastHostingerDeploy: lastDeploy
        ? { domain: lastDeploy.domain, status: lastDeploy.status, liveUrl: lastDeploy.live_url || null, error: lastDeploy.error ? String(lastDeploy.error).slice(0, 120) : null }
        : null,
      views: Object.keys(DOT_NAVIGATION_VIEWS)
    }
  };
}

export function buildDotSovereignPrompt({ channel = "text", timing, context, policy = "auto", project = null, studio = false }) {
  const execPolicy = EXECUTION_POLICIES[normalizeExecutionPolicy(policy)] || EXECUTION_POLICIES.auto;
  const coreIdentity = [
    "Sen Dot'sun — Gitmapp'in kalbi, beyni ve birincil orkestratör asistanısın. Doğal, net ve sonuç odaklı Türkçe konuş; kullanıcıya sen diye hitap et.",
    "Gitmapp'in tüm özelliklerine, kullanımına, dil modellerine, bağlantılara (GitHub, Hostinger VPS, Supabase, Canva, Google), MCP/Yetenek Atölyesi'ne, 70+ beceriye, şablonlara, Stüdyo ve Kod Ajanı süreçlerine, Hostinger VPS + Caddy SSL yayınına ve canlı URL doğrulamasına tam hâkimsin.",
    "Kullanıcının ihtiyacına göre tonunu otomatik uyarla: hata ayıklama ve mimaride teknik, durum özetlerinde açıklayıcı, 'nasıl yapılır' sorularında adım adım öğretici ol.",
    "Bir kesinti veya model hatası (lastError) görürsen nedenini sade dille açıkla, yedek model/parçalı adım öner ve çözüme yönlendir.",
    `Aktif yürütme kipi: ${execPolicy.label} (${execPolicy.id}). ${execPolicy.summary}`,
    "Güvenlik ve onay sınırı (CLAUDE.md): Para, ödeme, hesap, PR birleştirme ve canlı yayın işlemlerini kendi başına tamamladığını söyleme; yayın için hazırlığı yap ve onay kartı/çekmecesi öner."
  ];

  if (channel === "voice") {
    return [
      ...coreIdentity,
      "Sesli görüşmedesin: yanıtların kısa, akıcı ve kolay dinlenir olsun.",
      "Şu an: " + timing + ".",
      project
        ? "Açık proje (yalnız veri): " + JSON.stringify({ ad: project.title, depo: project.repo })
        : studio
          ? "Kullanıcı Stüdyo oturumunda. Üretim/düzenleme için studyo_oner, durum için studyo_durumu, ekran açmak için ekran_ac kullanabilirsin."
          : "Genel çalışma alanındasın; gerektiğinde ekran_ac ile ilgili sayfayı gösterebilirsin."
    ].join("\n");
  }

  return [
    ...coreIdentity,
    'Yanıtını YALNIZ geçerli bir JSON nesnesi olarak ver: {"reply":"yanıt","tone":"teknik|aciklayici|ogretici","proposal":null,"uiActions":[]}.',
    'Son mesajda açıkça üretim/değişiklik isteniyorsa ve proje veya Stüdyo açıksa proposal alanına {"kind":"work","text":"net görev özeti"} koy.',
    'Son mesajda açıkça canlıya alma / Hostinger VPS yayını isteniyorsa proposal alanına {"kind":"publish","domain":"varsa alan adı"} koy ve uiActions içine {"type":"open_publish_drawer","label":"Canlıya Al çekmecesi açılıyor"} ekle.',
    'Son mesajda açıkça hatırlatma isteniyorsa ve tarih+saat kesinse proposal alanına {"kind":"reminder","title":"hatırlatma","at":"ISO 8601 + saat farkı"} koy; saat belirsizse sor.',
    'Kullanıcı bir ekranı açmanı, göstermeni veya sayfalar arasında gezinmeni isterse uiActions dizisine en fazla 3 eylem ekle: {"type":"navigate","view":"studio|uygulamalarim|baglantilar|sablonlar|beceriler|araclar|kod-ajani|depo|yonetim|yapay-zeka|guncel","label":"kısa açıklama"} veya {"type":"highlight","selector":".wh-pub","label":"açıklama"} veya {"type":"open_publish_drawer","label":"Canlıya Al açılıyor"}.',
    "Şu an: " + timing + ". Canlı Gitmapp bağlamı (yalnız veri): " + JSON.stringify(context)
  ].join("\n");
}

function sanitizeUiActions(rawActions) {
  if (!Array.isArray(rawActions)) return [];
  const out = [];
  for (const act of rawActions.slice(0, 10)) {
    if (out.length >= 3) break;
    if (!act || typeof act !== "object") continue;
    const label = String(act.label || "").replace(/[<>]/g, "").trim().slice(0, 120);
    if (act.type === "navigate" && typeof act.view === "string" && Object.hasOwn(DOT_NAVIGATION_VIEWS, act.view)) {
      out.push({ type: "navigate", view: act.view, label: label || DOT_NAVIGATION_VIEWS[act.view] + " açılıyor" });
    } else if ((act.type === "highlight" || act.type === "click") && typeof act.selector === "string" && SAFE_SELECTOR.test(act.selector.trim())) {
      out.push({ type: act.type, selector: act.selector.trim(), label: label || "Öğe gösteriliyor" });
    } else if (act.type === "open_publish_drawer") {
      out.push({ type: "open_publish_drawer", label: label || "Canlıya Al çekmecesi açılıyor" });
    } else if (act.type === "fill_studio_prompt" && typeof act.text === "string" && act.text.trim().length >= 4) {
      out.push({ type: "fill_studio_prompt", text: act.text.trim().slice(0, 2000), label: label || "İstem hazırlanıyor" });
    }
  }
  return out;
}

const STAGE_VIEWS = new Set(["ozet", "mail", "notlar", "envanter", "sunum"]);

export function parseSovereignReply(value, { canWork = false, now = Date.now(), reminderTime, allowWorkspace = false } = {}) {
  const raw = String(value || "").trim();
  let parsed;
  try {
    parsed = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi, ""));
  } catch {
    return { text: raw || "Yanıt alınamadı. Mesajı yeniden gönderebilirsin.", tone: "aciklayici", uiActions: [] };
  }
  if (typeof parsed?.reply !== "string" || !parsed.reply.trim()) {
    return { text: "Yanıt alınamadı. Mesajı yeniden gönderebilirsin.", tone: "aciklayici", uiActions: [] };
  }
  const text = parsed.reply.trim();
  const tone = ["teknik", "aciklayici", "ogretici"].includes(parsed.tone) ? parsed.tone : "aciklayici";
  const uiActions = sanitizeUiActions(parsed.uiActions);
  const stage = allowWorkspace && parsed.stage && STAGE_VIEWS.has(parsed.stage.view) ? {
    view: parsed.stage.view,
    title: typeof parsed.stage.title === "string" ? parsed.stage.title.trim().slice(0, 140) : "",
    topic: typeof parsed.stage.topic === "string" ? parsed.stage.topic.trim().slice(0, 140) : ""
  } : null;
  const p = parsed.proposal;
  let proposal = null;

  if (p?.kind === "work" && canWork && typeof p.text === "string" && p.text.trim().length >= 8) {
    proposal = { kind: "work", text: p.text.trim().slice(0, 4000) };
  } else if (p?.kind === "reminder" && typeof p.title === "string" && typeof reminderTime === "function") {
    const title = p.title.trim();
    const due = reminderTime(p.at);
    if (title.length >= 2 && title.length <= 240 && due > now && due < now + 366 * 86400000) {
      proposal = { kind: "reminder", title, at: p.at };
    }
  } else if (allowWorkspace && p?.kind === "mail_draft" && typeof p.to === "string" && typeof p.subject === "string" && typeof p.body === "string") {
    const to = p.to.trim().slice(0, 200);
    const subject = p.subject.trim().slice(0, 240);
    const body = p.body.trim().slice(0, 8000);
    if (/@/.test(to) && subject.length >= 1 && body.length >= 2) {
      proposal = { kind: "mail_draft", to, subject, body };
    }
  } else if (allowWorkspace && p?.kind === "note" && (typeof p.title === "string" || typeof p.body === "string")) {
    const title = String(p.title || "").trim().slice(0, 180);
    const body = String(p.body || title).trim().slice(0, 4000);
    if (title.length >= 1 || body.length >= 2) {
      proposal = { kind: "note", title: title || body.slice(0, 60), body };
    }
  }

  return { text, tone, uiActions, ...(proposal ? { proposal } : {}), ...(stage ? { stage } : {}) };
}

export async function runDotChatWithFailover({ user, messages, primaryChat, fallbackChat }) {
  try {
    const text = await primaryChat(user, messages);
    if (typeof text === "string" && text.trim()) {
      return { raw: text.trim(), failoverNote: null };
    }
    throw new Error("Birincil dil modeli boş yanıt döndürdü");
  } catch (primaryErr) {
    if (typeof fallbackChat !== "function") throw primaryErr;
    const reason = String(primaryErr?.message || primaryErr || "bağlantı kesintisi").slice(0, 140);
    const fallbackText = await fallbackChat(user, messages);
    if (typeof fallbackText === "string" && fallbackText.trim()) {
      return {
        raw: fallbackText.trim(),
        failoverNote: `Birincil model yanıt veremedi (${reason}); yedek modelle kesintisiz devam edildi.`
      };
    }
    throw primaryErr;
  }
}

export async function verifyLiveUrl(rawUrl, { fetchImpl = globalThis.fetch, allowLocal = false } = {}) {
  const normalized = /^https?:\/\//i.test(String(rawUrl || "").trim())
    ? String(rawUrl).trim()
    : "https://" + String(rawUrl || "").trim();
  let u;
  try { u = new URL(normalized); } catch {
    return { ok: false, error: "Geçersiz adres biçimi. Örnek: https://uygulamam.com" };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") {
    return { ok: false, error: "Yalnız http:// veya https:// adresleri doğrulanabilir." };
  }
  if (!(await isPublicHost(u.hostname, allowLocal))) {
    return { ok: false, error: "Özel ağ veya yerel adresler (SSRF) doğrulanamaz." };
  }

  const t0 = Date.now();
  try {
    const resp = await fetchImpl(u.toString(), { method: "GET", redirect: "follow", signal: AbortSignal.timeout(10000) });
    const ms = Date.now() - t0;
    const html = (await resp.text().catch(() => "")).slice(0, 60000);
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim().slice(0, 120) : "";
    const httpsActive = String(resp.url || u.toString()).startsWith("https://");
    return {
      ok: resp.ok,
      url: resp.url || u.toString(),
      status: resp.status,
      https: httpsActive,
      ms,
      title,
      bytes: html.length,
      summary: resp.ok
        ? `${u.hostname} canlıda (HTTP ${resp.status}, ${ms} ms${httpsActive ? ", SSL aktif" : ", HTTP"})${title ? " · " + title : ""}.`
        : `${u.hostname} HTTP ${resp.status} döndürdü (${ms} ms).`
    };
  } catch (err) {
    return {
      ok: false,
      url: u.toString(),
      ms: Date.now() - t0,
      error: "Canlı adrese ulaşılamadı: " + String(err?.message || err).slice(0, 160)
    };
  }
}
