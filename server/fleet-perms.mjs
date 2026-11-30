// v6.16 Proje yetki çerçevesi: merkezin filoya bağladığı her uygulama/site bir PROJEDİR. O projede çalışan ajan
// (ör. EczaB2B içindeki Oti Yönetim) bir işi yapmadan önce merkezden ilgili YETKİYİ almış olmalıdır.
//
// İlkeler (docs/YETKI_CERCEVESI.md):
//   - Varsayılan ret: tanımlanmamış ya da süresi dolmuş yetki “kapalı”dır.
//   - En az yetki: yeni proje yalnız izleme profiliyle başlar; geliştirme açılınca “Geliştirici” profili gelir
//     (yayın merkez onayıyla).
//   - Üç kip: off (kapalı) · ask (her kullanımda merkez onayı) · on (açık). Bazı yetkilerde “on” yoktur
//     (veritabanı yayını gibi): bu işler her seferinde merkezde bir insanın onayını ister.
//   - Süre: yetki süreli verilebilir; süresi dolunca kendiliğinden kapanır.
//   - Sınır: günlük kullanım sayısı (ör. günde en çok 20 geliştirme isteği).
//   - İz: verilen, değiştirilen, istenen, kullanılan ve reddedilen her yetki merkezin olay kaydına yazılır.
//   - Görev ayrılığı: ajan kendi yetkisini değiştiremez; yalnız isteyebilir. Kararı merkezdeki yönetici verir.

export const MODES = { off: "Kapalı", ask: "Merkez onayıyla", on: "Açık" };
// risk: 0 okuma · 1 gezinme/taslak · 2 değişiklik taslağı · 3 canlıya etki · 4 veri/para etkisi (EczaB2B CANO risk matrisiyle aynı ölçek)
export const CAPS = {
  "izle.sinyal": { group: "İzleme", name: "Sinyal ve olay gönderme", desc: "Çalışma süresi, sürüm, bulgular ve olay kaydını merkeze gönderir.", risk: 0, modes: ["off", "on"] },
  "izle.ekran": { group: "İzleme", name: "Ekran görüntüsü gönderme", desc: "Uygulamanın ekran görüntülerini merkeze gönderir. Kişisel veri içeren ekran gönderilmez.", risk: 0, modes: ["off", "on"] },
  "merkez.komut": { group: "İzleme", name: "Merkez komutlarını alma", desc: "Merkezden gelen tarama, otomatik aç/kapat ve bulgu kararlarını uygular.", risk: 1, modes: ["off", "on"] },
  "gelistir.oturum": { group: "Geliştirme", name: "Geliştirme isteği gönderme", desc: "Uygulamanın içinden Kod Ajanı'na istek yazar; ajan değişikliği ayrı bir taslakta (dal + PR) yapar. Canlı site değişmez.", risk: 2, modes: ["off", "ask", "on"], limit: true },
  "gelistir.is_akisi": { group: "Geliştirme", name: "Sunucu iş akışı çalıştırma", desc: "Ajan, projenin izin verilen GitHub iş akışlarını (ör. veritabanı inceleme, ekran görüntüleri) çalıştırabilir.", risk: 3, modes: ["off", "on"] },
  "yayin.kod": { group: "Yayın", name: "Kod değişikliğini yayına alma", desc: "Testleri geçmiş taslağı canlıya alır. “Merkez onayıyla” seçiliyse istek merkezde onay bekler.", risk: 3, modes: ["off", "ask", "on"] },
  "yayin.veritabani": { group: "Yayın", name: "Veritabanı değişikliğini yayına alma", desc: "Taslak veritabanı geçişi içeriyorsa yayın her seferinde merkezde onay ister.", risk: 4, modes: ["off", "ask"] },
  "yayin.hassas": { group: "Yayın", name: "Ödeme, fatura ve yetki dosyalarını yayına alma", desc: "Taslak ödeme, iyzico, fatura, defter, iade, yetki ya da personel dosyası içeriyorsa yayın her seferinde merkezde onay ister.", risk: 4, modes: ["off", "ask"] },
};
export const PROFILES = {
  izleme: { name: "Yalnız izleme", desc: "Ajan durumunu bildirir; geliştirme ve yayın kapalı.", grants: { "izle.sinyal": "on", "izle.ekran": "on", "merkez.komut": "on" } },
  gelistirici: { name: "Geliştirici", desc: "Geliştirme isteği açık (günde 20); yayın, veritabanı ve hassas dosyalar merkez onayıyla.", grants: { "izle.sinyal": "on", "izle.ekran": "on", "merkez.komut": "on", "gelistir.oturum": "on", "yayin.kod": "ask", "yayin.veritabani": "ask", "yayin.hassas": "ask" }, limits: { "gelistir.oturum": 20 } },
  guvenilir: { name: "Güvenilir yönetici", desc: "Kod yayını açık; iş akışları açık; veritabanı ve hassas dosyalar yine merkez onayıyla.", grants: { "izle.sinyal": "on", "izle.ekran": "on", "merkez.komut": "on", "gelistir.oturum": "on", "gelistir.is_akisi": "on", "yayin.kod": "on", "yayin.veritabani": "ask", "yayin.hassas": "ask" }, limits: { "gelistir.oturum": 50 } },
};
const RANK = { off: 0, ask: 1, on: 2 };
/** Birden çok yetkinin birlikte gerektiği işte en kısıtlayıcı kip geçerlidir. */
export const strictest = (modes) => modes.reduce((a, m) => (RANK[m] < RANK[a] ? m : a), "on");

export function registerPerms({ db, need, now = () => new Date(), log }) {
  db.exec(`CREATE TABLE IF NOT EXISTS fleet_grants(agent_id TEXT, cap TEXT, mode TEXT, lim INTEGER, expires TEXT, by TEXT, updated TEXT DEFAULT (datetime('now')), PRIMARY KEY(agent_id, cap));
    CREATE TABLE IF NOT EXISTS fleet_requests(id INTEGER PRIMARY KEY AUTOINCREMENT, agent_id TEXT, cap TEXT, kind TEXT, reason TEXT, payload TEXT, status TEXT DEFAULT 'bekliyor', result TEXT, created TEXT DEFAULT (datetime('now')), decided TEXT, by TEXT, note TEXT);
    CREATE TABLE IF NOT EXISTS fleet_usage(agent_id TEXT, cap TEXT, day TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(agent_id, cap, day));`);
  const q = (s) => db.prepare(s);
  const iso = () => now().toISOString().replace("T", " ").slice(0, 19);
  const day = () => now().toISOString().slice(0, 10);
  const row = (a, cap) => q("SELECT * FROM fleet_grants WHERE agent_id=? AND cap=?").get(a, cap);
  function mode(agentId, cap) {
    const r = row(agentId, cap); if (!r) return "off";
    if (r.expires && r.expires <= iso()) { q("DELETE FROM fleet_grants WHERE agent_id=? AND cap=?").run(agentId, cap); log(agentId, "yetki", `Süresi doldu: ${CAPS[cap]?.name || cap}`); return "off"; }
    return CAPS[cap]?.modes.includes(r.mode) ? r.mode : "off";
  }
  function set(agentId, cap, { mode: m, limit, days, by = "Yönetici" }) {
    const c = CAPS[cap]; need(c, 400, "Bilinmeyen yetki"); need(MODES[m] && c.modes.includes(m), 400, `${c.name} için bu seçenek yok`);
    const expires = +days > 0 ? new Date(now().getTime() + Math.min(365, +days) * 864e5).toISOString().replace("T", " ").slice(0, 19) : null;
    const lim = c.limit && +limit > 0 ? Math.min(1000, Math.round(+limit)) : null;
    if (m === "off") q("DELETE FROM fleet_grants WHERE agent_id=? AND cap=?").run(agentId, cap);
    else q("INSERT INTO fleet_grants(agent_id,cap,mode,lim,expires,by,updated) VALUES(?,?,?,?,?,?,?) ON CONFLICT(agent_id,cap) DO UPDATE SET mode=excluded.mode, lim=excluded.lim, expires=excluded.expires, by=excluded.by, updated=excluded.updated").run(agentId, cap, m, lim, expires, by, iso());
    log(agentId, "yetki", `${c.name}: ${MODES[m]}${expires ? ` (${+days} gün)` : ""}${lim ? ` · günde en çok ${lim}` : ""} — ${by}`);
  }
  function applyProfile(agentId, pid, by = "Yönetici") {
    const p = PROFILES[pid]; need(p, 400, "Bilinmeyen profil");
    q("DELETE FROM fleet_grants WHERE agent_id=?").run(agentId);
    for (const [cap, m] of Object.entries(p.grants)) q("INSERT INTO fleet_grants(agent_id,cap,mode,lim,by,updated) VALUES(?,?,?,?,?,?)").run(agentId, cap, m, p.limits?.[cap] || null, by, iso());
    log(agentId, "yetki", `Yetki profili: ${p.name} — ${by}`);
  }
  const hasAny = (agentId) => !!q("SELECT 1 FROM fleet_grants WHERE agent_id=? LIMIT 1").get(agentId);
  /** Ajanın bir işi yapıp yapamayacağı. off → 403 + kayıt. Sınır aşıldıysa 429. Dönen kip: "on" ya da "ask". */
  function require(agentId, caps, { use = false } = {}) {
    const list = Array.isArray(caps) ? caps : [caps];
    const modes = list.map((c) => mode(agentId, c)); const m = strictest(modes);
    if (m === "off") {
      const missing = list.filter((c, i) => modes[i] === "off").map((c) => CAPS[c]?.name || c);
      log(agentId, "yetki_red", `Yetki yok: ${missing.join(", ")}`);
      need(false, 403, `Bu iş için merkezden yetki gerekiyor: ${missing.join(", ")}. Yetkiyi merkezden isteyebilirsin.`);
    }
    if (use) for (const c of list) {
      const r = row(agentId, c); if (!r?.lim) continue;
      const u = q("SELECT n FROM fleet_usage WHERE agent_id=? AND cap=? AND day=?").get(agentId, c, day())?.n || 0;
      if (u >= r.lim) { log(agentId, "yetki_red", `Günlük sınır doldu: ${CAPS[c].name} (${r.lim})`); need(false, 429, `Bugünkü ${CAPS[c].name.toLowerCase()} hakkı doldu (${r.lim}). Yarın yeniden açılır ya da merkezden sınırı artırmasını iste.`); }
      q("INSERT INTO fleet_usage(agent_id,cap,day,n) VALUES(?,?,?,1) ON CONFLICT(agent_id,cap,day) DO UPDATE SET n=n+1").run(agentId, c, day());
    }
    return m;
  }
  function request(agentId, { cap, kind = "yetki", reason = "", payload = null }) {
    if (kind === "yetki") need(CAPS[cap], 400, "Bilinmeyen yetki");
    const open = q("SELECT id FROM fleet_requests WHERE agent_id=? AND cap=? AND kind=? AND status='bekliyor' AND COALESCE(payload,'')=COALESCE(?,'')").get(agentId, cap, kind, payload ? JSON.stringify(payload) : null);
    if (open) return reqView(open.id);
    const r = q("INSERT INTO fleet_requests(agent_id,cap,kind,reason,payload) VALUES(?,?,?,?,?)").run(agentId, cap, kind, String(reason || "").slice(0, 400), payload ? JSON.stringify(payload) : null);
    log(agentId, "yetki_istek", kind === "yetki" ? `Yetki istendi: ${CAPS[cap].name}${reason ? " — " + String(reason).slice(0, 160) : ""}` : `Merkez onayı istendi: ${String(reason).slice(0, 200)}`);
    return reqView(Number(r.lastInsertRowid));
  }
  const reqView = (id) => { const r = q("SELECT * FROM fleet_requests WHERE id=?").get(id); return r && { id: r.id, cap: r.cap, capName: CAPS[r.cap]?.name || r.cap, kind: r.kind, reason: r.reason, payload: JSON.parse(r.payload || "null"), status: r.status, result: r.result, created: r.created, decided: r.decided, by: r.by, note: r.note }; };
  function state(agentId) {
    const grants = {}; for (const cap of Object.keys(CAPS)) { const m = mode(agentId, cap); const r = row(agentId, cap); grants[cap] = { mode: m, limit: r?.lim || null, expires: r?.expires || null, by: r?.by || null, updated: r?.updated || null, usedToday: q("SELECT n FROM fleet_usage WHERE agent_id=? AND cap=? AND day=?").get(agentId, cap, day())?.n || 0 }; }
    return { caps: CAPS, modes: MODES, profiles: Object.fromEntries(Object.entries(PROFILES).map(([k, p]) => [k, { name: p.name, desc: p.desc }])), grants,
      requests: q("SELECT id FROM fleet_requests WHERE agent_id=? ORDER BY (status='bekliyor') DESC, id DESC LIMIT 30").all(agentId).map((r) => reqView(r.id)) };
  }
  const pending = (agentId) => q(`SELECT COUNT(*) n FROM fleet_requests WHERE status='bekliyor'${agentId ? " AND agent_id=?" : ""}`).get(...(agentId ? [agentId] : [])).n;
  function decide(id, { approve, note = "", by = "Yönetici" }) {
    const r = q("SELECT * FROM fleet_requests WHERE id=?").get(Number(id)); need(r, 404, "İstek bulunamadı"); need(r.status === "bekliyor", 409, "Bu istek zaten karara bağlandı");
    q("UPDATE fleet_requests SET status=?, decided=?, by=?, note=? WHERE id=?").run(approve ? "onaylandi" : "reddedildi", iso(), by, String(note).slice(0, 300), r.id);
    log(r.agent_id, "yetki", `${approve ? "Onaylandı" : "Reddedildi"}: ${r.kind === "yetki" ? CAPS[r.cap]?.name || r.cap : r.reason}${note ? " · Not: " + String(note).slice(0, 160) : ""} — ${by}`);
    return { ...reqView(r.id), agentId: r.agent_id };
  }
  const finish = (id, status, result) => q("UPDATE fleet_requests SET status=?, result=? WHERE id=?").run(status, String(result || "").slice(0, 500), id);
  return { mode, set, applyProfile, hasAny, require, request, decide, finish, state, pending, reqView };
}
