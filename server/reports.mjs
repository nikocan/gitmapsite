// Raporlar ve çıktılar: sunucudaki uygulamalara müdahale eden ajanların ne yaptığını, hangi dil modellerini nasıl kullandığını
// ve teknik ayrıntıları raporlar; onaylı yetkililere e-postayla gönderir.
// Rapor türleri: dönem raporu (site ya da tüm siteler, N gün) ve tek ajan çalıştırması raporu.
// Çıktılar: yazdırılabilir HTML (PDF), JSON ve süreli paylaşım bağlantısı. Yetkililer çift onaylıdır; her e-postada çıkış bağlantısı vardır.
import crypto from "node:crypto";
import Core from "../skills/core-playbooks.js";
import T from "../skills/agent-templates.js";

const jp = (t, d) => { try { return JSON.parse(t); } catch { return d; } };
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, n);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SEV = Object.fromEntries(Core.SEV.map(([k, l]) => [k, l]));
const SEV_C = { kritik: "#c92a2a", yuksek: "#d9480f", orta: "#b08900", dusuk: "#1971c2", bilgi: "#868e96" };
const FREQ = { her: "Her ajan çalıştırmasında", kritik: "Yalnız kritik/yüksek bulguda", haftalik: "Haftalık özet", aylik: "Aylık özet" };
const ROLES = ["Yönetici", "BT sorumlusu", "Güvenlik sorumlusu", "Yazılım ekibi", "Müşteri temsilcisi"];
const TIER_TR = { hizli: "Hızlı", dengeli: "Dengeli", guclu: "Güçlü" };
const KIND_TR = { plan: "Ekonomik (plan modu)", build: "Tam (derin analiz modu)" };
const SVC = Object.fromEntries(T.services.map((s) => [s.id, s.name]));
const sqlTime = (d) => d.toISOString().replace("T", " ").slice(0, 19);
const fmtDate = (s) => { if (!s) return "—"; const d = new Date(/Z$|T/.test(s) ? s : s.replace(" ", "T") + "Z"); return d.toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "medium", timeStyle: "short" }); };
const ms = (n) => (n == null ? "—" : n < 1000 ? n + " ms" : (n / 1000).toFixed(1) + " sn");
const size = (b) => (b < 1024 ? b + " bayt" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : (b / 1048576).toFixed(1) + " MB");
const num = (n) => (n == null ? "—" : Number(n).toLocaleString("tr-TR"));

// ---------- HTML çıktı (yazdırılabilir, betiksiz, açık tema) ----------
const CSS = `*{box-sizing:border-box}body{margin:0;background:#f4f4f1;color:#1d1d1b;font:14px/1.55 -apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif}
main{max-width:920px;margin:0 auto;padding:32px 20px 60px}header{display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-end;border-bottom:3px solid #1d1d1b;padding-bottom:14px;margin-bottom:22px}
.brand{font-weight:800;letter-spacing:.02em}.brand i{font-style:normal;background:#e4ff3d;padding:0 6px;border-radius:4px}h1{margin:6px 0 4px;font-size:26px;line-height:1.2}h2{font-size:18px;margin:28px 0 10px;padding-bottom:6px;border-bottom:1px solid #d6d6cf}
h3{font-size:15px;margin:16px 0 6px}.muted{color:#6b6b63}.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}.kpi{background:#fff;border:1px solid #deded6;border-radius:12px;padding:12px}
.kpi b{display:block;font-size:22px}.kpi span{font-size:12px;color:#6b6b63}table{width:100%;border-collapse:collapse;background:#fff;border:1px solid #deded6;border-radius:10px;overflow:hidden;font-size:13px}
th,td{text-align:left;padding:7px 9px;border-bottom:1px solid #ecece6;vertical-align:top}th{background:#f0f0ea;font-size:12px;color:#4a4a44}tr:last-child td{border-bottom:0}
.sev{display:inline-block;font-size:11px;font-weight:700;color:#fff;border-radius:20px;padding:1px 8px}.ok{color:#2b8a3e;font-weight:600}.bad{color:#c92a2a;font-weight:600}.note{background:#fff;border:1px solid #deded6;background:#f6f6f1;border-radius:10px;padding:10px 12px;margin:10px 0}
pre{white-space:pre-wrap;background:#fff;border:1px solid #deded6;border-radius:10px;padding:12px;font:12.5px/1.55 ui-monospace,Menlo,monospace;overflow-wrap:anywhere}code{font-family:ui-monospace,Menlo,monospace;font-size:12px}
footer{margin-top:32px;font-size:12px;color:#6b6b63;border-top:1px solid #d6d6cf;padding-top:12px}@media print{body{background:#fff}main{padding:0}h2{break-after:avoid}table,pre,.kpi{break-inside:avoid}}`;
const page = (title, body) => `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><style>${CSS}</style></head><body><main>${body}</main></body></html>`;
const sevBadge = (k) => `<span class="sev" style="background:${SEV_C[k] || "#868e96"}">${esc(SEV[k] || k)}</span>`;
const kpis = (list) => `<div class="kpis">${list.map(([v, l]) => `<div class="kpi"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join("")}</div>`;
const table = (head, rows, empty = "Kayıt yok.") => rows.length ? `<table><thead><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table>` : `<p class="muted">${esc(empty)}</p>`;
const METHOD = `<h2>Yöntem, çalışma biçimi ve sınırlar</h2><ul>
<li><b>Salt okunur ajanlar:</b> Ajan Merkezi'ndeki ajanlar yalnız tarama ve okuma görevleri çalıştırır; sunucuda değişiklik yapmaz. Değişiklik önerileri rapora yazılır.</li>
<li><b>Müdahaleler insan onaylıdır:</b> sunucuda dal açma, dosya yazma, commit, push ve tanımlı komutlar yalnız kullanıcının açık onayıyla ve sunucu sahibinin bağlayıcıda verdiği izinle yapılır; canlı klasör yerine ayrı geliştirme dalı kullanılır.</li>
<li><b>Dil modeline giden veri:</b> tarama bulguları ve görev çıktıları; .env ve anahtar dosyalarının değerleri hiçbir zaman gönderilmez, çıktılardaki sırlar bağlayıcıda maskelenir. Gönderilen veri miktarı her çalıştırmada kayıt altındadır.</li>
<li><b>Derin tarama:</b> yalnız sahipliği DNS, dosya ya da meta etiketiyle doğrulanmış alan adlarında yapılır.</li>
<li><b>Sınırlar:</b> otomatik tarama bir sızma testi değildir; bulgular kanıta dayalıdır, yanlış pozitif olabilir. Yapay zekâ analizi öneridir, uygulamadan önce bir uzman tarafından gözden geçirilmelidir.</li></ul>`;

export function renderPeriod(d) {
  const t = d.totals;
  return page(d.title, `<header><div><div class="brand"><i>gitmapp</i> Core Agent · Ajan Merkezi</div><h1>${esc(d.title)}</h1><div class="muted">${esc(fmtDate(d.from))} – ${esc(fmtDate(d.to))} · ${esc(d.scope)}</div></div><div class="muted">Rapor no: ${esc(d.id)}<br>Oluşturma: ${esc(fmtDate(d.created))}</div></header>
<h2>Özet</h2>${kpis([[t.sites, "site"], [t.runs, "ajan çalıştırması"], [t.tasks, "sunucu görevi"], [t.writes, "değişiklik (müdahale)"], [t.critical, "kritik/yüksek açık bulgu"], [num(t.tokens), "dil modeli token"], [num(t.credits), "kredi"]])}
${d.highlights.length ? `<div class="note">${d.highlights.map(esc).join("<br>")}</div>` : ""}
${govHtml(d.governance)}
<h2>Siteler ve puanlar</h2>${table(["Site", "Bağlantı", "Güvenlik", "SEO", "Bağlayıcı", "Son tarama"], d.sites.map((s) => [`<b>${esc(s.name)}</b><br><span class="muted">${esc(s.url || s.repo || "")}</span>`, esc(s.method) + (s.verified ? "<br><span class=ok>sahiplik doğrulandı</span>" : ""),
  s.security ? `<b>${s.security.last}</b>${s.security.first != null && s.security.first !== s.security.last ? ` <span class="muted">(${s.security.first} → ${s.security.last})</span>` : ""}` : "—", s.seo ? `<b>${s.seo.last}</b>` : "—",
  s.connector ? `${esc(s.connector.host || "?")}<br><span class="muted">v${esc(s.connector.version || "?")} · yazma ${s.connector.policy?.allow_write ? "açık" : "kapalı"} · push ${s.connector.policy?.allow_push ? "açık" : "kapalı"} · komut ${s.connector.policy?.allow_run ? "açık" : "kapalı"}</span>` : "—", esc(fmtDate(s.lastScan))]))}
<h2>Açık bulgular (son taramaya göre)</h2>${table(["Önem", "Site", "Bulgu", "Düzeltme"], d.findings.map((f) => [sevBadge(f.sev), esc(f.site), `<b>${esc(f.title)}</b>${f.detail ? `<br><span class="muted">${esc(f.detail)}</span>` : ""}`, esc(f.fix)]), "Açık bulgu yok.")}
<h2>Ajan çalıştırmaları</h2>${table(["Tarih", "Ajan", "Site", "Tetikleyici", "Durum", "Puan", "Model", "Süre", "Geri bildirim"], d.runs.map((r) => [esc(fmtDate(r.created)), `<b>${esc(r.agent)}</b><br><span class="muted">${esc(SVC[r.service] || r.service)} · v${r.version}</span>`, esc(r.site), r.trigger === "zamanlama" ? "Zamanlanmış" : "Elle",
  r.status === "bitti" ? "<span class=ok>Bitti</span>" : `<span class=bad>${esc(r.status)}</span>`, r.score ?? "—", r.model ? `${esc(r.model)}<br><span class="muted">${esc(r.provider || "")}</span>` : `<span class="muted">Kural tabanlı</span>`, ms(r.durationMs), r.feedback === 1 ? "👍" : r.feedback === -1 ? "👎 " + esc(r.note || "") : "—"]))}
<h2>Sunucuya müdahaleler (denetim izi)</h2><p class="muted">Bağlayıcı üzerinden yapılan tüm işlemler. Değişiklik yapanlar kalın gösterilir.</p>
${table(["Tarih", "Site", "İşlem", "Ayrıntı", "Kim", "Sonuç"], d.tasks.map((x) => [esc(fmtDate(x.created)), esc(x.site), x.write ? `<b>${esc(x.name)}</b>` : esc(x.name), esc(x.detail), esc(x.by), x.ok == null ? "Bekliyor" : x.ok ? "<span class=ok>Başarılı</span>" : `<span class=bad>Hata</span><br><span class="muted">${esc(x.error || "")}</span>`]))}
<h2>Kullanılan dil modelleri</h2>${table(["Model", "Sağlayıcı", "Çağrı", "Token", "Kredi", "Ort. süre", "Kullanan ajanlar"], d.models.map((m) => [`<code>${esc(m.model)}</code>`, esc(m.provider || "—"), m.calls, num(m.tokens), num(m.credits), ms(m.avgMs), esc(m.agents.join(", "))]), "Bu dönemde dil modeli kullanılmadı (kural tabanlı özetler).")}
<h3>Ajanların çalışma biçimi</h3>${table(["Ajan", "Hizmet", "Sürüm", "Düzey / mod", "Araçlar", "Değişiklik önerisi"], d.agents.map((a) => [`<b>${esc(a.name)}</b>`, esc(SVC[a.service] || a.service), "v" + a.version, esc(TIER_TR[a.tier] || a.tier) + "<br><span class=muted>" + esc(KIND_TR[a.kind] || a.kind) + "</span>", esc(a.tools.map((x) => T.tools[x]?.name || x).join(", ")), a.allowWrite ? "Dal + yama önerir" : "Yalnız bulgu"]))}
${METHOD}<footer>Bu rapor Gitmapp tarafından ${esc(d.owner)} hesabı için otomatik üretildi. Sorular için hesap sahibine başvurun.</footer>`);
}

const STATUS_C = { "onay-bekliyor": "Onay bekliyor", onaylandi: "Onaylandı", reddedildi: "Reddedildi", uygulaniyor: "Uygulanıyor", uygulandi: "Uygulandı", basarisiz: "Başarısız", "geri-alindi": "Geri alındı", kapandi: "Kapandı", iptal: "İptal" };
function govHtml(g) {
  if (!g) return "";
  const f = g.findings, c = g.changes; const pct = (v) => (v == null ? "—" : "%" + v);
  return `<h2>Açık yönetimi ve kapatma süreleri (SLA)</h2>${kpis([[f.openTotal, "açık bulgu"], [f.overdue, "süresi geçen"], [f.closed, "dönemde kapanan"], [pct(f.slaPct), "süresinde kapanma (SLA uyumu)"], [f.mttrDays == null ? "—" : f.mttrDays + " gün", "ortalama kapatma süresi (MTTR)"], [f.falsePositive, "yanlış pozitif"]])}
<p class="muted">Açık bulguların yaşı: ${Object.entries(f.aging || {}).map(([k, v]) => esc(k) + " gün: " + v).join(" · ")}. Bir bulgu, iki ardışık temiz taramadan sonra kapanır; yeniden görülürse yeniden açılır.</p>
${f.accepted.length ? `<h3>Kabul edilen riskler</h3>${table(["Önem", "Bulgu", "Gerekçe", "Bitiş", "Kabul eden"], f.accepted.map((a) => [sevBadge(a.sev), esc(a.title), esc(a.reason), esc(fmtDate(a.until)), esc(a.owner || "—")]))}` : ""}
<h2>Değişiklik yönetimi</h2>${kpis([[c.total, "değişiklik talebi"], [pct(c.successPct), "başarılı değişiklik oranı"], [c.emergency, "acil değişiklik"], [c.pendingApproval, "onay bekleyen"]])}
${table(["No", "Başlık", "Tür / risk", "Onaylayan", "Durum", "Uygulama", "Gözden geçirme"], c.list.map((x) => [`<code>${esc(x.id)}</code>`, esc(x.title), esc(x.typeTr) + "<br><span class=muted>risk " + esc(x.risk) + "</span>", x.type === "standart" ? "<span class=muted>Önceden onaylı</span>" : esc(x.approver || "—") + (x.decision ? "<br><span class=muted>" + (x.decision === "onay" ? "onayladı" : "reddetti") + " · " + esc(fmtDate(x.decidedAt)) + "</span>" : x.postApprovalPending ? "<br><span class=bad>sonradan onay bekleniyor</span>" : ""), esc(STATUS_C[x.status] || x.status), esc(fmtDate(x.appliedAt)), esc(x.review || "—")]), "Bu dönemde değişiklik talebi yok.")}
<h2>Denetim kaydı bütünlüğü</h2><p class="muted">Her kayıt bir öncekinin SHA-256 özetini içerir; bir kayıt değiştirilir ya da silinirse zincir kırılır. Aşağıdaki zincir başı özeti bu raporla dışarıya sabitlenir: sonraki raporlarda aynı özetin zincirde bulunması, geçmişin değiştirilmediğini gösterir.</p>
${table(["Site", "Kayıt", "Doğrulama", "Zincir başı (SHA-256)"], g.audit.map((a) => [esc(a.site), a.count, a.ok ? "<span class=ok>Sağlam</span>" : `<span class=bad>Kırık (kayıt ${esc(a.brokenAt)})</span>`, `<code>${esc(a.head ? a.head.slice(0, 32) + "…" : "—")}</code>`]))}`;
}

export function renderRun(d) {
  const m = d.meta || {}; const mo = m.model;
  return page(d.title, `<header><div><div class="brand"><i>gitmapp</i> Ajan Merkezi</div><h1>${esc(d.title)}</h1><div class="muted">${esc(d.site.name)} · ${esc(d.site.url || "")}</div></div><div class="muted">Rapor no: ${esc(d.id)}<br>${esc(fmtDate(d.run.created))}</div></header>
<h2>Özet</h2>${kpis([[d.run.status === "bitti" ? "Bitti" : d.run.status, "durum"], [d.run.score ?? "—", "site puanı"], [Object.entries(m.findings || {}).filter(([k]) => k === "kritik" || k === "yuksek").reduce((a, [, n]) => a + n, 0), "kritik/yüksek bulgu"], [ms(m.durationMs), "toplam süre"], [mo ? num(mo.tokens?.total) : "—", "token"], [num(d.run.credits), "kredi"]])}
<h2>Ajan ve çalışma biçimi</h2>${table(["Alan", "Değer"], [["Ajan", `<b>${esc(m.agent?.name || d.agent)}</b> · ${esc(SVC[m.agent?.service] || "")} · v${esc(m.agent?.version ?? d.run.version)}`], ["Tetikleyici", d.run.trigger === "zamanlama" ? "Zamanlanmış görev" : "Elle başlatıldı"],
  ["Çalışma modu", "Salt okunur" + (m.agent?.allowWrite ? " · değişiklik önerisi (dal + yama) yazabilir" : " · yalnız bulgu ve öneri")], ["Araçlar", esc((m.agent?.tools || []).map((x) => T.tools[x]?.name || x).join(", "))], ["Beceriler", esc((m.agent?.skills || []).join(", ") || "—")],
  ["Başlangıç / bitiş", esc(fmtDate(m.startedAt)) + " → " + esc(fmtDate(m.finishedAt))]])}
<h2>Dil modeli</h2>${mo ? table(["Alan", "Değer"], [["Model", `<code>${esc(mo.model)}</code>`], ["Sağlayıcı", esc(mo.provider || "—")], ["Düzey / mod", esc(TIER_TR[mo.tier] || mo.tier) + " · " + esc(KIND_TR[m.agent?.kind] || m.agent?.kind || "")], ["Token (girdi / çıktı / toplam)", `${num(mo.tokens?.prompt)} / ${num(mo.tokens?.completion)} / ${num(mo.tokens?.total)}`], ["Yanıt sınırı", num(mo.maxTokens) + " token"], ["Model süresi", ms(mo.ms)], ["Kredi", num(mo.credits)],
  ["Modele gönderilen veri", `${esc(m.evidenceKb)} KB · ${esc((m.sent || []).join(", "))}`]]) : `<p class="muted">Bu çalıştırmada dil modeli kullanılmadı; rapor kural tabanlı üretildi.</p>`}
<h2>Yapılan işler</h2>${table(["Adım", "Durum", "Açıklama"], (d.run.steps || []).map((s) => [`<b>${esc(s.name)}</b>`, s.status === "tamam" ? "<span class=ok>Tamam</span>" : s.status === "atlandi" ? "Atlandı" : `<span class=bad>${esc(s.status)}</span>`, esc(s.summary || "")]))}
${m.connector ? `<h2>Sunucu bağlayıcısı</h2>${table(["Alan", "Değer"], [["Sunucu", esc(m.connector.host)], ["İşletim sistemi", esc(m.connector.os)], ["Bağlayıcı sürümü", esc(m.connector.version)], ["Kök klasör", `<code>${esc(m.connector.root)}</code>`], ["İzinler", `yazma ${m.connector.policy?.allow_write ? "açık" : "kapalı"} · push ${m.connector.policy?.allow_push ? "açık" : "kapalı"} · komut ${m.connector.policy?.allow_run ? "açık" : "kapalı"}`]])}` : ""}
<h2>Ajanın raporu</h2><pre>${esc(d.run.report || "")}</pre>${d.run.feedback ? `<div class="note">Kullanıcı değerlendirmesi: ${d.run.feedback === 1 ? "👍 işe yaradı" : "👎 geliştirilmeli"}${d.run.note ? " — " + esc(d.run.note) : ""}</div>` : ""}
${d.audit ? `<h2>Denetim kaydı</h2><p>${d.audit.ok ? "<span class=ok>Zincir sağlam</span>" : "<span class=bad>Zincir kırık</span>"} · ${d.audit.count} kayıt · zincir başı <code>${esc((d.audit.head || "—").slice(0, 32))}…</code></p>` : ""}
${METHOD}<footer>Bu rapor Gitmapp tarafından ${esc(d.owner)} hesabı için otomatik üretildi.</footer>`);
}

export function registerReports({ db, route, need, HttpErr, rid, mailTo, mailReady, siteUrl, apiBase, gov = () => null }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS reports(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, site_id TEXT, run_id TEXT, kind TEXT NOT NULL, title TEXT, period_from TEXT, period_to TEXT, data TEXT NOT NULL,
      token TEXT UNIQUE, expires TEXT, created TEXT DEFAULT (datetime('now')));
    CREATE INDEX IF NOT EXISTS reports_user ON reports(user_id, created);
    CREATE TABLE IF NOT EXISTS report_recipients(id TEXT PRIMARY KEY, user_id TEXT NOT NULL, site_id TEXT, name TEXT, email TEXT NOT NULL, role TEXT, freq TEXT DEFAULT 'haftalik',
      token TEXT UNIQUE NOT NULL, confirmed_at TEXT, last_sent TEXT, created TEXT DEFAULT (datetime('now')), UNIQUE(user_id, site_id, email));
    CREATE TABLE IF NOT EXISTS report_sends(id INTEGER PRIMARY KEY AUTOINCREMENT, report_id TEXT REFERENCES reports(id) ON DELETE CASCADE, recipient_id TEXT, email TEXT, mail_id INTEGER, reason TEXT, created TEXT DEFAULT (datetime('now')));
  `);
  const q = (s) => db.prepare(s);
  const has = (t) => !!q("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
  const userOf = (id) => q("SELECT id,email,name FROM users WHERE id=?").get(id);
  const viewUrl = (tok) => apiBase + "/api/reports/v/" + tok;

  // ---------- Veri toplama ----------
  function buildPeriod(userId, siteId, days) {
    const to = new Date(), from = new Date(Date.now() - days * 864e5); const F = sqlTime(from), Tt = sqlTime(to);
    const sites = q("SELECT * FROM core_sites WHERE user_id=?" + (siteId ? " AND id=?" : "") + " ORDER BY created").all(...[userId, siteId].filter(Boolean));
    const ids = sites.map((s) => s.id); const inIds = ids.map(() => "?").join(",") || "''";
    const name = Object.fromEntries(sites.map((s) => [s.id, s.name]));
    const siteRows = sites.map((s) => {
      const scans = q("SELECT kind,score,created,body FROM core_reports WHERE site_id=? AND kind IN ('scan','seo') AND created>=? ORDER BY created").all(s.id, F);
      const sec = scans.filter((r) => r.kind === "scan"), seo = scans.filter((r) => r.kind === "seo");
      const lastSec = q("SELECT body,created,score FROM core_reports WHERE site_id=? AND kind='scan' ORDER BY created DESC LIMIT 1").get(s.id);
      const ag = q("SELECT * FROM core_agents WHERE site_id=? AND revoked=0 ORDER BY created DESC").get(s.id); const info = ag ? jp(ag.info, {}) : null;
      return { id: s.id, name: s.name, url: s.url, repo: s.repo, method: (Core.methods.find((m) => m.id === s.method) || {}).name || s.method, verified: !!s.verified_at,
        security: sec.length ? { first: sec[0].score, last: sec.at(-1).score } : lastSec ? { first: null, last: lastSec.score } : null, seo: seo.length ? { first: seo[0].score, last: seo.at(-1).score } : null,
        lastScan: lastSec?.created || null, findings: lastSec ? jp(lastSec.body, {}).findings || [] : [],
        connector: info ? { host: info.host, version: info.agent, policy: info.policy, lastSeen: ag.last_seen } : null };
    });
    const order = Object.fromEntries(Core.SEV.map(([k], i) => [k, i]));
    const findings = siteRows.flatMap((s) => s.findings.filter((f) => f.sev !== "bilgi").map((f) => ({ ...f, site: s.name }))).sort((a, b) => order[a.sev] - order[b.sev]).slice(0, 60);
    const runRows = has("hub_runs") ? q(`SELECT r.*, a.name agent, a.service FROM hub_runs r JOIN hub_agents a ON a.id=r.agent_id WHERE a.user_id=? AND r.site_id IN (${inIds}) AND r.created>=? ORDER BY r.created DESC LIMIT 200`).all(userId, ...ids, F) : [];
    const runs = runRows.map((r) => { const m = jp(r.meta, {}); return { id: r.id, created: r.created, agent: r.agent, service: r.service, version: r.version, site: name[r.site_id], trigger: r.trigger, status: r.status, score: r.score, feedback: r.feedback, note: r.note,
      model: m.model?.model || null, provider: m.model?.provider || null, tokens: m.model?.tokens?.total || 0, credits: r.credits || 0, durationMs: m.durationMs ?? null, modelMs: m.model?.ms ?? null }; });
    const tasks = q(`SELECT t.*, u.email, u.name uname FROM core_tasks t LEFT JOIN users u ON u.id=t.user_id WHERE t.site_id IN (${inIds}) AND t.created>=? ORDER BY t.created DESC LIMIT 300`).all(...ids, F).map((t) => {
      const a = jp(t.args, {}); const write = !!Core.tasks[t.type]?.write;
      const detail = [a.branch && "dal " + a.branch, a.name && (t.type === "run" ? "komut " : "ad ") + a.name, a.path && "dosya " + a.path, a.content != null && size(Buffer.byteLength(String(a.content))) + " içerik", a.message && "“" + a.message + "”"].filter(Boolean).join(" · ") || "—";
      return { created: t.created, site: name[t.site_id], type: t.type, name: Core.tasks[t.type]?.name || t.type, write, detail, by: t.uname || t.email || "Ajan", ok: t.status === "bitti" ? !!t.ok : null, error: t.error };
    });
    // Dil modelleri: ajan çalıştırmaları + Core Agent analizleri
    const models = new Map(); const addModel = (model, provider, tokens, credits, msv, agent) => { if (!model) return; const k = model + "|" + (provider || ""); const m = models.get(k) || { model, provider, calls: 0, tokens: 0, credits: 0, msSum: 0, msN: 0, agents: new Set() }; m.calls++; m.tokens += tokens || 0; m.credits += credits || 0; if (msv != null) { m.msSum += msv; m.msN++; } if (agent) m.agents.add(agent); models.set(k, m); };
    for (const r of runs) addModel(r.model, r.provider, r.tokens, r.credits, r.modelMs, r.agent);
    for (const r of q(`SELECT body FROM core_reports WHERE site_id IN (${inIds}) AND kind='ai' AND created>=?`).all(...ids, F)) { const b = jp(r.body, {}); addModel(b.model, b.provider, b.tokens, b.cost, null, "Core Agent analizi"); }
    const agents = has("hub_agents") ? q(`SELECT DISTINCT a.* FROM hub_agents a WHERE a.user_id=? AND a.id IN (SELECT agent_id FROM hub_runs WHERE created>=? AND site_id IN (${inIds}))`).all(userId, F, ...ids).map((a) => { const c = jp(a.config, {}); return { name: a.name, service: a.service, version: a.version, tier: c.tier, kind: c.tier === "guclu" ? "build" : "plan", tools: c.tools || [], allowWrite: !!c.allowWrite }; }) : [];
    const critical = findings.filter((f) => f.sev === "kritik" || f.sev === "yuksek").length;
    const writes = tasks.filter((t) => t.write).length;
    const highlights = [critical && `${critical} kritik/yüksek önemde açık bulgu var; öncelikle bunlar giderilmeli.`, writes && `Dönem içinde sunucuda ${writes} değişiklik işlemi yapıldı (ayrıntılar denetim izinde).`,
      runs.some((r) => r.status === "hata") && `${runs.filter((r) => r.status === "hata").length} ajan çalıştırması hata verdi.`, ...siteRows.filter((s) => s.security?.first != null && s.security.last < s.security.first).map((s) => `${s.name} güvenlik puanı düştü (${s.security.first} → ${s.security.last}).`)].filter(Boolean);
    const G = gov(); const governance = G ? { findings: G.findingMetrics(ids, F), changes: G.changeMetrics(ids, F), audit: sites.map((s) => ({ site: s.name, ...G.verify(s.id) })) } : null;
    if (governance) {
      const gf = governance.findings, gc = governance.changes;
      if (gf.overdue) highlights.unshift(`${gf.overdue} açık bulgunun kapatma süresi (SLA) doldu.`);
      if (gc.pendingApproval) highlights.push(`${gc.pendingApproval} değişiklik onay bekliyor (acil değişikliklerin sonradan onayı dahil).`);
      for (const a of governance.audit.filter((a) => !a.ok)) highlights.unshift(`UYARI: ${a.site} denetim kaydı zinciri doğrulanamadı (kayıt ${a.brokenAt}). Kayıtlar değiştirilmiş olabilir.`);
    }
    return { kind: "donem", governance, scope: siteId ? sites[0]?.name || "Site" : "Tüm siteler (" + sites.length + ")", from: from.toISOString(), to: to.toISOString(), days,
      sites: siteRows.map(({ findings, ...s }) => s), findings, runs, tasks, agents, highlights,
      models: [...models.values()].map((m) => ({ model: m.model, provider: m.provider, calls: m.calls, tokens: m.tokens, credits: m.credits, avgMs: m.msN ? Math.round(m.msSum / m.msN) : null, agents: [...m.agents] })).sort((a, b) => b.calls - a.calls),
      totals: { sites: sites.length, runs: runs.length, tasks: tasks.length, writes, critical, tokens: runs.reduce((a, r) => a + (r.tokens || 0), 0), credits: runs.reduce((a, r) => a + (r.credits || 0), 0) } };
  }
  function buildRun(userId, runId) {
    need(has("hub_runs"), 404, "Çalıştırma bulunamadı");
    const r = q("SELECT r.*, a.name agent, a.user_id FROM hub_runs r JOIN hub_agents a ON a.id=r.agent_id WHERE r.id=?").get(runId); need(r && r.user_id === userId, 404, "Çalıştırma bulunamadı");
    const s = q("SELECT * FROM core_sites WHERE id=?").get(r.site_id) || { name: "Silinmiş site" };
    const G = gov();
    return { kind: "calistirma", audit: G && s.id ? G.verify(s.id) : null, agent: r.agent, site: { id: s.id, name: s.name, url: s.url }, meta: jp(r.meta, {}),
      run: { id: r.id, status: r.status, score: r.score, trigger: r.trigger, version: r.version, steps: jp(r.steps, []), report: r.report, credits: r.credits, feedback: r.feedback, note: r.note, created: r.created } };
  }
  function store(userId, data, { siteId = null, runId = null, title }) {
    const id = "R" + rid(9).toUpperCase(); const token = crypto.randomBytes(24).toString("base64url"); const u = userOf(userId);
    const full = { ...data, id, title, created: new Date().toISOString(), owner: u?.name || u?.email || "Gitmapp" };
    q("INSERT INTO reports(id,user_id,site_id,run_id,kind,title,period_from,period_to,data,token,expires) VALUES(?,?,?,?,?,?,?,?,?,?,datetime('now','+90 days'))").run(id, userId, siteId, runId, data.kind, title, data.from || null, data.to || null, JSON.stringify(full), token);
    return q("SELECT * FROM reports WHERE id=?").get(id);
  }
  const html = (r) => { const d = jp(r.data, {}); return d.kind === "calistirma" ? renderRun(d) : renderPeriod(d); };
  const pub = (r) => { const d = jp(r.data, {}); return { id: r.id, kind: r.kind, title: r.title, siteId: r.site_id, runId: r.run_id, from: r.period_from, to: r.period_to, created: r.created, expires: r.expires,
    url: viewUrl(r.token), totals: d.totals || null, status: d.run?.status || null, sends: q("SELECT email, reason, created FROM report_sends WHERE report_id=? ORDER BY id DESC").all(r.id) }; };
  const own = (user, id) => { need(user, 401, "Giriş yapın"); const r = q("SELECT * FROM reports WHERE id=?").get(id); need(r && r.user_id === user.id, 404, "Rapor bulunamadı"); return r; };
  const siteOk = (user, siteId) => { if (!siteId) return null; const s = q("SELECT id,name FROM core_sites WHERE id=? AND user_id=?").get(String(siteId), user.id); need(s, 404, "Site bulunamadı"); return s; };

  // ---------- Gönderim ----------
  function send(r, recipients, reason) {
    const d = jp(r.data, {}); const out = [];
    for (const x of recipients) {
      if (!x.confirmed_at) continue;
      const rows = d.kind === "calistirma"
        ? [["Ajan", d.agent], ["Site", d.site.name], ["Durum", d.run.status === "bitti" ? "Bitti" : d.run.status], ["Site puanı", String(d.run.score ?? "—")], ["Dil modeli", d.meta?.model?.model || "Kullanılmadı (kural tabanlı)"]]
        : [["Kapsam", d.scope], ["Ajan çalıştırması", String(d.totals.runs)], ["Sunucuda değişiklik", String(d.totals.writes)], ["Kritik/yüksek bulgu", String(d.totals.critical)], ["Dil modeli", d.models.map((m) => m.model).join(", ") || "Kullanılmadı"],
          ...(d.governance ? [["SLA uyumu / süresi geçen", (d.governance.findings.slaPct == null ? "—" : "%" + d.governance.findings.slaPct) + " / " + d.governance.findings.overdue], ...d.governance.audit.map((a) => ["Denetim zinciri · " + a.site, (a.ok ? "sağlam" : "KIRIK") + (a.head ? " · " + a.head.slice(0, 16) : "")])] : [])];
      const mid = mailTo(x.email, "rapor", { title: r.title, subject: "Gitmapp raporu: " + r.title, intro: `Merhaba${x.name ? " " + x.name : ""}, ${x.role ? x.role + " olarak " : ""}size tanımlanan rapor hazır.${d.highlights?.length ? " " + d.highlights[0] : ""}`,
        rows, button: "Raporun tamamını aç", url: viewUrl(r.token), foot: `Bu e-postayı “${FREQ[x.freq] || x.freq}” tercihiyle aldınız. Almak istemiyorsanız: ${apiBase}/api/reports/unsub/${x.token}` });
      q("INSERT INTO report_sends(report_id,recipient_id,email,mail_id,reason) VALUES(?,?,?,?,?)").run(r.id, x.id, x.email, mid, reason);
      q("UPDATE report_recipients SET last_sent=datetime('now') WHERE id=?").run(x.id); out.push(x.email);
    }
    return out;
  }
  const recipientsFor = (userId, siteId) => q("SELECT * FROM report_recipients WHERE user_id=? AND confirmed_at IS NOT NULL AND (site_id IS NULL" + (siteId ? " OR site_id=?" : "") + ")").all(...[userId, siteId].filter(Boolean));

  // ---------- Uç noktalar: raporlar ----------
  route("GET", "/api/reports", ({ user }) => { need(user, 401, "Giriş yapın"); return { reports: q("SELECT * FROM reports WHERE user_id=? ORDER BY created DESC LIMIT 60").all(user.id).map(pub), mail: mailReady(), freq: FREQ, roles: ROLES }; });
  route("POST", "/api/reports", ({ user, body }) => {
    need(user, 401, "Giriş yapın"); const s = siteOk(user, body.siteId); const days = [7, 30, 90].includes(+body.days) ? +body.days : 30;
    const r = store(user.id, buildPeriod(user.id, s?.id, days), { siteId: s?.id, title: (s ? s.name : "Tüm siteler") + " · son " + days + " gün raporu" });
    return { report: pub(r) };
  });
  route("POST", "/api/reports/run/:id", ({ user, params }) => { need(user, 401, "Giriş yapın"); const d = buildRun(user.id, params.id); const r = store(user.id, d, { siteId: d.site.id, runId: params.id, title: d.agent + " · " + d.site.name + " çalıştırma raporu" }); return { report: pub(r) }; });
  route("POST", "/api/reports/:id/send", ({ user, params, body }) => {
    const r = own(user, params.id); need(mailReady(), 503, "E-posta gönderimi yapılandırılmadı (Yönetim › E-posta)");
    const ids = (Array.isArray(body.recipients) ? body.recipients : []).map(String);
    const list = q("SELECT * FROM report_recipients WHERE user_id=? AND confirmed_at IS NOT NULL").all(user.id).filter((x) => ids.includes(x.id) && (!x.site_id || !r.site_id || x.site_id === r.site_id));
    need(list.length, 400, "Onaylı yetkili seçin"); return { sent: send(r, list, "elle") };
  });
  const view = ({ res, params }) => {
    const r = q("SELECT * FROM reports WHERE token=? AND expires>datetime('now')").get(String(params.token || ""));
    res.writeHead(r ? 200 : 404, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:", "X-Robots-Tag": "noindex", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" });
    res.end(r ? html(r) : page("Rapor bulunamadı", "<h1>Rapor bulunamadı</h1><p class=muted>Bağlantının süresi dolmuş ya da rapor silinmiş olabilir.</p>")); return null;
  };
  route("GET", "/api/reports/v/:token", view);

  // ---------- Yetkililer (çift onay) ----------
  const pubRec = (x) => ({ id: x.id, siteId: x.site_id, site: x.site_id ? q("SELECT name FROM core_sites WHERE id=?").get(x.site_id)?.name || "Silinmiş site" : "Tüm siteler", name: x.name, email: x.email, role: x.role, freq: x.freq, confirmed: !!x.confirmed_at, lastSent: x.last_sent, created: x.created });
  const confirmMail = (x, user) => mailTo(x.email, "rapor-onay", { title: "Rapor aboneliğini onaylayın", subject: "Gitmapp: " + (user.name || user.email) + " size rapor göndermek istiyor",
    intro: `${user.name || user.email}, sizi ${x.site_id ? "“" + (q("SELECT name FROM core_sites WHERE id=?").get(x.site_id)?.name || "") + "” sitesi" : "tüm siteleri"} için ${x.role ? "“" + x.role + "” olarak " : ""}rapor alıcısı ekledi (${FREQ[x.freq]}). Onaylamazsanız size rapor gönderilmez.`,
    button: "Onaylıyorum", url: apiBase + "/api/reports/confirm/" + x.token, foot: "Bu isteği siz beklemiyorsanız e-postayı yok sayın; adresiniz onaysız kalır ve rapor gönderilmez." });
  route("GET", "/api/reports/recipients", ({ user }) => { need(user, 401, "Giriş yapın"); return { recipients: q("SELECT * FROM report_recipients WHERE user_id=? ORDER BY created").all(user.id).map(pubRec), mail: mailReady() }; });
  route("POST", "/api/reports/recipients", ({ user, body }) => {
    need(user, 401, "Giriş yapın"); const email = clip(body.email, 200).trim().toLowerCase(); need(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email), 400, "E-posta geçersiz");
    const s = siteOk(user, body.siteId); const freq = FREQ[body.freq] ? body.freq : "haftalik";
    need(q("SELECT COUNT(*) n FROM report_recipients WHERE user_id=?").get(user.id).n < 30, 400, "En fazla 30 yetkili eklenebilir");
    need(!q("SELECT 1 FROM report_recipients WHERE user_id=? AND email=? AND IFNULL(site_id,'')=?").get(user.id, email, s?.id || ""), 409, "Bu yetkili zaten ekli");
    const id = rid(); const own = email === String(user.email || "").toLowerCase() && !!user.email_verified;
    q("INSERT INTO report_recipients(id,user_id,site_id,name,email,role,freq,token,confirmed_at) VALUES(?,?,?,?,?,?,?,?,?)").run(id, user.id, s?.id || null, clip(body.name, 80).trim() || null, email, ROLES.includes(body.role) ? body.role : null, freq, crypto.randomBytes(24).toString("base64url"), own ? new Date().toISOString() : null);
    const x = q("SELECT * FROM report_recipients WHERE id=?").get(id); if (!own) confirmMail(x, user);
    return { recipient: pubRec(x), confirmSent: !own };
  });
  route("POST", "/api/reports/recipients/:id/resend", ({ user, params }) => { need(user, 401, "Giriş yapın"); const x = q("SELECT * FROM report_recipients WHERE id=? AND user_id=?").get(params.id, user.id); need(x, 404, "Yetkili bulunamadı"); need(!x.confirmed_at, 400, "Zaten onaylı"); confirmMail(x, user); return { ok: true }; });
  route("PATCH", "/api/reports/recipients/:id", ({ user, params, body }) => { need(user, 401, "Giriş yapın"); const x = q("SELECT * FROM report_recipients WHERE id=? AND user_id=?").get(params.id, user.id); need(x, 404, "Yetkili bulunamadı");
    q("UPDATE report_recipients SET freq=?, role=? WHERE id=?").run(FREQ[body.freq] ? body.freq : x.freq, ROLES.includes(body.role) ? body.role : x.role, x.id); return { recipient: pubRec(q("SELECT * FROM report_recipients WHERE id=?").get(x.id)) }; });
  route("DELETE", "/api/reports/recipients/:id", ({ user, params }) => { need(user, 401, "Giriş yapın"); q("DELETE FROM report_recipients WHERE id=? AND user_id=?").run(params.id, user.id); return { ok: true }; });
  const notice = (res, title, text) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'", "X-Robots-Tag": "noindex" }); res.end(page(title, `<h1>${esc(title)}</h1><p>${esc(text)}</p>`)); return null; };
  route("GET", "/api/reports/confirm/:token", ({ res, params }) => { const x = q("SELECT * FROM report_recipients WHERE token=?").get(String(params.token)); if (!x) return notice(res, "Bağlantı geçersiz", "Bu onay bağlantısı geçersiz ya da abonelik kaldırılmış.");
    if (!x.confirmed_at) q("UPDATE report_recipients SET confirmed_at=datetime('now') WHERE id=?").run(x.id); return notice(res, "Onaylandı", "Teşekkürler. Bundan sonra raporlar " + x.email + " adresine gönderilecek (" + (FREQ[x.freq] || x.freq) + "). Her e-postada çıkış bağlantısı bulunur."); });
  route("GET", "/api/reports/unsub/:token", ({ res, params }) => { const x = q("SELECT * FROM report_recipients WHERE token=?").get(String(params.token)); if (x) q("DELETE FROM report_recipients WHERE id=?").run(x.id); return notice(res, "Abonelik kaldırıldı", "Bu adrese artık rapor gönderilmeyecek."); });

  // ---------- Model kullanımı ve teknik kayıt ----------
  route("GET", "/api/reports/usage", ({ user, url }) => {
    need(user, 401, "Giriş yapın"); const days = [7, 30, 90].includes(+url.searchParams.get("days")) ? +url.searchParams.get("days") : 30;
    const d = buildPeriod(user.id, null, days);
    return { days, models: d.models, agents: d.agents, totals: d.totals, runs: d.runs.slice(0, 50), interventions: d.tasks.filter((t) => t.write).slice(0, 50) };
  });

  // Genel kimlikli rotalar en sonda: /usage ve /recipients önce eşleşsin
  route("GET", "/api/reports/:id", ({ user, params }) => { const r = own(user, params.id); return { report: pub(r), html: html(r), data: jp(r.data, {}) }; });
  route("DELETE", "/api/reports/:id", ({ user, params }) => { const r = own(user, params.id); q("DELETE FROM reports WHERE id=?").run(r.id); return { ok: true }; });

  // ---------- Otomatik gönderim ----------
  // Ajan çalıştırması bitince: "her" tercihli yetkililere her zaman, "kritik" tercihlilere yalnız kritik/yüksek bulgu ya da hata varsa
  function onRunDone(runId) {
    const r = has("hub_runs") && q("SELECT r.*, a.user_id FROM hub_runs r JOIN hub_agents a ON a.id=r.agent_id WHERE r.id=?").get(runId); if (!r) return;
    const m = jp(r.meta, {}); const crit = (m.findings?.kritik || 0) + (m.findings?.yuksek || 0) > 0 || r.status === "hata";
    const list = recipientsFor(r.user_id, r.site_id).filter((x) => x.freq === "her" || (x.freq === "kritik" && crit)); if (!list.length || !mailReady()) return;
    const d = buildRun(r.user_id, runId); const rep = store(r.user_id, d, { siteId: r.site_id, runId, title: d.agent + " · " + d.site.name + " çalıştırma raporu" });
    send(rep, list, crit ? "kritik" : "her");
  }
  function tick() {
    if (!mailReady()) return;
    for (const [freq, days] of [["haftalik", 7], ["aylik", 30]]) {
      const due = q(`SELECT * FROM report_recipients WHERE freq=? AND confirmed_at IS NOT NULL AND (last_sent IS NULL OR last_sent < datetime('now','-${days} days')) LIMIT 30`).all(freq);
      const groups = new Map(); for (const x of due) { const k = x.user_id + "|" + (x.site_id || ""); groups.set(k, [...(groups.get(k) || []), x]); }
      for (const [k, list] of groups) { const [uid, sid] = k.split("|"); try { const d = buildPeriod(uid, sid || null, days); const name = sid ? d.scope : "Tüm siteler";
        const rep = store(uid, d, { siteId: sid || null, title: name + " · " + (freq === "haftalik" ? "haftalık" : "aylık") + " rapor" }); send(rep, list, freq); } catch (e) { console.warn("rapor zamanlayıcı:", e.message); } }
    }
  }
  const timer = setInterval(tick, +process.env.REPORT_TICK_MS || 3600_000); timer.unref();
  q("DELETE FROM reports WHERE expires < datetime('now','-30 days')").run();
  return { onRunDone, tick, buildPeriod, buildRun, close: () => clearInterval(timer) };
}
