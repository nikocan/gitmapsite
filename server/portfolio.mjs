// v6.19 Müşteri portföyü: Ajan yönetim merkezinde her müşterinin şirketi, uygulamaları (filo projeleri), sözleşmeleri
// (yıllık/aylık/tek seferlik ücret), tahsilatları, Gitmapp kredi bakiyesi ve harcaması, Kod Ajanı maliyeti ve
// uygulamanın içindeki asistanın (ör. EczaB2B'de Oti) model bazında harcaması tek yerde görünür.
//
// Para kuralları: bu modül para hareketi YAPMAZ. Tahsilat kaydı muhasebe kaydıdır (elle girilen, silinmez, iptal
// edilir); Gitmapp kredi ödemeleri yalnız okunur (payments.mjs). Tutarlar kuruş (TRY) olarak saklanır.
// Yapay zekâ maliyetleri USD tutulur, gösterimde güncel kurla TL'ye çevrilir.

const clip = (t, n) => String(t ?? "").trim().slice(0, n);
const kurus = (v) => { const n = Math.round(Number(v) * 100); return Number.isFinite(n) && n >= 0 && n < 1e13 ? n : null; };
const day = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? String(s) : null);
const KINDS = { yillik: "Yıllık", aylik: "Aylık", tek: "Tek seferlik" };
const STATES = { teklif: "Teklif", aktif: "Aktif", bitti: "Süresi doldu", iptal: "İptal" };

export function registerPortfolio({ db, route, need, fx = () => null, priceUsd = () => 0, now = () => new Date(), log = () => {} }) {
  db.exec(`CREATE TABLE IF NOT EXISTS portfolio_customers(id INTEGER PRIMARY KEY AUTOINCREMENT, company TEXT NOT NULL, contact TEXT, email TEXT, phone TEXT, tax_no TEXT, user_id TEXT, note TEXT, created TEXT DEFAULT (datetime('now')), updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS portfolio_contracts(id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER NOT NULL, agent_id TEXT, title TEXT, kind TEXT, amount INTEGER, start TEXT, end TEXT, status TEXT DEFAULT 'aktif', auto_renew INTEGER DEFAULT 1, note TEXT, created TEXT DEFAULT (datetime('now')), updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS portfolio_collections(id INTEGER PRIMARY KEY AUTOINCREMENT, customer_id INTEGER NOT NULL, contract_id INTEGER, amount INTEGER NOT NULL, paid_at TEXT, method TEXT, note TEXT, by TEXT, voided INTEGER DEFAULT 0, created TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS fleet_ai_usage(agent_id TEXT, day TEXT, model TEXT, requests INTEGER DEFAULT 0, input_t INTEGER DEFAULT 0, output_t INTEGER DEFAULT 0, credits REAL DEFAULT 0, PRIMARY KEY(agent_id, day, model));`);
  const q = (s) => db.prepare(s);
  const has = (t, c) => q(`PRAGMA table_info(${t})`).all().some((x) => x.name === c);
  if (!has("fleet_agents", "customer_id")) { try { db.exec("ALTER TABLE fleet_agents ADD COLUMN customer_id INTEGER"); } catch { /* filo modülü yoksa */ } }
  const today = () => now().toISOString().slice(0, 10);
  const month = () => today().slice(0, 7);
  const tl = (usd) => { const r = fx(); return r ? Math.round(usd * r * 100) : null; }; // kuruş

  // Uygulamanın sinyalindeki asistan kullanımı (günlük, model bazında, toplu sayılar; kişi/konuşma bilgisi yok)
  function recordUsage(agentId, list) {
    for (const u of (Array.isArray(list) ? list : []).slice(0, 60)) {
      const d = day(u?.day); const model = clip(u?.model || "bilinmiyor", 80); if (!d) continue;
      q(`INSERT INTO fleet_ai_usage(agent_id,day,model,requests,input_t,output_t,credits) VALUES(?,?,?,?,?,?,?)
        ON CONFLICT(agent_id,day,model) DO UPDATE SET requests=excluded.requests, input_t=excluded.input_t, output_t=excluded.output_t, credits=excluded.credits`)
        .run(agentId, d, model, Math.max(0, Math.round(+u.requests || 0)), Math.max(0, Math.round(+u.input || 0)), Math.max(0, Math.round(+u.output || 0)), Math.max(0, +u.credits || 0));
    }
  }
  const agentsOf = (cid) => { try { return q("SELECT id, name, site_url, app, last_seen, version, interval_s, revoked, dev_project FROM fleet_agents WHERE customer_id=?").all(cid); } catch { return []; } };
  function aiOf(agentIds, since) {
    const ids = agentIds.length ? agentIds : ["-"]; const ph = ids.map(() => "?").join(",");
    const app = q(`SELECT model, SUM(requests) requests, SUM(input_t) input, SUM(output_t) output, SUM(credits) credits FROM fleet_ai_usage WHERE agent_id IN (${ph}) AND day>=? GROUP BY model ORDER BY SUM(input_t+output_t) DESC`).all(...ids, since)
      .map((r) => { const usd = +priceUsd(r.model, r.input, r.output) || 0; return { ...r, usd: Math.round(usd * 10000) / 10000, tl: tl(usd) }; });
    let dev = []; try {
      dev = q(`SELECT r.model, COUNT(*) runs, SUM(r.tokens) tokens, SUM(r.credits) credits, SUM(COALESCE((SELECT SUM(cost) FROM cost_events c WHERE c.ref=r.id),0)) usd
        FROM agent_runs r JOIN agent_sessions s ON s.id=r.session_id WHERE s.source IN (${ids.map(() => "?").join(",")}) AND r.created>=? GROUP BY r.model`).all(...ids.map((i) => "filo:" + i), since)
        .map((r) => ({ ...r, usd: Math.round((+r.usd || 0) * 10000) / 10000, tl: tl(+r.usd || 0) }));
    } catch { /* Kod Ajanı yoksa */ }
    const sum = (a, k) => a.reduce((s, r) => s + (+r[k] || 0), 0);
    return { app, dev, usd: Math.round((sum(app, "usd") + sum(dev, "usd")) * 10000) / 10000, tl: tl(sum(app, "usd") + sum(dev, "usd")) };
  }
  const contractView = (c) => {
    const left = c.end ? Math.ceil((Date.parse(c.end + "T00:00:00Z") - Date.parse(today() + "T00:00:00Z")) / 864e5) : null;
    const paid = q("SELECT COALESCE(SUM(amount),0) n FROM portfolio_collections WHERE contract_id=? AND voided=0").get(c.id).n;
    const monthly = c.kind === "yillik" ? Math.round(c.amount / 12) : c.kind === "aylik" ? c.amount : 0;
    return { ...c, kindLabel: KINDS[c.kind] || c.kind, statusLabel: STATES[c.status] || c.status, daysLeft: left, renewSoon: c.status === "aktif" && left != null && left <= 30, paid, due: c.kind === "aylik" ? null : Math.max(0, (c.amount || 0) - paid), monthly };
  };
  function customerView(id) {
    const c = q("SELECT * FROM portfolio_customers WHERE id=?").get(Number(id)); need(c, 404, "Müşteri bulunamadı");
    const agents = agentsOf(c.id).map((a) => ({ id: a.id, name: a.name, siteUrl: a.site_url || (a.app ? JSON.parse(a.app).url : "") || "", app: a.app ? JSON.parse(a.app) : null, lastSeen: a.last_seen, version: a.version, revoked: !!a.revoked, dev: !!a.dev_project }));
    const contracts = q("SELECT * FROM portfolio_contracts WHERE customer_id=? ORDER BY (status='aktif') DESC, end DESC").all(c.id).map(contractView);
    const collections = q("SELECT * FROM portfolio_collections WHERE customer_id=? ORDER BY paid_at DESC, id DESC LIMIT 50").all(c.id);
    let account = null;
    if (c.user_id) {
      const u = q("SELECT id, email, credits FROM users WHERE id=?").get(c.user_id);
      if (u) account = { email: u.email, credits: u.credits,
        spentMonth: -(q("SELECT COALESCE(SUM(amount),0) n FROM credit_log WHERE user_id=? AND amount<0 AND created>=?").get(u.id, month() + "-01").n || 0),
        payments: (() => { try { return q("SELECT id, amount, credits, method, status, created, paid FROM payments WHERE user_id=? ORDER BY created DESC LIMIT 20").all(u.id); } catch { return []; } })() };
    }
    const ids = agents.map((a) => a.id);
    const ai = { month: aiOf(ids, month() + "-01"), year: aiOf(ids, today().slice(0, 4) + "-01-01") };
    const revenueMonth = contracts.filter((k) => k.status === "aktif").reduce((s, k) => s + k.monthly, 0);
    return { customer: c, agents, contracts, collections, account, ai, revenueMonth, marginMonth: ai.month.tl == null ? null : revenueMonth - ai.month.tl, fx: fx() };
  }
  function list() {
    const rows = q("SELECT * FROM portfolio_customers ORDER BY company").all().map((c) => {
      const ks = q("SELECT * FROM portfolio_contracts WHERE customer_id=?").all(c.id).map(contractView);
      const act = ks.filter((k) => k.status === "aktif"); const ids = agentsOf(c.id).map((a) => a.id);
      return { id: c.id, company: c.company, contact: c.contact, apps: agentsOf(c.id).map((a) => a.name), activeContracts: act.length, arr: act.reduce((s, k) => s + (k.kind === "yillik" ? k.amount : k.kind === "aylik" ? k.amount * 12 : 0), 0),
        renewSoon: act.some((k) => k.renewSoon), due: ks.reduce((s, k) => s + (k.due || 0), 0), aiMonth: aiOf(ids, month() + "-01").tl };
    });
    const sum = (k) => rows.reduce((s, r) => s + (+r[k] || 0), 0);
    return { customers: rows, totals: { customers: rows.length, activeContracts: sum("activeContracts"), arr: sum("arr"), renewSoon: rows.filter((r) => r.renewSoon).length, due: sum("due"), aiMonth: fx() ? sum("aiMonth") : null,
      collectedMonth: q("SELECT COALESCE(SUM(amount),0) n FROM portfolio_collections WHERE voided=0 AND paid_at>=?").get(month() + "-01").n }, kinds: KINDS, states: STATES, fx: fx() };
  }
  const by = (user) => clip(user?.name || "Yönetici", 60);
  const customerBody = (b) => ({ company: clip(b.company, 120), contact: clip(b.contact, 80), email: clip(b.email, 120), phone: clip(b.phone, 40), tax_no: clip(b.tax_no, 20), note: clip(b.note, 500) });

  route("GET", "/api/admin/portfolio", () => list());
  route("POST", "/api/admin/portfolio/customers", ({ body, user }) => {
    const c = customerBody(body); need(c.company, 400, "Şirket adı gerekli");
    const r = q("INSERT INTO portfolio_customers(company,contact,email,phone,tax_no,note) VALUES(?,?,?,?,?,?)").run(c.company, c.contact, c.email, c.phone, c.tax_no, c.note);
    log(`Müşteri eklendi: ${c.company} (${by(user)})`); return customerView(Number(r.lastInsertRowid));
  });
  route("GET", "/api/admin/portfolio/customers/:id", ({ params }) => customerView(params.id));
  route("PUT", "/api/admin/portfolio/customers/:id", ({ params, body }) => {
    const c = q("SELECT * FROM portfolio_customers WHERE id=?").get(Number(params.id)); need(c, 404, "Müşteri bulunamadı");
    const n = { ...c, ...Object.fromEntries(Object.entries(customerBody({ ...c, ...body })).filter(([k]) => k in body)) }; need(n.company, 400, "Şirket adı gerekli");
    q("UPDATE portfolio_customers SET company=?, contact=?, email=?, phone=?, tax_no=?, note=?, updated=datetime('now') WHERE id=?").run(n.company, n.contact, n.email, n.phone, n.tax_no, n.note, c.id);
    if (body.account !== undefined) { // Gitmapp hesabını e-postayla bağla (kredi bakiyesi ve ödemeleri görünür)
      const e = clip(body.account, 120).toLowerCase(); const u = e ? q("SELECT id FROM users WHERE lower(email)=?").get(e) : null;
      need(!e || u, 404, "Bu e-postayla Gitmapp hesabı yok"); q("UPDATE portfolio_customers SET user_id=? WHERE id=?").run(u?.id || null, c.id);
    }
    if (body.agentId !== undefined) { try { if (body.agentId) { need(q("SELECT 1 FROM fleet_agents WHERE id=?").get(String(body.agentId)), 404, "Uygulama bulunamadı"); q("UPDATE fleet_agents SET customer_id=? WHERE id=?").run(c.id, String(body.agentId)); } } catch (e) { if (e.status) throw e; } }
    if (body.unlinkAgent) { try { q("UPDATE fleet_agents SET customer_id=NULL WHERE id=? AND customer_id=?").run(String(body.unlinkAgent), c.id); } catch { } }
    return customerView(c.id);
  });
  const contractBody = (b, old = {}) => {
    const kind = b.kind ?? old.kind ?? "yillik"; need(KINDS[kind], 400, "Sözleşme türü yıllık, aylık ya da tek seferlik olmalı");
    const status = b.status ?? old.status ?? "aktif"; need(STATES[status], 400, "Geçersiz sözleşme durumu");
    const amount = b.amount !== undefined ? kurus(b.amount) : old.amount; need(amount != null, 400, "Tutar geçerli bir sayı olmalı");
    const start = b.start !== undefined ? day(b.start) : old.start; const end = b.end !== undefined ? day(b.end) : old.end;
    need(!start || !end || start <= end, 400, "Bitiş tarihi başlangıçtan önce olamaz");
    return { kind, status, amount, start, end, title: clip(b.title ?? old.title ?? "", 120) || (kind === "yillik" ? "Yıllık lisans" : kind === "aylik" ? "Aylık hizmet" : "Proje"), agent_id: b.agentId !== undefined ? (b.agentId ? clip(b.agentId, 40) : null) : old.agent_id ?? null, auto_renew: b.autoRenew !== undefined ? (b.autoRenew ? 1 : 0) : old.auto_renew ?? 1, note: clip(b.note ?? old.note ?? "", 500) };
  };
  route("POST", "/api/admin/portfolio/customers/:id/contracts", ({ params, body, user }) => {
    const c = q("SELECT id, company FROM portfolio_customers WHERE id=?").get(Number(params.id)); need(c, 404, "Müşteri bulunamadı");
    const k = contractBody(body);
    q("INSERT INTO portfolio_contracts(customer_id,agent_id,title,kind,amount,start,end,status,auto_renew,note) VALUES(?,?,?,?,?,?,?,?,?,?)").run(c.id, k.agent_id, k.title, k.kind, k.amount, k.start, k.end, k.status, k.auto_renew, k.note);
    log(`Sözleşme eklendi: ${c.company} · ${k.title} · ${(k.amount / 100).toLocaleString("tr-TR")} TL ${KINDS[k.kind].toLowerCase()} (${by(user)})`); return customerView(c.id);
  });
  route("PUT", "/api/admin/portfolio/contracts/:id", ({ params, body, user }) => {
    const old = q("SELECT * FROM portfolio_contracts WHERE id=?").get(Number(params.id)); need(old, 404, "Sözleşme bulunamadı");
    const k = contractBody(body, old);
    q("UPDATE portfolio_contracts SET agent_id=?, title=?, kind=?, amount=?, start=?, end=?, status=?, auto_renew=?, note=?, updated=datetime('now') WHERE id=?").run(k.agent_id, k.title, k.kind, k.amount, k.start, k.end, k.status, k.auto_renew, k.note, old.id);
    if (old.status !== k.status || old.amount !== k.amount) log(`Sözleşme güncellendi: ${k.title} · ${STATES[k.status]} · ${(k.amount / 100).toLocaleString("tr-TR")} TL (${by(user)})`);
    return customerView(old.customer_id);
  });
  route("POST", "/api/admin/portfolio/customers/:id/collections", ({ params, body, user }) => {
    const c = q("SELECT id, company FROM portfolio_customers WHERE id=?").get(Number(params.id)); need(c, 404, "Müşteri bulunamadı");
    const amount = kurus(body.amount); need(amount && amount > 0, 400, "Tahsilat tutarı sıfırdan büyük olmalı");
    const k = body.contractId ? q("SELECT id FROM portfolio_contracts WHERE id=? AND customer_id=?").get(Number(body.contractId), c.id) : null; need(!body.contractId || k, 404, "Sözleşme bu müşteriye ait değil");
    q("INSERT INTO portfolio_collections(customer_id,contract_id,amount,paid_at,method,note,by) VALUES(?,?,?,?,?,?,?)").run(c.id, k?.id || null, amount, day(body.paidAt) || today(), clip(body.method || "havale", 30), clip(body.note, 200), by(user));
    log(`Tahsilat kaydedildi: ${c.company} · ${(amount / 100).toLocaleString("tr-TR")} TL (${by(user)})`); return customerView(c.id);
  });
  // Tahsilat silinmez; yanlış kayıt iptal edilir (iz kalır)
  route("POST", "/api/admin/portfolio/collections/:id/void", ({ params, user }) => {
    const r = q("SELECT * FROM portfolio_collections WHERE id=?").get(Number(params.id)); need(r, 404, "Tahsilat bulunamadı"); need(!r.voided, 409, "Bu tahsilat zaten iptal");
    q("UPDATE portfolio_collections SET voided=1, note=? WHERE id=?").run(clip(`${r.note || ""} · iptal: ${by(user)}`, 300), r.id);
    log(`Tahsilat iptal edildi: #${r.id} ${(r.amount / 100).toLocaleString("tr-TR")} TL (${by(user)})`); return customerView(r.customer_id);
  });
  return { recordUsage, list, customerView, aiOf };
}
