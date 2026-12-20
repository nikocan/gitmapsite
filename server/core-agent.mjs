// v6.3 Core agent: sistemi düzenli tarar, bulgu üretir, güvenli işleri kendisi yapar, para/kullanıcı/yayın
// işlerini yöneticinin onayına sunar ve yöneticinin kararlarından öğrenir. Her adım karar kaydına yazılır.
//
// Yetki modeli (yönetici seçimi: “onaylı yönetim”):
//   safe     → otomatik yapılabilir (ayardan kapatılabilir); örn. hatalı e-postaları yeniden kuyruğa almak
//   approval → yalnız yönetici “Uygula” derse yapılır; örn. başarısız sosyal medya gönderisini yeniden göndermek
//   link     → ajan bir şey yapmaz, ilgili sayfayı açar (havale onayı, sipariş inceleme gibi insan kararı gereken işler)
//
// Öğrenme:
//   - Her kuralın bir ağırlığı vardır (0–3, başlangıç 1). Uygula/çözüldü ağırlığı artırır; “şimdi değil” ve
//     “yanlış alarm” azaltır. Sıralama seviye × ağırlıkla yapılır; ağırlığı düşen kuralın bulguları “bilgi”ye iner.
//   - Aynı kural üç kez yanlış alarm alır ve ağırlığı 0,25'in altına inerse susturulur (panelden geri açılır).
//   - Yanlış alarm denen bulgu 30 gün, “şimdi değil” denen bulgu 3 gün yeniden açılmaz.
//   - Otomatik iş sonrası aynı sorun iki kez geri gelirse o kuralın otomatiği kapanır, onaya döner.
//   - Yöneticinin karar notları “ders” olarak saklanır ve aynı kuralın sonraki bulgularında gösterilir.
import crypto from "node:crypto";
import { readFileSync } from "node:fs";
import { uxReport } from "./ux.mjs";

const LEVEL = { yuksek: 3, orta: 2, bilgi: 1 };
const clampW = (w) => Math.max(0, Math.min(3, Math.round(w * 100) / 100));
const hash = (s) => crypto.createHash("sha1").update(String(s)).digest("hex").slice(0, 10);

// Kurallar: check(ctx) → [{ key, title, detail, level?, action?, data? }]
export const RULES = {
  akis_health: {
    area: "Sistem", watch: "Otomasyon motorunun (Git8) veritabanı tetikleyicileri kurulu mu? Eksikse yeni sipariş, ödeme ve kayıt olayları otomasyonlara ulaşmaz.", source: "Git8 kurulum kontrolü",
    name: "Git8 tetikleyicileri", level: "yuksek", risk: "link",
    check: ({ automations }) => {
      const missing = automations?.missingTriggers() || [];
      if (!missing.length) return [];
      return [{ key: "akis_health", title: "Git8 tetikleyicileri eksik",
        detail: "API kurulumunu kontrol et. Eksik veritabanı tetikleyicileri: " + missing.join(", "),
        action: { kind: "link", view: "otomasyon", label: "Git8’i aç" } }];
    },
  },
  mail_failed: {
    area: "E-posta", watch: "Son 7 günde 4 denemede de gönderilemeyen e-postalar. Güvenli iş: ajan bunları kendisi yeniden kuyruğa alabilir.", source: "E-posta gönderim kaydı",
    name: "Gönderilemeyen e-postalar", level: "orta", risk: "safe",
    check: ({ q }) => {
      const rows = q("SELECT id FROM mail_log WHERE status='hata' AND body IS NOT NULL AND created>=datetime('now','-7 days') ORDER BY id LIMIT 200").all();
      if (!rows.length) return [];
      return [{ key: "mail_failed", title: `${rows.length} e-posta gönderilemedi`, detail: "Dört denemede gönderilemeyen e-postalar var. Yeniden kuyruğa alınabilir; sorun sürerse E-posta gönderimi ayarlarını kontrol et.", action: { kind: "do", op: "mail_retry", label: "Yeniden kuyruğa al", view: "eposta" }, data: { ids: rows.map((r) => r.id) } }];
    },
  },
  mail_unconfigured: {
    area: "E-posta", watch: "E-posta gönderimi ayarlı değilken kuyrukta bekleyen e-posta var mı? Doğrulama, şifre sıfırlama ve sipariş e-postaları gitmez.", source: "E-posta ayarları ve kuyruk",
    name: "E-posta gönderimi kapalı", level: "yuksek", risk: "link",
    check: ({ q, mailReady }) => {
      if (mailReady) return [];
      const n = q("SELECT COUNT(*) n FROM mail_log WHERE status='bekliyor'").get().n;
      if (!n) return [];
      return [{ key: "mail_unconfigured", title: `E-posta gönderimi ayarlı değil, ${n} e-posta bekliyor`, detail: "Doğrulama, şifre sıfırlama ve sipariş e-postaları kullanıcılara ulaşmıyor.", action: { kind: "link", view: "eposta", label: "E-posta ayarlarını aç" } }];
    },
  },
  orders_waiting: {
    area: "Sipariş", watch: "“Yeni talep” durumunda 24 saatten uzun süredir yanıtlanmamış siparişler.", source: "Siparişler",
    name: "Yanıt bekleyen siparişler", level: "yuksek", risk: "link",
    check: ({ q }) => {
      const rows = q("SELECT id FROM orders WHERE status='Yeni talep' AND created<=datetime('now','-1 day') ORDER BY created").all();
      if (!rows.length) return [];
      return [{ key: "orders_waiting", title: `${rows.length} sipariş 24 saattir yanıt bekliyor`, detail: `İlk yanıt gecikirse müşteri kaybı artar. En eski: ${rows[0].id}.`, action: { kind: "link", view: "siparisler", label: "Siparişleri aç" }, data: { ids: rows.map((r) => r.id) } }];
    },
  },
  payments_notified: {
    area: "Para", watch: "Kullanıcının “ödedim” dediği, henüz onaylanmamış havaleler. Para işi: ajan onaylamaz, yalnız sayfayı açar.", source: "Kredi ve ödemeler",
    name: "Onay bekleyen havaleler", level: "yuksek", risk: "link",
    check: ({ q }) => {
      let rows = [];
      try { rows = q("SELECT id, amount FROM payments WHERE status='pending' AND notified IS NOT NULL ORDER BY notified").all(); } catch { return []; }
      if (!rows.length) return [];
      return [{ key: "payments_notified", title: `${rows.length} havale bildirildi, onayını bekliyor`, detail: "Kullanıcı ödeme yaptığını bildirdi; banka hesabını kontrol edip Kredi ve ödemeler sayfasından onayla. Para işi olduğu için ajan bunu kendisi onaylamaz.", action: { kind: "link", view: "odemeler", label: "Ödemeleri aç" } }];
    },
  },
  creator_failed: {
    area: "Paylaşım", watch: "Son 3 günde Kreatör Stüdyosu’nda gönderilemeyen sosyal medya paylaşımları. Kullanıcı adına paylaşım olduğu için onayın gerekir.", source: "Kreatör Stüdyosu paylaşımları",
    name: "Gönderilemeyen paylaşımlar", level: "orta", risk: "approval",
    check: ({ q }) => {
      const rows = q("SELECT id FROM creator_posts WHERE status='hata' AND updated>=datetime('now','-3 days')").all();
      if (!rows.length) return [];
      return [{ key: "creator_failed", title: `${rows.length} sosyal medya paylaşımı gönderilemedi`, detail: "Kreatör Stüdyosu'nda zamanlanan paylaşımlar otomasyona iletilemedi. Yeniden göndermek kullanıcı adına paylaşım yapar, bu yüzden onayın gerekir.", action: { kind: "do", op: "creator_retry", label: "Yeniden gönder" }, data: { ids: rows.map((r) => r.id) } }];
    },
  },
  ai_failures: {
    area: "Yapay zekâ", watch: "Son 24 saatte üretim işlerinin en az %30’u (ve en az 3 iş) başarısızsa uyarır; %60’ı geçerse yüksek önceliğe çıkar.", source: "Yapay zekâ iş kayıtları",
    name: "Yapay zekâ işlerinde hata artışı", level: "orta", risk: "link",
    check: ({ q }) => {
      const since = Date.now() - 864e5;
      const r = q("SELECT COUNT(*) n, SUM(status IN ('failed','error','hata')) bad FROM ai_jobs WHERE created>=?").get(since);
      if (!r || r.bad < 3 || r.bad / r.n < 0.3) return [];
      return [{ key: "ai_failures", title: `Son 24 saatte yapay zekâ işlerinin %${Math.round((r.bad / r.n) * 100)}'i başarısız`, detail: `${r.n} işten ${r.bad} tanesi tamamlanamadı. Sağlayıcı anahtarını, kotayı ve yedek sağlayıcıyı kontrol et.`, level: r.bad / r.n >= 0.6 ? "yuksek" : "orta", action: { kind: "link", view: "yapay-zeka", label: "Sağlayıcıları aç" } }];
    },
  },
  ai_balance: {
    area: "Yapay zekâ", watch: "Yapay zekâ sağlayıcılarının (ana sağlayıcı, OpenAI, OpenRouter …) son 6 saatte verdiği bakiye ve anahtar hataları (401, 402) ile OpenRouter hesap bakiyesi. Bakiye bitmeden uyarır; kullanıcı “Başarısız adım” görmeden yüklemen için.", source: "Sağlayıcı yanıtları ve OpenRouter bakiyesi (30 dakikada bir)",
    name: "Yapay zekâ sağlayıcı bakiyesi", level: "yuksek", risk: "link",
    check: ({ aiHealth }) => {
      const h = aiHealth?.() || {}; const out = [];
      const fix = { kind: "link", view: "yapay-zeka", label: "Yapay zekâ ayarlarını aç" };
      for (const f of h.fails || []) out.push({ key: "ai_balance:" + f.id, level: f.primary ? "yuksek" : "orta",
        title: f.name + (f.status === 401 ? " anahtarı reddedildi (401)" : " bakiyesi bitti (402)"),
        detail: `${f.name} son isteklerde ${f.status} döndürdü${f.why ? ": " + f.why : ""}. ${f.primary ? "Ana sağlayıcı olduğu için istekler yedeklere gidiyor; yedekler de biterse kullanıcı hata görür." : "İstekler şimdilik diğer sağlayıcılara gidiyor."} ${f.status === 401 ? "Anahtarı Yönetim › Yapay zekâ'dan yenile." : "Sağlayıcı panelinden bakiye yükle ya da otomatik yüklemeyi aç."}`,
        action: fix, data: { provider: f.id, status: f.status } });
      for (const b of h.balances || []) {
        if (b.balance == null || b.balance >= b.warn) continue;
        const left = "$" + b.balance.toFixed(2);
        out.push({ key: "ai_balance:low:" + b.id, level: b.balance <= 0.05 ? "yuksek" : "orta",
          title: b.balance <= 0.05 ? b.name + " bakiyesi bitti" : b.name + " bakiyesi azaldı: " + left,
          detail: `${b.name} hesabında ${left} kaldı (uyarı eşiği $${b.warn}). Bitmeden yükle; ${b.primary ? "ana sağlayıcı bu olduğu için bitince tüm istekler yedeklere düşer." : "bitince bu sağlayıcıya giden istekler yedeklere düşer."}${b.note ? " " + b.note : ""}`,
          action: fix, data: { provider: b.id, balance: b.balance } });
      }
      return out;
    },
  },
  model_truth: {
    area: "Yapay zekâ", watch: "Son 24 saatte kullanıcıların seçtiği model ile isteği gerçekte yanıtlayan model aynı mı? En az 5 istekten %20'si başka modele düştüyse uyarır; %50'yi geçerse yüksek önceliğe çıkar. Kullanıcı seçtiği modelin parasını öder, farklı modelin yanıt vermesi güveni sarsar.", source: "Kullanım kayıtları (seçilen ve yanıtlayan model)",
    name: "Seçilen model gerçekten yanıt veriyor mu", level: "orta", risk: "link",
    check: ({ q }) => {
      let rows = []; try { rows = q("SELECT requested, model, served FROM usage WHERE requested IS NOT NULL AND created>=datetime('now','-1 day')").all(); } catch { return []; }
      const n = (x) => String(x || "").toLowerCase().replace(/^.*\//, "").replace(/[^a-z0-9]/g, "");
      const off = rows.filter((r) => n(r.requested) !== n(r.model));
      if (rows.length < 5 || off.length / rows.length < 0.2) return [];
      const pairs = {}; for (const r of off) { const k = r.requested.replace(/^.*\//, "") + " → " + String(r.model).replace(/^.*\//, ""); pairs[k] = (pairs[k] || 0) + 1; }
      const top = Object.entries(pairs).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} (${v})`).join(", ");
      const pct = Math.round((off.length / rows.length) * 100);
      return [{ key: "model_truth", level: pct >= 50 ? "yuksek" : "orta", title: `Son 24 saatte seçilen modelin yerine %${pct} başka model yanıt verdi`,
        detail: `${rows.length} istekten ${off.length} tanesinde kullanıcının seçtiği model yanıt vermedi; yedek zincir başka modele geçti. En sık: ${top}. Seçilen modelin sağlayıcısında bakiye, kota ya da model adı sorunu olabilir; Yapay zekâ ayarlarından modeli test et.`,
        action: { kind: "link", view: "yapay-zeka", label: "Yapay zekâ ayarlarını aç" }, data: { total: rows.length, off: off.length } }];
    },
  },
  cost_spike: {
    area: "Maliyet", watch: "Bu haftaki API maliyeti önceki 3 haftanın ortalamasının 2 katını (ve 1 doları) geçti mi?", source: "API maliyet kayıtları",
    name: "API maliyetinde sıçrama", level: "orta", risk: "link",
    check: ({ q }) => {
      const w = q("SELECT COALESCE(SUM(cost),0) c FROM cost_events WHERE created>=datetime('now','-7 days')").get().c;
      const prev = q("SELECT COALESCE(SUM(cost),0) c FROM cost_events WHERE created>=datetime('now','-28 days') AND created<datetime('now','-7 days')").get().c / 3;
      if (w < 1 || w < prev * 2) return [];
      return [{ key: "cost_spike:" + new Date().toISOString().slice(0, 10), title: `Bu haftaki API maliyeti $${w.toFixed(2)}, önceki haftaların ${prev ? (w / prev).toFixed(1) + " katı" : "üstünde"}`, detail: "Hangi modelin ve işin arttığını API maliyetleri sayfasında gör; gerekirse hızlı modele geçir ya da kredi fiyatını güncelle.", action: { kind: "link", view: "maliyetler", label: "Maliyetleri aç" } }];
    },
  },
  signup_unverified: {
    area: "Kullanıcı", watch: "Son 7 günde kaydolan en az 5 kişiden e-postasını doğrulayanlar %30’un altında mı?", source: "Kullanıcı kayıtları",
    name: "Doğrulanmayan yeni hesaplar", level: "orta", risk: "link",
    check: ({ q }) => {
      const r = q("SELECT COUNT(*) n, SUM(email_verified=1) ok FROM users WHERE created>=datetime('now','-7 days') AND created<=datetime('now','-1 day') AND pass IS NOT NULL").get();
      if (!r || r.n < 5 || r.ok / r.n >= 0.3) return [];
      return [{ key: "signup_unverified", title: `Son 7 günde kaydolanların yalnız %${Math.round((r.ok / r.n) * 100)}'i e-postasını doğruladı`, detail: "Doğrulama e-postaları spam klasörüne düşüyor ya da hiç ulaşmıyor olabilir. Gönderim kaydına ve SPF/DKIM ayarlarına bak.", action: { kind: "link", view: "eposta", label: "E-posta gönderimini aç" } }];
    },
  },
  ux: {
    area: "Ürün ve UX", watch: "Son 7 günün kullanım sinyalleri: 5 saniyede terk edilen sayfalar, yarıda bırakılan turlar, çok açıklama istenen düğmeler, tarayıcı hataları.", source: "Kullanım ve UX",
    name: "Kullanım ve UX sinyalleri", level: "orta", risk: "link",
    check: ({ db }) => {
      let rep; try { rep = uxReport(db, 7); } catch { return []; }
      return rep.insights.filter((i) => !/geri bildirimi var/.test(i.text)).map((i) => ({ key: "ux:" + hash(i.text.replace(/\d+/g, "#")), title: i.text.split(/[.;] /)[0], detail: i.text, level: i.level, action: { kind: "link", view: "ux", label: "Kullanım ve UX'i aç" } }));
    },
  },
  feedback: {
    area: "Ürün ve UX", watch: "Son 2 günde kullanıcılardan gelen geri bildirimler.", source: "Kullanıcı geri bildirimleri",
    name: "Yeni kullanıcı geri bildirimleri", level: "bilgi", risk: "link",
    check: ({ q }) => {
      const n = q("SELECT COUNT(*) n FROM events WHERE type='feedback' AND created>=datetime('now','-2 days')").get().n;
      return n ? [{ key: "feedback:" + new Date().toISOString().slice(0, 10), title: `${n} yeni kullanıcı geri bildirimi`, detail: "Son iki günde gelen geri bildirimleri oku; tekrar edenler ürün yol haritasına girmeli.", action: { kind: "link", view: "ux", label: "Geri bildirimleri aç" } }] : [];
    },
  },
  fleet_offline: {
    area: "Sistem", watch: "Ajan filosundaki sunuculardan sinyal gönderme aralığının 3 katından uzun süredir haber alınamayanlar.", source: "Ajan filosu",
    name: "Sinyal göndermeyen ajanlar", level: "yuksek", risk: "link",
    check: ({ q }) => {
      let rows = []; try { rows = q("SELECT name, last_seen FROM fleet_agents WHERE revoked=0 AND id!='yerel' AND last_seen IS NOT NULL AND (julianday('now')-julianday(last_seen))*86400 > MAX(COALESCE(interval_s,120)*3,90)").all(); } catch { return []; }
      if (!rows.length) return [];
      return [{ key: "fleet_offline", title: `${rows.length} ajan sinyal göndermiyor`, detail: `Haber alınamayan: ${rows.map((r) => r.name).join(", ")}. Sunucu kapanmış, ağ kesilmiş ya da ajanın anahtarı değişmiş olabilir.`, action: { kind: "link", view: "filo", label: "Ajan filosunu aç" } }];
    },
  },
  contract_renewal: {
    area: "Müşteri", watch: "Müşteri portföyündeki aktif sözleşmelerden 30 gün içinde bitecek olanlar.", source: "Müşteri portföyü",
    name: "Yenilenecek sözleşmeler", level: "orta", risk: "link",
    check: ({ q }) => {
      let rows = []; try { rows = q("SELECT c.company, k.title, k.end FROM portfolio_contracts k JOIN portfolio_customers c ON c.id=k.customer_id WHERE k.status='aktif' AND k.end IS NOT NULL AND k.end<=date('now','+30 days') ORDER BY k.end").all(); } catch { return []; }
      if (!rows.length) return [];
      return [{ key: "contract_renewal:" + rows.map((r) => r.company + r.end).join("|").slice(0, 120), title: `${rows.length} sözleşme 30 gün içinde bitiyor`, detail: rows.slice(0, 5).map((r) => `${r.company} · ${r.title} · ${r.end}`).join("; ") + ". Yenileme teklifini zamanında gönder.", action: { kind: "link", view: "portfoy", label: "Portföyü aç" } }];
    },
  },
  compliance_reports: {
    area: "Uyumluluk",
    watch: "Kullanıcıların gönderdiği zararlı yapay zekâ, telif, gizlilik veya mağaza kötüye kullanım bildirimleri. İnsan incelemesi gerektirir.",
    source: "İçerik ve yasal bildirim kayıtları",
    name: "Açık içerik ve yasal bildirimler",
    level: "yuksek",
    risk: "link",
    check: ({ q }) => {
      let rows = [];
      try { rows = q("SELECT id, category FROM compliance_reports WHERE status='acik' ORDER BY created").all(); } catch { return []; }
      if (!rows.length) return [];
      return [{
        key: "compliance_reports",
        title: `${rows.length} içerik/yasal bildirim inceleme bekliyor`,
        detail: `Açık bildirimler Yönetim merkezi › İçerik ve Yasal Bildirimler bölümünden incelenip karara bağlanmalıdır. İlk kayıt: ${rows[0].id}.`,
        action: { kind: "link", view: "yonetim", label: "Bildirimleri incele" },
        data: { count: rows.length, firstId: rows[0].id },
      }];
    },
  },
  denetim: { name: "Arayüz denetimi (dış kaynak)", area: "Sistem", watch: "Otomatik arayüz denetiminin (5 cihazda ekran taraması) gönderdiği sorunlar: taşan, kesilen ya da üstü kapanan öğeler.", source: "Arayüz denetimi raporu", level: "orta", risk: "link", check: () => [] },
};

export function registerCoreAgent({ db, route, need, automations, mailReady = () => false, aiHealth = () => null, now = () => new Date() }) {
  db.exec(`CREATE TABLE IF NOT EXISTS core_findings(id INTEGER PRIMARY KEY AUTOINCREMENT, rule TEXT NOT NULL, key TEXT UNIQUE NOT NULL, level TEXT, title TEXT, detail TEXT, action TEXT, data TEXT, status TEXT DEFAULT 'acik', seen INTEGER DEFAULT 1, autos INTEGER DEFAULT 0, snooze_until TEXT, note TEXT, created TEXT DEFAULT (datetime('now')), updated TEXT DEFAULT (datetime('now')), closed TEXT);
    CREATE TABLE IF NOT EXISTS core_rules(rule TEXT PRIMARY KEY, weight REAL DEFAULT 1, applied INTEGER DEFAULT 0, done INTEGER DEFAULT 0, dismissed INTEGER DEFAULT 0, false_alarms INTEGER DEFAULT 0, muted INTEGER DEFAULT 0, auto INTEGER DEFAULT 1, updated TEXT DEFAULT (datetime('now')));
    CREATE TABLE IF NOT EXISTS core_log(id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT DEFAULT (datetime('now')), kind TEXT, rule TEXT, finding_id INTEGER, text TEXT);
    CREATE TABLE IF NOT EXISTS core_lessons(id INTEGER PRIMARY KEY AUTOINCREMENT, rule TEXT, text TEXT NOT NULL, finding_id INTEGER, created TEXT DEFAULT (datetime('now')));`);
  const q = (sql) => db.prepare(sql);
  const log = (kind, text, rule = null, fid = null) => q("INSERT INTO core_log(kind,rule,finding_id,text) VALUES(?,?,?,?)").run(kind, rule, fid, String(text).slice(0, 500));
  const setting = (k, d) => { const r = q("SELECT v FROM server_settings WHERE k=?").get("core_" + k); return r ? r.v : d; };
  const setSetting = (k, v) => q("INSERT INTO server_settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run("core_" + k, String(v));
  const ruleRow = (id) => { q("INSERT OR IGNORE INTO core_rules(rule) VALUES(?)").run(id); return q("SELECT * FROM core_rules WHERE rule=?").get(id); };
  const iso = () => now().toISOString().replace("T", " ").slice(0, 19);

  const OPS = {
    mail_retry: (data) => { const ids = (data?.ids || []).map(Number).filter(Boolean); let n = 0; for (const id of ids) n += q("UPDATE mail_log SET status='bekliyor', tries=0, error=NULL WHERE id=? AND status='hata' AND body IS NOT NULL").run(id).changes; return `${n} e-posta yeniden gönderim kuyruğuna alındı`; },
    creator_retry: (data) => { let n = 0; for (const id of data?.ids || []) n += q("UPDATE creator_posts SET status='planlandi', scheduled_at=?, updated=datetime('now') WHERE id=? AND status='hata'").run(new Date().toISOString(), String(id)).changes; return `${n} paylaşım yeniden gönderilmek üzere zamanlandı`; },
  };

  const levelFor = (f, rule, w) => { const base = f.level || RULES[rule]?.level || "orta"; return w < 0.5 && base !== "bilgi" ? "bilgi" : base; };

  function scan(reason = "zamanlı") {
    const auto = setting("auto", "1") === "1"; const t0 = Date.now(); let opened = 0, autoDone = 0; const seenKeys = new Set();
    const checked = {}; // v6.13: her kuralın son kontrol sonucu (panelde “Neye bakıyor” sekmesi)
    for (const [id, rule] of Object.entries(RULES)) {
      const rr = ruleRow(id); if (rr.muted) continue;
      let items = []; try { items = rule.check({ q, db, automations, mailReady: mailReady(), aiHealth }) || []; } catch (e) { checked[id] = { at: iso(), n: 0, err: 1 }; log("hata", `${rule.name} kuralı çalışmadı: ${e.message}`, id); continue; }
      checked[id] = { at: iso(), n: items.length };
      for (const it of items) {
        seenKeys.add(it.key);
        const ex = q("SELECT * FROM core_findings WHERE key=?").get(it.key);
        const level = levelFor(it, id, rr.weight);
        if (ex) {
          if (ex.status !== "acik" && ex.snooze_until && ex.snooze_until > iso()) continue; // yanlış alarm / şimdi değil süresi
          const reopened = ex.status !== "acik";
          q("UPDATE core_findings SET status='acik', level=?, title=?, detail=?, action=?, data=?, seen=seen+1, updated=datetime('now'), closed=NULL WHERE id=?").run(level, it.title, it.detail, JSON.stringify(it.action || null), JSON.stringify(it.data || null), ex.id);
          if (reopened) { opened++; log("bulgu", `Yeniden açıldı: ${it.title}`, id, ex.id); }
          // otomatik iş sonrası aynı sorun yine geldiyse: iki kez olunca bu kuralın otomatiğini kapat
          if (reopened && ex.autos >= 2 && rr.auto) { q("UPDATE core_rules SET auto=0, updated=datetime('now') WHERE rule=?").run(id); log("ogrenme", `“${rule.name}” için otomatik işlem iki kez sorunu çözmedi; bundan sonra onayına sunacağım.`, id, ex.id); }
        } else {
          const r = q("INSERT INTO core_findings(rule,key,level,title,detail,action,data) VALUES(?,?,?,?,?,?,?)").run(id, it.key, level, it.title, it.detail, JSON.stringify(it.action || null), JSON.stringify(it.data || null));
          opened++; log("bulgu", it.title, id, Number(r.lastInsertRowid));
        }
        const f = q("SELECT * FROM core_findings WHERE key=?").get(it.key);
        const canAuto = auto && rule.risk === "safe" && ruleRow(id).auto && it.action?.kind === "do" && OPS[it.action.op];
        if (canAuto && f.status === "acik") {
          try {
            const out = OPS[it.action.op](it.data);
            q("UPDATE core_findings SET status='otomatik', autos=autos+1, closed=datetime('now'), updated=datetime('now') WHERE id=?").run(f.id);
            log("otomatik", `${out} (${rule.name})`, id, f.id); autoDone++;
          } catch (e) { log("hata", `Otomatik işlem başarısız: ${e.message}`, id, f.id); }
        }
      }
    }
    // Kaynağında artık görünmeyen açık bulgular kendiliğinden kapanır (dış denetim bulguları hariç)
    for (const f of q("SELECT id, key, rule, title FROM core_findings WHERE status='acik' AND rule!='denetim'").all()) {
      if (!seenKeys.has(f.key) && !ruleRow(f.rule).muted) { q("UPDATE core_findings SET status='kendiliginden', closed=datetime('now'), updated=datetime('now') WHERE id=?").run(f.id); log("kapandi", `Sorun artık görünmüyor: ${f.title}`, f.rule, f.id); }
    }
    setSetting("last_scan", iso()); setSetting("rule_status", JSON.stringify(checked));
    log("tarama", `${reason} tarama: ${opened} yeni/yeniden açılan bulgu, ${autoDone} otomatik işlem (${Date.now() - t0} ms)`);
    return { opened, autoDone };
  }

  function decide(id, decision, note, by) {
    const f = q("SELECT * FROM core_findings WHERE id=?").get(id); need(f, 404, "Bulgu bulunamadı");
    need(["apply", "done", "dismiss", "false_alarm"].includes(decision), 400, "Geçersiz karar");
    const rule = RULES[f.rule] || { name: f.rule, risk: "link" }; const rr = ruleRow(f.rule); const action = JSON.parse(f.action || "null");
    let result = null, go = null;
    if (decision === "apply") {
      if (action?.kind === "do") { need(OPS[action.op], 400, "Bu işlem tanımlı değil"); result = OPS[action.op](JSON.parse(f.data || "null")); }
      else if (action?.kind === "link") go = action.view;
    }
    const W = { apply: 0.25, done: 0.1, dismiss: -0.15, false_alarm: -0.5 }[decision];
    const weight = clampW(rr.weight + W);
    const col = { apply: "applied", done: "done", dismiss: "dismissed", false_alarm: "false_alarms" }[decision];
    q(`UPDATE core_rules SET weight=?, ${col}=${col}+1, updated=datetime('now') WHERE rule=?`).run(weight, f.rule);
    const status = { apply: action?.kind === "link" ? "inceleniyor" : "uygulandi", done: "cozuldu", dismiss: "ertelendi", false_alarm: "yanlis_alarm" }[decision];
    const snooze = decision === "false_alarm" ? 30 : decision === "dismiss" ? 3 : decision === "apply" && action?.kind === "link" ? 1 : null;
    const until = snooze ? new Date(now().getTime() + snooze * 864e5).toISOString().replace("T", " ").slice(0, 19) : null;
    q("UPDATE core_findings SET status=?, snooze_until=?, note=?, closed=datetime('now'), updated=datetime('now') WHERE id=?").run(status, until, note || null, f.id);
    const label = { apply: "uygulandı", done: "çözüldü olarak işaretlendi", dismiss: "ertelendi", false_alarm: "yanlış alarm olarak işaretlendi" }[decision];
    log("karar", `${by || "Yönetici"}: “${f.title}” ${label}${result ? " — " + result : ""}${note ? " · Not: " + note : ""}`, f.rule, f.id);
    if (note && note.trim()) { q("INSERT INTO core_lessons(rule,text,finding_id) VALUES(?,?,?)").run(f.rule, note.trim().slice(0, 400), f.id); log("ogrenme", `Ders kaydedildi (${rule.name}): ${note.trim().slice(0, 200)}`, f.rule, f.id); }
    if (Math.abs(weight - rr.weight) > 0) log("ogrenme", `“${rule.name}” önceliği ${rr.weight} → ${weight}`, f.rule, f.id);
    const after = ruleRow(f.rule);
    if (decision === "false_alarm" && after.false_alarms >= 3 && after.weight <= 0.25 && !after.muted) {
      q("UPDATE core_rules SET muted=1 WHERE rule=?").run(f.rule);
      log("ogrenme", `“${rule.name}” üç kez yanlış alarm aldı; susturuldu. Panelden yeniden açabilirsin.`, f.rule, f.id);
    }
    return { result, go };
  }

  function state() {
    // v6.13: bulgunun neden açıldığı (kuralın baktığı yer) ve etkilenen kayıtlardan kısa bir örnek
    const refs = (f) => { try { const ids = JSON.parse(f.data || "null")?.ids; return Array.isArray(ids) && ids.length ? { n: ids.length, sample: ids.slice(0, 5).map(String) } : null; } catch { return null; } };
    const parse = (f) => ({ ...f, action: JSON.parse(f.action || "null"), data: undefined, refs: refs(f), ruleName: RULES[f.rule]?.name || f.rule, risk: RULES[f.rule]?.risk || "link", area: RULES[f.rule]?.area || "Sistem", why: RULES[f.rule]?.watch || "", source: RULES[f.rule]?.source || "", lesson: q("SELECT text, created FROM core_lessons WHERE rule=? ORDER BY id DESC LIMIT 1").get(f.rule) || null });
    let st = {}; try { st = JSON.parse(setting("rule_status", "{}")) || {}; } catch { }
    const openBy = {}; for (const r of q("SELECT rule, COUNT(*) n FROM core_findings WHERE status='acik' GROUP BY rule").all()) openBy[r.rule] = r.n;
    const rules = Object.entries(RULES).map(([id, r]) => { const x = ruleRow(id); return { id, name: r.name, area: r.area || "Sistem", watch: r.watch || "", source: r.source || "", lastCheck: st[id]?.at || null, checkError: !!st[id]?.err, open: openBy[id] || 0, risk: r.risk, weight: x.weight, applied: x.applied, done: x.done, dismissed: x.dismissed, falseAlarms: x.false_alarms, muted: !!x.muted, auto: !!x.auto }; });
    const W = Object.fromEntries(rules.map((r) => [r.id, r.weight]));
    const open = q("SELECT * FROM core_findings WHERE status='acik'").all().map(parse).sort((a, b) => (LEVEL[b.level] || 1) * (W[b.rule] ?? 1) - (LEVEL[a.level] || 1) * (W[a.rule] ?? 1) || b.updated.localeCompare(a.updated));
    return {
      settings: { auto: setting("auto", "1") === "1", lastScan: setting("last_scan", null), intervalMin: Math.round(SCAN_MS / 60000) },
      open, recent: q("SELECT * FROM core_findings WHERE status!='acik' ORDER BY updated DESC LIMIT 20").all().map(parse),
      rules, lessons: q("SELECT * FROM core_lessons ORDER BY id DESC LIMIT 20").all(),
      log: q("SELECT * FROM core_log ORDER BY id DESC LIMIT 60").all(),
      counts: { rules: rules.length, healthy: rules.filter((r) => !r.muted && !r.open && !r.checkError).length, open: open.length, high: open.filter((f) => f.level === "yuksek").length, auto7: q("SELECT COUNT(*) n FROM core_log WHERE kind='otomatik' AND created>=datetime('now','-7 days')").get().n, decided7: q("SELECT COUNT(*) n FROM core_log WHERE kind='karar' AND created>=datetime('now','-7 days')").get().n },
    };
  }

  route("GET", "/api/admin/core", () => state());
  // v6.6: Gitmapp Anayasası (CLAUDE.md dosyaları) panelde "İlkeler" sekmesinde okunur
  route("GET", "/api/admin/core/ilkeler", () => ({ files: ["CLAUDE.md", "server/CLAUDE.md", "brand/design-system/CLAUDE.md"].map((path) => { try { return { path, text: readFileSync(new URL("../" + path, import.meta.url), "utf8") }; } catch { return null; } }).filter(Boolean) }));
  route("POST", "/api/admin/core/scan", () => { scan("elle başlatılan"); return state(); });
  route("POST", "/api/admin/core/findings/:id/decide", ({ params, body, user }) => { const r = decide(Number(params.id), body.decision, String(body.note || "").slice(0, 400), user?.name || user?.email); return { ...r, state: state() }; });
  // v6.14: ayar değişiklikleri hem panelden hem merkezden (Ajan filosu) aynı yoldan geçer; `via` kayda yazılır
  function setAuto(on, via = "") { setSetting("auto", on ? "1" : "0"); log("ayar", (on ? "Güvenli işleri otomatik yapma açıldı" : "Güvenli işleri otomatik yapma kapatıldı; her işlem onaya sunulacak") + via); }
  function setRule(id, body, via = "") {
    need(RULES[id], 404, "Kural bulunamadı"); ruleRow(id);
    if (typeof body.muted === "boolean") { q("UPDATE core_rules SET muted=?, weight=CASE WHEN ?=0 AND weight<0.5 THEN 0.5 ELSE weight END WHERE rule=?").run(body.muted ? 1 : 0, body.muted ? 1 : 0, id); log("ayar", `“${RULES[id].name}” ${body.muted ? "susturuldu" : "yeniden açıldı"}${via}`, id); }
    if (typeof body.auto === "boolean") { q("UPDATE core_rules SET auto=? WHERE rule=?").run(body.auto ? 1 : 0, id); log("ayar", `“${RULES[id].name}” otomatik işlem ${body.auto ? "açıldı" : "kapatıldı"}${via}`, id); }
  }
  route("PUT", "/api/admin/core/settings", ({ body }) => { if (typeof body.auto === "boolean") setAuto(body.auto); return state(); });
  route("PUT", "/api/admin/core/rules/:id", ({ params, body }) => { setRule(params.id, body); return state(); });
  // Dış denetimler (ör. tools/ui-audit.mjs) bulgularını buraya gönderir
  route("POST", "/api/admin/core/ingest", ({ body }) => {
    const items = Array.isArray(body.items) ? body.items.slice(0, 100) : []; need(items.length, 400, "Bulgu yok");
    const source = String(body.source || "denetim").slice(0, 40); let n = 0; const keys = new Set();
    for (const it of items) {
      const key = "denetim:" + source + ":" + String(it.key || hash(it.title)).slice(0, 80); keys.add(key);
      const level = LEVEL[it.level] ? it.level : "orta"; const action = it.view ? { kind: "link", view: String(it.view).slice(0, 40), label: "Sayfayı aç" } : null;
      const ex = q("SELECT id, status, snooze_until FROM core_findings WHERE key=?").get(key);
      if (ex && ex.status !== "acik" && ex.snooze_until && ex.snooze_until > iso()) continue;
      if (ex) q("UPDATE core_findings SET status='acik', level=?, title=?, detail=?, action=?, seen=seen+1, updated=datetime('now'), closed=NULL WHERE id=?").run(level, String(it.title).slice(0, 200), String(it.detail || "").slice(0, 1000), JSON.stringify(action), ex.id);
      else q("INSERT INTO core_findings(rule,key,level,title,detail,action) VALUES('denetim',?,?,?,?,?)").run(key, level, String(it.title).slice(0, 200), String(it.detail || "").slice(0, 1000), JSON.stringify(action));
      n++;
    }
    // aynı kaynağın bu raporda olmayan eski bulguları çözülmüş sayılır
    for (const f of q("SELECT id, key, title FROM core_findings WHERE rule='denetim' AND status='acik' AND key LIKE ?").all("denetim:" + source + ":%")) if (!keys.has(f.key)) { q("UPDATE core_findings SET status='kendiliginden', closed=datetime('now') WHERE id=?").run(f.id); log("kapandi", `Denetimde artık görünmüyor: ${f.title}`, "denetim", f.id); }
    log("tarama", `${source} denetiminden ${n} bulgu alındı`, "denetim");
    return { ok: true, received: n };
  });

  const SCAN_MS = Math.max(60000, +process.env.CORE_SCAN_MS || 15 * 60000);
  const firstTimer = setTimeout(() => { try { scan("açılış"); } catch { } }, +process.env.CORE_FIRST_SCAN_MS || 30000); firstTimer.unref();
  const timer = setInterval(() => { try { scan(); } catch { } }, SCAN_MS); timer.unref();
  return { scan, decide, state, setAuto, setRule, log, logSince: (id, n = 200) => q("SELECT id, created, kind, rule, text FROM core_log WHERE id>? ORDER BY id LIMIT ?").all(Number(id) || 0, n), finding: (id) => q("SELECT * FROM core_findings WHERE id=?").get(id), close: () => { clearTimeout(firstTimer); clearInterval(timer); } };
}
