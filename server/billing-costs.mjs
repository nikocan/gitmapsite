// Maliyet, döviz kuru ve model tarife yönetimi (v9.52.11 — server/server.mjs'ten ayrıldı)

export function registerBillingCosts({ db, q, route, need, normId, listModels, CFG, E, bgTasks = null }) {
  db.exec(`
CREATE TABLE IF NOT EXISTS cost_rates(model TEXT PRIMARY KEY,input REAL,output REAL,cached REAL,updated TEXT);
CREATE TABLE IF NOT EXISTS cost_events(id INTEGER PRIMARY KEY,created TEXT DEFAULT(datetime('now')),provider TEXT,model TEXT,kind TEXT,tokens INTEGER,cost REAL);
CREATE INDEX IF NOT EXISTS cost_period ON cost_events(created);
CREATE TABLE IF NOT EXISTS cost_integrations(month TEXT,name TEXT,quantity REAL,unit REAL,PRIMARY KEY(month,name));
CREATE TABLE IF NOT EXISTS cost_settings(id INTEGER PRIMARY KEY,budget REAL,balance REAL,weekly REAL,pack_price REAL,pack_size REAL,warning_percent REAL,updated TEXT);
`);
  // v5.72 — maliyet kaydı ayrıntılı: kim, hangi iş, hangi sağlayıcı yanıtladı, giriş/çıkış/önbellek token'ı
  for (const c of ["user_id TEXT", "served TEXT", "input_t INTEGER", "output_t INTEGER", "cached_t INTEGER", "write_t INTEGER"]) { try { db.exec("ALTER TABLE cost_events ADD COLUMN " + c); } catch { } }
  try { db.exec("ALTER TABLE cost_rates ADD COLUMN source TEXT DEFAULT 'panel'"); } catch { }
  // Para birimi: eski panel tarifeleri ve eski maliyet kayıtları TL; v5.72'den itibaren API maliyetleri USD (sağlayıcılar dolarla faturalar)
  try { db.exec("ALTER TABLE cost_rates ADD COLUMN currency TEXT DEFAULT 'TRY'"); } catch { }
  try { db.exec("ALTER TABLE cost_events ADD COLUMN currency TEXT DEFAULT 'TRY'"); } catch { }
  const fxGet = () => { const v = +(q("SELECT v FROM server_settings WHERE k='usd_try'").get()?.v || 0); return v > 0 ? v : null; };
  async function refreshFx() {
    if (q("SELECT 1 FROM server_settings WHERE k='usd_try_manual'").get()) return fxGet();
    try { const r = await fetch(E.FX_URL || "https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(15000) }); const j = await r.json(); const v = +j?.rates?.TRY;
      if (v > 1 && v < 10000) q("INSERT OR REPLACE INTO server_settings(k,v) VALUES('usd_try',?)").run(String(v)); } catch { }
    return fxGet();
  }
  try { db.exec("CREATE INDEX IF NOT EXISTS cost_user ON cost_events(user_id, id)"); } catch { }
  // v6.19: maliyetin ait olduğu iş (ör. Kod Ajanı çalıştırması) — geliştirme ve müşteri harcamasında gösterilir
  if (!q("PRAGMA table_info(cost_events)").all().some((c) => c.name === "ref")) db.exec("ALTER TABLE cost_events ADD COLUMN ref TEXT");
  try { db.exec("CREATE INDEX IF NOT EXISTS cost_ref ON cost_events(ref)"); } catch { }
  // Fiyat: önce birebir model adı, yoksa aynı modelin başka yazımı (anthropic/claude-sonnet-5.5 = claude-sonnet-5-5)
  function rateFor(model) {
    const exact = q("SELECT * FROM cost_rates WHERE model=?").get(model); if (exact) return exact;
    const n = normId(model); return q("SELECT * FROM cost_rates").all().find((r) => normId(r.model) === n || (n.length > 8 && (normId(r.model).startsWith(n) || n.startsWith(normId(r.model))))) || null;
  }
  function recordModelCost(rt, usage) {
    const rate = rt.provider === "gitmapp" && rateFor(rt.model);
    const input = usage?.prompt_tokens, output = usage?.completion_tokens;
    const cached = usage?.prompt_tokens_details?.cached_tokens ?? 0, write = usage?.prompt_tokens_details?.cache_write_tokens ?? 0;
    const measured = [input, output, cached, write].every(n => Number.isSafeInteger(n) && n >= 0) && cached + write <= input;
    // Önbelleğe yazma girdi fiyatının 1,25 katı, önbellekten okuma "cached" fiyatıyla (yoksa girdinin %10'u)
    const raw = rate && measured ? ((input - cached - write) * rate.input + cached * (rate.cached ?? rate.input * 0.1) + write * rate.input * 1.25 + output * rate.output) / 1e6 : null;
    const fx = fxGet(); const amount = raw == null ? null : (rate.currency || "TRY") === "USD" ? raw : fx ? raw / fx : null; // her zaman USD saklanır
    const total = usage?.total_tokens ?? (measured ? input + output : null);
    q("INSERT INTO cost_events(provider,model,kind,tokens,cost,user_id,served,input_t,output_t,cached_t,write_t,currency,ref) VALUES(?,?,?,?,?,?,?,?,?,?,?,'USD',?)")
      .run(rt.provider, rt.model, rt.kind || "chat", Number.isSafeInteger(total) ? total : null, amount, rt.uid || null, rt.provider === "gitmapp" ? (rt.servedBy || "ana") : rt.provider, measured ? input : null, measured ? output : null, measured ? cached : null, measured ? write : null, rt.ref || null);
  }
  // Automatic refresh is opt-in. Unconfigured installations use the local tariff table.
  // Panelden elle girilen fiyat (source='panel') korunur; otomatik olanlar günde bir yenilenir.
  async function refreshRates() {
    if (E.AUTO_RATES === "0" || !E.RATES_URL) return { updated: 0 };
    let list = []; try { const r = await fetch(E.RATES_URL, { signal: AbortSignal.timeout(20000) }); if (r.ok) list = (await r.json()).data || []; } catch { return { updated: 0 }; }
    let ids = []; try { ids = await listModels("gitmapp", CFG.aiKey); } catch { }
    const want = [...new Set([...ids, CFG.aiModel, E.HELPER_MODEL, E.COPILOT_MODEL, E.VISION_MODEL].filter((x) => x && !/^off$/i.test(x)))];
    let n = 0;
    for (const m of want) {
      const k = normId(m); const hit = list.find((x) => normId(x.id) === k) || list.find((x) => k.length > 8 && normId(x.id).startsWith(k)) || list.find((x) => normId(x.id).length > 8 && k.startsWith(normId(x.id)));
      const pr = hit?.pricing; if (!pr || !(+pr.prompt >= 0) || !(+pr.completion >= 0)) continue;
      const cur = q("SELECT source FROM cost_rates WHERE model=?").get(m); if (cur && cur.source !== "otomatik") continue;
      const per = (v) => Math.round(+v * 1e6 * 10000) / 10000;
      q("INSERT OR REPLACE INTO cost_rates(model,input,output,cached,updated,source,currency) VALUES(?,?,?,?,datetime('now'),'otomatik','USD')").run(m, per(pr.prompt), per(pr.completion), pr.input_cache_read != null ? per(pr.input_cache_read) : per(pr.prompt) * 0.1);
      n++;
    }
    return { updated: n };
  }
  if (bgTasks) {
    bgTasks.schedule({ name: "fx-refresh", intervalMs: 12 * 3600e3, initialDelayMs: 12000, fn: () => refreshFx() });
    bgTasks.schedule({ name: "rates-refresh", intervalMs: 24 * 3600e3, initialDelayMs: 15000, fn: () => refreshRates() });
  }
  function costMonth(value) {
    need(typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value), 400, "Geçerli bir ay seçin.");
    return value;
  }
  const costNumber = (n, positive = false) => {
    need(typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e12 && (!positive || n > 0), 400, "Tutar ve miktar alanlarını kontrol edin.");
    return n;
  };
  function costName(value) {
    need(typeof value === "string" && value.trim().length > 0 && value.trim().length <= 180, 400, "Ad 1–180 karakter olmalı.");
    return value.trim();
  }
  route("PUT", "/api/admin/costs/rate", ({ body }) => {
    q("INSERT OR REPLACE INTO cost_rates(model,input,output,cached,updated,source,currency) VALUES(?,?,?,?,datetime('now'),'panel',?)").run(costName(body.model), costNumber(body.input), costNumber(body.output), costNumber(body.cached), body.currency === "TRY" ? "TRY" : "USD");
    return { ok: true };
  });
  route("PUT", "/api/admin/costs/settings", ({ body }) => {
    const optional = n => n == null ? null : costNumber(n);
    need((body.pack_size == null) === (body.pack_price == null), 400, "Paket tutarını ve kredi adedini birlikte girin.");
    const warning = costNumber(body.warning_percent ?? 80, true);
    need(warning <= 100, 400, "Uyarı yüzdesi 100 değerini aşamaz.");
    q("INSERT OR REPLACE INTO cost_settings VALUES(1,?,?,?,?,?,?,datetime('now'))").run(optional(body.budget), optional(body.balance), optional(body.weekly), optional(body.pack_price), body.pack_size == null ? null : costNumber(body.pack_size, true), warning);
    return { ok: true };
  });
  route("PUT", "/api/admin/costs/integration", ({ body }) => {
    q("INSERT OR REPLACE INTO cost_integrations VALUES(?,?,?,?)").run(costMonth(body.month), costName(body.name), costNumber(body.quantity), costNumber(body.unit));
    return { ok: true };
  });
  route("GET", "/api/admin/costs", ({ url }) => {
    const month = costMonth(url.searchParams.get("month"));
    const start = month + "-01 00:00:00";
    const period = "created>=datetime(?,'-3 hours') AND created<datetime(?,'+1 month','-3 hours')";
    const fx = fxGet();
    // cost: USD (eski TL kayıtlar kurla USD'ye çevrilir); cost_try: TL karşılığı
    const rows = q(`SELECT provider,model,kind,served,count(*) calls,sum(tokens) tokens,sum(cached_t) cached,
      sum(CASE WHEN currency='USD' THEN cost WHEN ? > 0 THEN cost/? END) cost,count(*)-count(cost) missing FROM cost_events WHERE ${period} GROUP BY provider,model,kind,served ORDER BY cost DESC,calls DESC`).all(fx || 0, fx || 0, start, start)
      .map(r => ({ ...r, cost_try: r.cost != null && fx ? r.cost * fx : null }));
    const credits = q(`SELECT coalesce(sum(credits),0) spent FROM usage WHERE ${period}`).get(start, start).spent;
    const integrations = q("SELECT *,quantity*unit cost FROM cost_integrations WHERE month=? ORDER BY cost DESC").all(month);
    const settings = q("SELECT * FROM cost_settings WHERE id=1").get() || {};
    const apiUsd = rows.reduce((sum, item) => sum + (item.cost ?? 0), 0);
    const integTry = integrations.reduce((sum, item) => sum + (item.cost ?? 0), 0);
    const total = (fx ? apiUsd * fx : 0) + integTry; // TL (bütçeyle karşılaştırma için)
    return { rows, credits, integrations, total, apiUsd, totalUsd: apiUsd + (fx ? integTry / fx : 0), fx, fxManual: !!q("SELECT 1 FROM server_settings WHERE k='usd_try_manual'").get(), settings, rates: q("SELECT * FROM cost_rates ORDER BY model").all() };
  });

  return { fxGet, refreshFx, rateFor, recordModelCost, refreshRates, costMonth, costNumber, costName };
}
