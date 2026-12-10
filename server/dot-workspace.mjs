import { randomUUID } from "node:crypto";

const prefix = "/api/admin/dot";
const ID = /^[A-Za-z0-9_-]{6,128}$/;
const PRIORITIES = new Set(["urgent", "important", "normal"]);
const NOTICE_KINDS = new Set(["mail", "reminder", "daily", "work", "pr", "system", "core"]);
const NOTICE_STATES = new Set(["read", "dismissed", "acted"]);
const STAGE_THEMES = new Set(["auto", "editorial", "noir", "glass", "executive"]);

function safeJson(raw, fallback) {
  if (!raw || typeof raw !== "string") return fallback;
  try { return JSON.parse(raw); } catch { return fallback; }
}

function cleanText(value, max = 4000) {
  return String(value ?? "").trim().slice(0, max);
}

function cleanTags(value) {
  const list = Array.isArray(value) ? value : typeof value === "string" ? value.split(",") : [];
  return [...new Set(list.map(t => String(t || "").trim().toLowerCase().slice(0, 32)).filter(Boolean))].slice(0, 12);
}

export function registerDotWorkspace({
  db, route, need, codeAgent, chatDot, clock = Date.now,
  mailSummary = null, connectorSummary = null
}) {
  const q = sql => db.prepare(sql);
  db.exec(`
    CREATE TABLE IF NOT EXISTS dot_notes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      tags TEXT NOT NULL DEFAULT '[]',
      ref_kind TEXT NOT NULL DEFAULT '',
      ref_id TEXT NOT NULL DEFAULT '',
      pinned INTEGER NOT NULL DEFAULT 0,
      created INTEGER NOT NULL,
      updated INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dot_notes_owner ON dot_notes(user_id, pinned DESC, updated DESC);

    CREATE TABLE IF NOT EXISTS dot_notices (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'normal',
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      ref_kind TEXT NOT NULL DEFAULT '',
      ref_id TEXT NOT NULL DEFAULT '',
      actions TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'unread',
      created INTEGER NOT NULL,
      read_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS dot_notices_owner ON dot_notices(user_id, status, created DESC);

    CREATE TABLE IF NOT EXISTS dot_presentations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      kind TEXT NOT NULL DEFAULT 'deck',
      theme TEXT NOT NULL DEFAULT 'auto',
      slides TEXT NOT NULL DEFAULT '[]',
      html TEXT NOT NULL DEFAULT '',
      created INTEGER NOT NULL,
      updated INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS dot_presentations_owner ON dot_presentations(user_id, updated DESC);
  `);

  const hasTable = name => !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name);
  const safeAll = (sql, ...args) => { try { return q(sql).all(...args); } catch { return []; } };
  const safeGet = (sql, ...args) => { try { return q(sql).get(...args); } catch { return null; } };

  // Active SSE listeners per userId
  const sseClients = new Map();
  function broadcast(userId, eventName, payload) {
    const bucket = sseClients.get(userId);
    if (!bucket?.size) return;
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of [...bucket]) {
      try {
        if (res.writableEnded || res.destroyed) { bucket.delete(res); continue; }
        res.write(frame);
      } catch {
        bucket.delete(res);
      }
    }
    if (!bucket.size) sseClients.delete(userId);
  }

  function formatNote(row) {
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      body: row.body,
      tags: safeJson(row.tags, []),
      refKind: row.ref_kind || "",
      refId: row.ref_id || "",
      pinned: !!row.pinned,
      created: row.created,
      updated: row.updated
    };
  }

  function formatNotice(row) {
    if (!row) return null;
    return {
      id: row.id,
      kind: row.kind,
      priority: row.priority,
      title: row.title,
      summary: row.summary,
      detail: row.detail || "",
      refKind: row.ref_kind || "",
      refId: row.ref_id || "",
      actions: safeJson(row.actions, []),
      status: row.status,
      created: row.created,
      readAt: row.read_at || null
    };
  }

  function formatPresentation(row) {
    if (!row) return null;
    return {
      id: row.id,
      title: row.title,
      subtitle: row.subtitle || "",
      kind: row.kind || "deck",
      theme: row.theme || "auto",
      slides: safeJson(row.slides, []),
      html: row.html || "",
      created: row.created,
      updated: row.updated
    };
  }

  function emitNotice(userId, input) {
    if (!userId) return null;
    const now = clock();
    const id = input.id && ID.test(input.id) ? input.id : "ntc_" + randomUUID().replace(/-/g, "").slice(0, 16);
    const kind = NOTICE_KINDS.has(input.kind) ? input.kind : "system";
    const priority = PRIORITIES.has(input.priority) ? input.priority : "normal";
    const title = cleanText(input.title || "Dot bildirimi", 180);
    const summary = cleanText(input.summary || title, 500);
    const detail = cleanText(input.detail || "", 2000);
    const refKind = cleanText(input.refKind || "", 40);
    const refId = cleanText(input.refId || "", 128);
    const actions = Array.isArray(input.actions)
      ? input.actions.slice(0, 5).map(a => ({ id: cleanText(a?.id, 32), label: cleanText(a?.label, 48) })).filter(a => a.id && a.label)
      : [];
    const existing = q("SELECT * FROM dot_notices WHERE id=? AND user_id=?").get(id, userId);
    if (existing) return formatNotice(existing);
    q(`INSERT INTO dot_notices(id,user_id,kind,priority,title,summary,detail,ref_kind,ref_id,actions,status,created)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      id, userId, kind, priority, title, summary, detail, refKind, refId, JSON.stringify(actions), "unread", now
    );
    const created = formatNotice(q("SELECT * FROM dot_notices WHERE id=? AND user_id=?").get(id, userId));
    broadcast(userId, "notice", created);
    return created;
  }

  function buildInventory(user, scope = "all") {
    const uid = user.id;
    const now = clock();
    const want = key => scope === "all" || scope === key;

    // 1. Projeler / Web Sayfaları / Uygulamalar / Oyunlar
    const appsRows = hasTable("apps")
      ? safeAll("SELECT id,title,slug,category,status,listed,pages_url,github_repo,meta,updated,opens,downloads FROM apps WHERE owner_id=? ORDER BY updated DESC LIMIT 80", uid)
      : [];
    const projects = appsRows.map(row => {
      const meta = safeJson(row.meta, {});
      const kind = ["app", "site", "game"].includes(meta?.kind) ? meta.kind
        : /oyun|game/i.test(row.category || "") ? "game"
        : /site|landing|web|kurumsal|vitrin/i.test(row.category || "") ? "site" : "app";
      return {
        id: row.id,
        title: row.title,
        slug: row.slug || "",
        kind,
        category: row.category || "",
        status: row.status || "draft",
        published: row.status === "published" || !!row.pages_url || !!row.listed,
        url: row.pages_url || "",
        repo: row.github_repo || "",
        opens: row.opens || 0,
        downloads: row.downloads || 0,
        updated: row.updated
      };
    });
    const projectCounts = {
      total: projects.length,
      apps: projects.filter(p => p.kind === "app").length,
      sites: projects.filter(p => p.kind === "site").length,
      games: projects.filter(p => p.kind === "game").length,
      published: projects.filter(p => p.published).length
    };

    // 2. Belgeler / Raporlar / Notlar / Sunumlar
    const reports = hasTable("reports")
      ? safeAll("SELECT id,kind,title,created FROM reports WHERE user_id=? ORDER BY created DESC LIMIT 40", uid)
      : [];
    const notes = safeAll("SELECT * FROM dot_notes WHERE user_id=? ORDER BY pinned DESC, updated DESC LIMIT 50", uid).map(formatNote);
    const presentations = safeAll("SELECT id,title,subtitle,kind,theme,slides,created,updated FROM dot_presentations WHERE user_id=? ORDER BY updated DESC LIMIT 30", uid)
      .map(r => ({ id: r.id, title: r.title, subtitle: r.subtitle, kind: r.kind, theme: r.theme, slideCount: safeJson(r.slides, []).length, created: r.created, updated: r.updated }));
    const projectNotesCount = hasTable("gt_notes") && hasTable("apps")
      ? (safeGet("SELECT COUNT(*) AS n FROM gt_notes g JOIN apps a ON a.id=g.app_id WHERE a.owner_id=?", uid)?.n || 0)
      : 0;

    // 3. Yapılan İşler & PR'lar
    const sessions = hasTable("agent_sessions")
      ? safeAll("SELECT id,project_id,title,branch,pr_number,pr_url,status,files,updated FROM agent_sessions ORDER BY updated DESC LIMIT 40")
      : [];
    const runs = hasTable("agent_runs")
      ? safeAll("SELECT id,project_id,task,status,source,updated FROM agent_runs WHERE owner_id=? ORDER BY updated DESC LIMIT 30", uid)
      : [];
    const dotWorks = hasTable("dot_work_requests")
      ? safeAll("SELECT id,project_id,text,status,at FROM dot_work_requests WHERE user_id=? ORDER BY at DESC LIMIT 30", uid)
      : [];
    const agentProjects = codeAgent?.projects?.() || (hasTable("agent_projects")
      ? safeAll("SELECT id,title,repo,branch FROM agent_projects ORDER BY created DESC LIMIT 30")
      : []);
    const prs = sessions.filter(s => s.pr_number || s.pr_url).map(s => ({
      id: s.id,
      projectId: s.project_id,
      title: s.title || "PR #" + s.pr_number,
      branch: s.branch || "",
      number: s.pr_number || null,
      url: s.pr_url || "",
      status: s.status || "acik",
      filesCount: safeJson(s.files, []).length,
      updated: s.updated
    }));

    // 4. İstatistikler
    const usageTotals = hasTable("usage")
      ? safeGet("SELECT COUNT(*) AS calls, COALESCE(SUM(tokens),0) AS tokens, COALESCE(SUM(credits),0) AS credits FROM usage WHERE user_id=?", uid)
      : { calls: 0, tokens: 0, credits: 0 };
    const eventTotals = hasTable("events")
      ? safeGet("SELECT COUNT(*) AS total, SUM(type='view') AS views, SUM(type='ui_error') AS errors FROM events WHERE created > datetime('now','-7 days')")
      : { total: 0, views: 0, errors: 0 };
    const openFindings = hasTable("core_findings")
      ? safeAll("SELECT id,level,title,rule,status FROM core_findings WHERE status='acik' ORDER BY id DESC LIMIT 12")
      : [];
    const userRow = safeGet("SELECT credits,github_login,google_sub FROM users WHERE id=?", uid) || {};

    // 5. Bağlantılar / Connector'lar
    let connectors = [];
    if (typeof connectorSummary === "function") {
      try { connectors = connectorSummary(user) || []; } catch { connectors = []; }
    } else {
      const savedKeys = hasTable("user_keys")
        ? new Set(safeAll("SELECT provider FROM user_keys WHERE user_id=?", uid).map(r => r.provider))
        : new Set();
      const supaConnected = hasTable("dot_supabase_credentials")
        ? !!safeGet("SELECT 1 FROM dot_supabase_credentials WHERE user_id=?", uid)
        : false;
      const mailAccounts = hasTable("dot_mail_accounts")
        ? safeAll("SELECT id,provider,label,status FROM dot_mail_accounts WHERE user_id=?", uid)
        : [];
      connectors = [
        { id: "github", name: "GitHub", connected: !!userRow.github_login, detail: userRow.github_login ? "@" + userRow.github_login : "Bağlı değil" },
        { id: "google", name: "Google Giriş", connected: !!userRow.google_sub, detail: userRow.google_sub ? "Giriş bağlı" : "Bağlı değil" },
        { id: "mail", name: "E-posta Kutusu", connected: mailAccounts.length > 0, detail: mailAccounts.length ? mailAccounts.length + " hesap bağlı" : "Bağlı değil" },
        { id: "supabase", name: "Supabase", connected: supaConnected, detail: supaConnected ? "OAuth bağlı" : "Bağlı değil" },
        { id: "canva", name: "Canva", connected: savedKeys.has("canva"), detail: savedKeys.has("canva") ? "Bağlı" : "Bağlı değil" },
        { id: "higgsfield", name: "Higgsfield", connected: savedKeys.has("higgsfield"), detail: savedKeys.has("higgsfield") ? "Bağlı" : "Bağlı değil" },
        { id: "hostinger", name: "Hostinger", connected: savedKeys.has("hostinger"), detail: savedKeys.has("hostinger") ? "Bağlı" : "Bağlı değil" }
      ];
    }

    // 6. Beceriler (Skills)
    const platformSkills = hasTable("skills")
      ? safeAll("SELECT id,kind,cat,name,who,status FROM skills WHERE status='yayinda' ORDER BY name LIMIT 100")
      : [];
    const customSkills = hasTable("design_skills")
      ? safeAll("SELECT name,instruction FROM design_skills WHERE owner=? ORDER BY name LIMIT 40", uid)
      : [];

    // 7. Şablonlar & Görsel Kaynaklar
    const depoSites = hasTable("depo_sites")
      ? safeAll("SELECT id,url,host FROM depo_sites WHERE user_id=? ORDER BY id DESC LIMIT 30", uid)
      : [];
    const figmaCount = hasTable("figma_items")
      ? (safeGet("SELECT COUNT(*) AS n FROM figma_items WHERE user_id=?", uid)?.n || 0)
      : 0;

    // 8. Hatırlatmalar, Bildirimler, Mail, Dot Fabrikası & Operasyon SLA özeti
    const reminders = hasTable("dot_reminders")
      ? safeAll("SELECT id,project_id AS project,title,due,state FROM dot_reminders WHERE user_id=? AND state!='cancelled' ORDER BY (state='scheduled') DESC, due ASC LIMIT 40", uid)
      : [];
    const unreadNotices = safeAll("SELECT * FROM dot_notices WHERE user_id=? AND status='unread' ORDER BY created DESC LIMIT 20", uid).map(formatNotice);
    const mail = typeof mailSummary === "function" ? mailSummary(uid) : {
      connected: false, accounts: 0, total: 0, unread: 0, urgent: 0, important: 0, drafts: 0, sent: 0
    };
    const dotAgents = hasTable("dot_agents")
      ? safeAll("SELECT id,name,role_title,category,accent,active,version FROM dot_agents WHERE owner_id=? ORDER BY updated DESC LIMIT 20", uid)
      : [];
    const dotModulesCount = hasTable("dot_modules")
      ? (safeGet("SELECT COUNT(*) AS n FROM dot_modules WHERE owner_id=?", uid)?.n || 0)
      : 0;
    const dotPendingApprovals = hasTable("dot_factory_approvals")
      ? safeAll("SELECT id,agent_id,kind,summary,created FROM dot_factory_approvals WHERE owner_id=? AND status='pending' ORDER BY created DESC LIMIT 20", uid)
      : [];
    const criticalFindings = openFindings.filter(f => /^(kritik|yuksek|yüksek|critical|high)$/i.test(String(f.level || "")));
    const overdueOrders = hasTable("orders")
      ? safeAll("SELECT id,status,created FROM orders WHERE status='Yeni talep' AND datetime(created) <= datetime('now','-48 hours') ORDER BY created ASC LIMIT 20")
      : [];

    const counts = {
      documents: reports.length + notes.length + presentations.length + projectNotesCount,
      reports: reports.length,
      notes: notes.length,
      presentations: presentations.length,
      projects: projectCounts.total,
      apps: projectCounts.apps,
      webPages: projectCounts.sites,
      games: projectCounts.games,
      published: projectCounts.published,
      works: sessions.length + runs.length + dotWorks.length,
      prs: prs.length,
      connectorsConnected: connectors.filter(c => c.connected).length,
      connectorsTotal: connectors.length,
      skills: platformSkills.length + customSkills.length,
      customSkills: customSkills.length,
      templateSources: depoSites.length + figmaCount,
      remindersPending: reminders.filter(r => r.state === "scheduled").length,
      remindersDue: reminders.filter(r => r.state === "due").length,
      noticesUnread: unreadNotices.length,
      mailUnread: mail.unread || 0,
      mailUrgent: mail.urgent || 0,
      mailImportant: mail.important || 0,
      mailDrafts: mail.drafts || 0,
      dotAgents: dotAgents.length,
      dotModules: dotModulesCount,
      dotPendingApprovals: dotPendingApprovals.length,
      openFindings: openFindings.length,
      criticalFindings: criticalFindings.length,
      overdueOrders: overdueOrders.length
    };

    return {
      generatedAt: now,
      scope,
      counts,
      ...(want("apps") || want("projeler") ? { projects: { summary: projectCounts, items: projects.slice(0, 24) } } : {}),
      ...(want("docs") || want("belgeler") ? { documents: { reports: reports.slice(0, 20), notes: notes.slice(0, 24), presentations: presentations.slice(0, 16), projectNotesCount } } : {}),
      ...(want("work") || want("isler") ? { work: { agentProjects: agentProjects.slice(0, 20), prs: prs.slice(0, 20), runs: runs.slice(0, 20), queued: dotWorks.filter(w => w.status === "queued") } } : {}),
      ...(want("stats") || want("istatistik") ? { stats: { credits: userRow.credits ?? 0, usage: usageTotals, events7d: eventTotals, openFindings, criticalFindings, overdueOrders } } : {}),
      ...(want("connectors") || want("baglantilar") ? { connectors } : {}),
      ...(want("skills") || want("beceriler") ? { skills: { platform: platformSkills.slice(0, 40), custom: customSkills } } : {}),
      ...(want("templates") || want("sablonlar") ? { templates: { depoSites: depoSites.slice(0, 20), figmaCount } } : {}),
      ...(want("reminders") || want("hatirlatmalar") ? { reminders } : {}),
      ...(want("notices") || want("bildirimler") ? { unreadNotices } : {}),
      ...(want("mail") ? { mail } : {}),
      ...(want("factory") || want("fabrika") ? { factory: { agents: dotAgents, modulesCount: dotModulesCount, pendingApprovals: dotPendingApprovals } } : {})
    };
  }

  function buildDailySlides(user, topic = "") {
    const inv = buildInventory(user, "all");
    const c = inv.counts;
    const slides = [
      {
        id: "slide-ozet",
        badge: "Canlı Özet",
        title: topic ? `${topic} · Dot Yönetici Sunumu` : "Gitmapp Canlı Çalışma Özeti",
        subtitle: "Tüm belgeler, ekranlar, PR'lar, bağlantılar ve mailler anlık veriden derlendi.",
        metrics: [
          { label: "Proje & Ekran", value: String(c.projects), note: `${c.webPages} web · ${c.apps} uygulama · ${c.published} yayında` },
          { label: "Belge & Not", value: String(c.documents), note: `${c.reports} rapor · ${c.notes} not · ${c.presentations} sunum` },
          { label: "PR & İşler", value: String(c.prs), note: `${c.works} toplam geliştirme kaydı` },
          { label: "Mail & Operasyon", value: String(c.mailUrgent + c.remindersDue + c.dotPendingApprovals + c.criticalFindings), note: `${c.mailUrgent} acil mail · ${c.dotPendingApprovals} Dot onayı · ${c.criticalFindings} kritik SLA` }
        ],
        bullets: [
          `${c.connectorsConnected}/${c.connectorsTotal} bağlantı aktif durumda.`,
          `${c.skills} beceri (${c.customSkills} özel tasarım becerisi) ve ${c.dotAgents} uzman Dot asistanı hazır.`,
          c.mailUnread > 0 ? `Gelen kutusunda ${c.mailUnread} okunmamış e-posta (${c.mailUrgent} acil) bekliyor.` : "Gelen kutusunda okunmamış acil e-posta görünmüyor."
        ]
      },
      {
        id: "slide-projeler",
        badge: "Ekranlar & Web",
        title: `Projeler ve Web Sayfaları (${c.projects})`,
        subtitle: "Son güncellenen uygulamalar, siteler ve oyunlar.",
        items: (inv.projects?.items || []).slice(0, 6).map(p => ({
          title: p.title,
          meta: `${p.kind === "site" ? "Web sayfası" : p.kind === "game" ? "Oyun" : "Uygulama"} · ${p.published ? "Yayında" : "Taslak"}`,
          detail: p.url || p.repo || p.category || "Stüdyo projesi"
        })),
        bullets: c.projects === 0 ? ["Henüz kayıtlı proje yok. Dot'a sesle yeni bir proje fikri söyleyebilirsin."] : []
      },
      {
        id: "slide-isler",
        badge: "PR & Otomasyon",
        title: `Yapılan İşler ve PR'lar (${c.prs} PR)`,
        subtitle: "Kod Ajanı oturumları, dallar ve denetim bulguları.",
        items: (inv.work?.prs || []).slice(0, 6).map(pr => ({
          title: pr.title,
          meta: `PR #${pr.number || "-"} · ${pr.status}`,
          detail: `${pr.branch || "dal"} · ${pr.filesCount} dosya`
        })),
        bullets: [
          `Son 7 günde ${inv.stats?.events7d?.views || 0} ekran görüntüleme ve ${inv.stats?.events7d?.errors || 0} arayüz hatası kaydedildi.`,
          `Açık Core Agent bulgusu: ${(inv.stats?.openFindings || []).length} (${c.criticalFindings} kritik/yüksek) · 48s+ bekleyen talep: ${c.overdueOrders}.`
        ]
      },
      {
        id: "slide-ekosistem",
        badge: "Bağlantılar & Beceriler",
        title: `Connector'lar (${c.connectorsConnected}/${c.connectorsTotal}) ve Beceriler (${c.skills})`,
        subtitle: "Bağlı hesaplar, aktif beceriler ve şablon kaynakları.",
        items: (inv.connectors || []).map(conn => ({
          title: conn.name,
          meta: conn.connected ? "Bağlı" : "Bağlı değil",
          detail: conn.detail || ""
        })),
        bullets: [
          `Yayınlanan platform becerisi: ${(inv.skills?.platform || []).length}, özel tasarım becerisi: ${c.customSkills}, Dot Fabrikası: ${c.dotAgents} asistan / ${c.dotModules} modül.`,
          `Kayıtlı notlar: ${c.notes}, bekleyen hatırlatıcılar: ${c.remindersPending}.`
        ]
      }
    ];
    return { title: slides[0].title, subtitle: slides[0].subtitle, slides, counts: c };
  }

  function buildDailyBriefing(user) {
    const inv = buildInventory(user, "all");
    const c = inv.counts;
    const parts = [];
    if (c.mailUrgent > 0) parts.push(`${c.mailUrgent} acil e-posta`);
    else if (c.mailUnread > 0) parts.push(`${c.mailUnread} okunmamış e-posta`);
    if (c.dotPendingApprovals > 0) parts.push(`${c.dotPendingApprovals} Dot Fabrikası onayı`);
    if (c.criticalFindings > 0) parts.push(`${c.criticalFindings} kritik Core bulgusu`);
    else if ((inv.stats?.openFindings || []).length > 0) parts.push(`${inv.stats.openFindings.length} açık Core bulgusu`);
    if (c.overdueOrders > 0) parts.push(`${c.overdueOrders} 48s+ bekleyen talep`);
    if (c.remindersDue > 0) parts.push(`${c.remindersDue} zamanı gelen hatırlatma`);
    else if (c.remindersPending > 0) parts.push(`${c.remindersPending} planlı hatırlatma`);
    if (c.prs > 0) parts.push(`${c.prs} PR`);
    const summary = parts.length
      ? `Bugün öne çıkanlar: ${parts.join(", ")}. Toplam ${c.projects} proje, ${c.documents} belge/not ve ${c.skills} beceri hazır.`
      : `Günlük durum sakin: ${c.projects} proje, ${c.documents} belge/not ve ${c.connectorsConnected} aktif bağlantı hazır.`;
    const dayKey = new Date(clock()).toISOString().slice(0, 10).replace(/-/g, "");
    return emitNotice(user.id, {
      id: `daily_${dayKey}_${randomUUID().slice(0, 6)}`,
      kind: "daily",
      priority: c.mailUrgent > 0 || c.remindersDue > 0 || c.criticalFindings > 0 || c.dotPendingApprovals > 0 ? "important" : "normal",
      title: "Günlük Dot Özeti",
      summary,
      detail: `Projeler: ${c.projects} · Belgeler/Notlar: ${c.documents} · PR: ${c.prs} · Dot Onayı: ${c.dotPendingApprovals} · Bağlantılar: ${c.connectorsConnected}/${c.connectorsTotal}`,
      refKind: "stage",
      refId: "ozet",
      actions: [
        { id: "open_stage", label: "Sunumu aç" },
        ...(c.mailUnread > 0 ? [{ id: "open_mail", label: "Mailleri aç" }] : []),
        { id: "save_note", label: "Not al" }
      ]
    });
  }

  function scanOperationalSla(user) {
    const inv = buildInventory(user, "all");
    const c = inv.counts;
    const now = clock();
    const dayKey = new Date(now).toISOString().slice(0, 10).replace(/-/g, "");
    const alerts = [];
    let newlyEmitted = 0;

    const pushOnce = (payload) => {
      const existed = !!q("SELECT 1 FROM dot_notices WHERE id=? AND user_id=?").get(payload.id, user.id);
      const notice = emitNotice(user.id, payload);
      if (notice) {
        if (!existed) newlyEmitted++;
        alerts.push(notice);
      }
    };

    for (const f of (inv.stats?.criticalFindings || []).slice(0, 3)) {
      pushOnce({
        id: `sla_core_${dayKey}_${String(f.id).replace(/[^A-Za-z0-9_-]/g, "")}`,
        kind: "core",
        priority: "urgent",
        title: `SLA Kritik Bulgu · ${cleanText(f.title, 80)}`,
        summary: `Core Agent açık kritik bulgu (${f.rule || "denetim"}) hemen inceleme bekliyor.`,
        detail: `Seviye: ${f.level || "kritik"} · Kural: ${f.rule || "-"}`,
        refKind: "stage",
        refId: "envanter",
        actions: [{ id: "open_stage", label: "Envanteri aç" }, { id: "save_note", label: "Not al" }]
      });
    }

    for (const ap of (inv.factory?.pendingApprovals || []).slice(0, 3)) {
      pushOnce({
        id: `sla_fac_${dayKey}_${String(ap.id).replace(/[^A-Za-z0-9_-]/g, "")}`,
        kind: "system",
        priority: "important",
        title: `Dot Fabrikası Onay Bekliyor`,
        summary: cleanText(ap.summary || "Riskli işlem İnsan Onayı kalkanında bekliyor.", 240),
        detail: `İşlem türü: ${ap.kind || "onay"}`,
        refKind: "factory",
        refId: String(ap.id),
        actions: [{ id: "open_stage", label: "İncele" }, { id: "save_note", label: "Not al" }]
      });
    }

    if (c.mailUrgent > 0) {
      pushOnce({
        id: `sla_mail_${dayKey}`,
        kind: "mail",
        priority: "urgent",
        title: `${c.mailUrgent} Acil E-posta Bekliyor`,
        summary: `Gelen kutusunda yanıt veya özet bekleyen ${c.mailUrgent} acil (${c.mailUnread} okunmamış) e-posta var.`,
        detail: `Taslaklar: ${c.mailDrafts}`,
        refKind: "mail",
        refId: "acil",
        actions: [{ id: "open_mail", label: "Mailleri aç" }, { id: "reply_mail", label: "Yanıt taslağı" }]
      });
    }

    if (c.overdueOrders > 0) {
      pushOnce({
        id: `sla_ord_${dayKey}`,
        kind: "work",
        priority: "important",
        title: `${c.overdueOrders} Talep 48 Saati Aştı`,
        summary: `48 saatten uzun süredir 'Yeni talep' durumunda bekleyen ${c.overdueOrders} müşteri talebi SLA uyarısına düştü.`,
        detail: "Yönetim › Siparişler ekranından önceliklendirilebilir.",
        refKind: "stage",
        refId: "envanter",
        actions: [{ id: "open_stage", label: "Özet aç" }, { id: "save_note", label: "Takip notu" }]
      });
    }

    return {
      scannedAt: now,
      alerts,
      emittedCount: newlyEmitted,
      counts: {
        criticalFindings: c.criticalFindings,
        dotPendingApprovals: c.dotPendingApprovals,
        mailUrgent: c.mailUrgent,
        overdueOrders: c.overdueOrders
      },
      summary: alerts.length
        ? `${alerts.length} operasyon/SLA uyarısı tespit edildi (${newlyEmitted} yeni 3B bildirim gönderildi).`
        : "SLA ve operasyon taraması temiz: acil bulgu, bekleyen onay veya gecikmiş talep yok."
    };
  }

  // ---- Routes ----

  route("GET", prefix + "/inventory", ({ user, url }) => {
    const scope = cleanText(url.searchParams.get("scope") || "all", 32).toLowerCase();
    return buildInventory(user, scope);
  });

  route("GET", prefix + "/notes", ({ user, url }) => {
    const query = cleanText(url.searchParams.get("q") || "", 120).toLowerCase();
    const tag = cleanText(url.searchParams.get("tag") || "", 32).toLowerCase();
    let rows = q("SELECT * FROM dot_notes WHERE user_id=? ORDER BY pinned DESC, updated DESC LIMIT 100").all(user.id).map(formatNote);
    if (query) rows = rows.filter(n => n.title.toLowerCase().includes(query) || n.body.toLowerCase().includes(query) || n.tags.some(t => t.includes(query)));
    if (tag) rows = rows.filter(n => n.tags.includes(tag));
    return { notes: rows };
  });

  route("POST", prefix + "/notes", ({ user, body }) => {
    const title = cleanText(body.title, 180);
    const content = cleanText(body.body, 8000);
    need(title.length >= 1 || content.length >= 1, 400, "Not başlığı veya içeriği gerekli");
    const finalTitle = title || content.slice(0, 60);
    const finalBody = content || title;
    const now = clock();
    const id = body.id && ID.test(body.id) ? body.id : "note_" + randomUUID().replace(/-/g, "").slice(0, 16);
    const existing = q("SELECT * FROM dot_notes WHERE id=? AND user_id=?").get(id, user.id);
    if (existing) return { note: formatNote(existing) };
    const count = q("SELECT COUNT(*) AS n FROM dot_notes WHERE user_id=?").get(user.id).n;
    need(count < 500, 409, "En fazla 500 Dot notu saklayabilirsin");
    q(`INSERT INTO dot_notes(id,user_id,title,body,tags,ref_kind,ref_id,pinned,created,updated)
       VALUES(?,?,?,?,?,?,?,?,?,?)`).run(
      id, user.id, finalTitle, finalBody, JSON.stringify(cleanTags(body.tags)),
      cleanText(body.refKind || "", 40), cleanText(body.refId || "", 128), body.pinned ? 1 : 0, now, now
    );
    return { note: formatNote(q("SELECT * FROM dot_notes WHERE id=? AND user_id=?").get(id, user.id)) };
  });

  route("PATCH", prefix + "/notes/:id", ({ user, params, body }) => {
    const existing = q("SELECT * FROM dot_notes WHERE id=? AND user_id=?").get(params.id, user.id);
    need(existing, 404, "Not bulunamadı");
    const title = body.title !== undefined ? cleanText(body.title, 180) : existing.title;
    const content = body.body !== undefined ? cleanText(body.body, 8000) : existing.body;
    need(title.length >= 1 && content.length >= 1, 400, "Not başlığı ve içeriği boş olamaz");
    const tags = body.tags !== undefined ? JSON.stringify(cleanTags(body.tags)) : existing.tags;
    const pinned = body.pinned !== undefined ? (body.pinned ? 1 : 0) : existing.pinned;
    q("UPDATE dot_notes SET title=?,body=?,tags=?,pinned=?,updated=? WHERE id=? AND user_id=?")
      .run(title, content, tags, pinned, clock(), existing.id, user.id);
    return { note: formatNote(q("SELECT * FROM dot_notes WHERE id=? AND user_id=?").get(existing.id, user.id)) };
  });

  route("DELETE", prefix + "/notes/:id", ({ user, params }) => {
    q("DELETE FROM dot_notes WHERE id=? AND user_id=?").run(params.id, user.id);
    return { ok: true };
  });

  route("GET", prefix + "/notices", ({ user, url }) => {
    const all = url.searchParams.get("all") === "1";
    const rows = all
      ? q("SELECT * FROM dot_notices WHERE user_id=? ORDER BY created DESC LIMIT 40").all(user.id)
      : q("SELECT * FROM dot_notices WHERE user_id=? AND status='unread' ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'important' THEN 1 ELSE 2 END, created DESC LIMIT 20").all(user.id);
    return { notices: rows.map(formatNotice) };
  });

  route("POST", prefix + "/notices", ({ user, body }) => {
    if (body.briefing) return { notice: buildDailyBriefing(user) };
    need(cleanText(body.title, 180).length >= 2, 400, "Bildirim başlığı en az 2 karakter olmalı");
    return { notice: emitNotice(user.id, body) };
  });

  route("POST", prefix + "/notices/:id/ack", ({ user, params, body }) => {
    const status = NOTICE_STATES.has(body.status) ? body.status : "dismissed";
    const row = q("SELECT * FROM dot_notices WHERE id=? AND user_id=?").get(params.id, user.id);
    need(row, 404, "Bildirim bulunamadı");
    q("UPDATE dot_notices SET status=?, read_at=? WHERE id=? AND user_id=?").run(status, clock(), row.id, user.id);
    const updated = formatNotice(q("SELECT * FROM dot_notices WHERE id=? AND user_id=?").get(row.id, user.id));
    broadcast(user.id, "notice_ack", { id: row.id, status });
    return { notice: updated };
  });

  route("GET", prefix + "/events", ({ user, req, res, cors }) => {
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
      ...(cors || {})
    });
    res.write(`event: ready\ndata: ${JSON.stringify({ at: clock() })}\n\n`);
    let bucket = sseClients.get(user.id);
    if (!bucket) { bucket = new Set(); sseClients.set(user.id, bucket); }
    bucket.add(res);
    const keepalive = setInterval(() => {
      try { if (!res.writableEnded && !res.destroyed) res.write(": ping\n\n"); } catch { }
    }, 25000);
    keepalive.unref();
    req?.on("close", () => {
      clearInterval(keepalive);
      bucket.delete(res);
      if (!bucket.size) sseClients.delete(user.id);
    });
    return null;
  });

  route("GET", prefix + "/presentations", ({ user }) => ({
    presentations: q("SELECT * FROM dot_presentations WHERE user_id=? ORDER BY updated DESC LIMIT 30").all(user.id).map(formatPresentation)
  }));

  route("POST", prefix + "/presentations", ({ user, body }) => {
    const title = cleanText(body.title, 180);
    need(title.length >= 2, 400, "Sunum başlığı en az 2 karakter olmalı");
    const slides = Array.isArray(body.slides) ? body.slides.slice(0, 20) : [];
    const html = cleanText(body.html || "", 80000);
    need(slides.length > 0 || html.length > 0, 400, "Sunum en az bir slayt veya içerik içermeli");
    const theme = STAGE_THEMES.has(body.theme) ? body.theme : "auto";
    const now = clock();
    const id = body.id && ID.test(body.id) ? body.id : "pres_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q(`INSERT INTO dot_presentations(id,user_id,title,subtitle,kind,theme,slides,html,created,updated)
       VALUES(?,?,?,?,?,?,?,?,?,?)
       ON CONFLICT(id) DO UPDATE SET title=excluded.title,subtitle=excluded.subtitle,theme=excluded.theme,slides=excluded.slides,html=excluded.html,updated=excluded.updated
       WHERE dot_presentations.user_id=excluded.user_id`).run(
      id, user.id, title, cleanText(body.subtitle || "", 300), cleanText(body.kind || "deck", 32), theme, JSON.stringify(slides), html, now, now
    );
    return { presentation: formatPresentation(q("SELECT * FROM dot_presentations WHERE id=? AND user_id=?").get(id, user.id)) };
  });

  route("POST", prefix + "/presentations/generate", async ({ user, body }) => {
    const topic = cleanText(body.topic || "", 180);
    const theme = STAGE_THEMES.has(body.theme) ? body.theme : "editorial";
    const base = buildDailySlides(user, topic);
    let slides = base.slides;
    let title = base.title;
    let subtitle = base.subtitle;
    if (body.ai && typeof chatDot === "function" && topic) {
      try {
        const prompt = [
          {
            role: "system",
            content: "Sen Dot sunum tasarımcısısın. Verilen canlı uygulama envanteri ve konuya göre 4-5 slaytlık Türkçe interaktif sunumu YALNIZ JSON olarak üret: {\"title\":\"...\",\"subtitle\":\"...\",\"slides\":[{\"id\":\"s1\",\"badge\":\"...\",\"title\":\"...\",\"subtitle\":\"...\",\"metrics\":[{\"label\":\"...\",\"value\":\"...\",\"note\":\"...\"}],\"bullets\":[\"...\"]}]}."
          },
          { role: "user", content: JSON.stringify({ konu: topic, sayilar: base.counts }) }
        ];
        const raw = await chatDot(user, prompt);
        const parsed = safeJson(String(raw || "").trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""), null);
        if (parsed && Array.isArray(parsed.slides) && parsed.slides.length >= 2) {
          title = cleanText(parsed.title || title, 180);
          subtitle = cleanText(parsed.subtitle || subtitle, 300);
          slides = parsed.slides.slice(0, 10);
        }
      } catch { /* canlı veri slaytlarına güvenle düş */ }
    }
    const now = clock();
    const id = "pres_" + randomUUID().replace(/-/g, "").slice(0, 16);
    q(`INSERT INTO dot_presentations(id,user_id,title,subtitle,kind,theme,slides,html,created,updated)
       VALUES(?,?,?,?,?,?,?,?,?,?)`).run(id, user.id, title, subtitle, "deck", theme, JSON.stringify(slides), "", now, now);
    return { presentation: formatPresentation(q("SELECT * FROM dot_presentations WHERE id=? AND user_id=?").get(id, user.id)) };
  });

  route("DELETE", prefix + "/presentations/:id", ({ user, params }) => {
    q("DELETE FROM dot_presentations WHERE id=? AND user_id=?").run(params.id, user.id);
    return { ok: true };
  });

  route("POST", prefix + "/ops-scan", ({ user }) => scanOperationalSla(user));

  return {
    emitNotice,
    buildInventory,
    buildDailyBriefing,
    buildDailySlides,
    scanOperationalSla,
    broadcast
  };
}
