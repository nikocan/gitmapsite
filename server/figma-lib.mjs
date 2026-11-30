// Figma Kütüphanesi — Figma Community listelerinden toplanan tasarım kapaklarını indirir,
// anahtar kelimeye göre kategorilere (Şablon, UI Kit, Wireframe, E-ticaret…) ayırır, elle düzenlemeye,
// ZIP olarak indirmeye ve projelerde <img> ile kullanmaya izin verir. Harici bağımlılık yok.
//
// Veri, kullanıcının kendi tarayıcısında Figma sayfasında çalışan "Gitmapp'e gönder" yer imiyle toplanır
// (Figma sayfaları sunucudan otomatik okunamaz); sunucu yalnızca görsel dosyalarını indirir.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { makeFetcher, sniff, zip } from "./depo.mjs";

export const FIGMA_CATS = {
  sablon: ["Şablon / Template", ["template", "şablon", "sablon", "starter", "free app", "app design", "concept", "case study"]],
  uikit: ["UI Kit", ["ui kit", "uikit", "design system", "components", "component", "bileşen", "library", "kit"]],
  wireframe: ["Wireframe", ["wireframe", "lo-fi", "low fidelity", "low-fi", "user flow", "flowchart", "sketch"]],
  eticaret: ["E-ticaret", ["shop", "store", "ecommerce", "e-commerce", "cart", "fashion", "product", "market", "mağaza"]],
  finans: ["Finans & Banka", ["bank", "finance", "wallet", "crypto", "payment", "fintech", "money", "invest", "cüzdan"]],
  sosyal: ["Sosyal & Sohbet", ["social", "chat", "messenger", "message", "dating", "community", "feed", "sohbet"]],
  saglik: ["Sağlık & Fitness", ["health", "fitness", "workout", "medical", "doctor", "meditation", "yoga", "gym", "sağlık"]],
  yemek: ["Yemek & Teslimat", ["food", "restaurant", "delivery", "recipe", "grocery", "coffee", "cafe", "yemek"]],
  seyahat: ["Seyahat & Ulaşım", ["travel", "hotel", "booking", "flight", "taxi", "ride", "map", "car rental", "seyahat"]],
  egitim: ["Eğitim", ["education", "learning", "course", "school", "quiz", "e-learning", "eğitim"]],
  medya: ["Müzik & Medya", ["music", "podcast", "video", "movie", "streaming", "player", "game", "oyun"]],
  dashboard: ["Dashboard & Analitik", ["dashboard", "analytics", "admin", "chart", "crm", "stats"]],
  onboarding: ["Onboarding & Giriş", ["onboarding", "login", "sign in", "signup", "sign up", "splash", "auth", "welcome"]],
  ikon: ["İkon & İllüstrasyon", ["icon", "illustration", "3d", "mockup", "avatar", "ikon"]],
  diger: ["Diğer", []],
};
const GENERIC = new Set(["sablon", "uikit"]);
const LIMITS = { batch: 500, perUser: 2000, image: 10_000_000 };
const FIGMA_HOST = /(^|\.)(figma\.com|figmausercontent\.com|amazonaws\.com|cloudfront\.net)$/i;

const lower = (s) => String(s || "").toLocaleLowerCase("tr");
export function suggestCategory(text, cats) {
  const t = " " + lower(text) + " ";
  let best = "diger", score = 0;
  for (const [key, kws] of Object.entries(cats)) {
    let s = 0; for (const k of kws) if (k && t.includes(lower(k))) s += k.length > 4 ? 2 : 1;
    if (GENERIC.has(key)) s *= 0.5; // "template", "kit" gibi genel sözcükler sektörün (yemek, finans…) önüne geçmesin
    if (s > score) { best = key; score = s; }
  }
  return best;
}
export function cleanItems(list, { allowHttp = false } = {}) {
  const out = new Map();
  for (const x of Array.isArray(list) ? list.slice(0, LIMITS.batch * 2) : []) {
    const fid = String(x?.id ?? "").trim(); const img = String(x?.i ?? x?.image ?? "").trim();
    if (!/^\d{5,25}$/.test(fid) || !(allowHttp ? /^https?:\/\//i : /^https:\/\//i).test(img) || img.length > 2000 || out.has(fid)) continue;
    out.set(fid, { fid, title: String(x.t ?? x.title ?? "").replace(/\s+/g, " ").trim().slice(0, 160) || "Figma tasarımı " + fid, creator: String(x.c ?? x.creator ?? "").replace(/\s+/g, " ").trim().slice(0, 80), img });
  }
  return [...out.values()].slice(0, LIMITS.batch);
}

export function registerFigmaLib({ db, route, need, dir, allowLocal = false, publicBase = "", encKey = null, decKey = null, apiBase = "https://api.figma.com" }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS figma_items(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, fid TEXT NOT NULL,
      title TEXT, creator TEXT, page_url TEXT, src TEXT, file TEXT, mime TEXT, bytes INTEGER DEFAULT 0, w INTEGER DEFAULT 0, h INTEGER DEFAULT 0,
      category TEXT DEFAULT 'diger', manual INTEGER DEFAULT 0, tags TEXT DEFAULT '', status TEXT DEFAULT 'bekliyor', error TEXT, list TEXT,
      created TEXT DEFAULT (datetime('now')), UNIQUE(user_id, fid));
    CREATE INDEX IF NOT EXISTS figma_items_user ON figma_items(user_id, category);
    CREATE TABLE IF NOT EXISTS figma_cats(user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, key TEXT NOT NULL, label TEXT NOT NULL, keywords TEXT DEFAULT '',
      created TEXT DEFAULT (datetime('now')), PRIMARY KEY(user_id, key));
    CREATE TABLE IF NOT EXISTS figma_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, created TEXT DEFAULT (datetime('now')), action TEXT, detail TEXT);
  `);
  const root = path.resolve(dir); fs.mkdirSync(root, { recursive: true });
  const get = makeFetcher({ allowLocal });
  const rid = (n = 14) => crypto.randomBytes(n * 2).toString("base64url").replace(/[-_]/g, "").slice(0, n);
  const q = (s) => db.prepare(s);
  const RUN = new Set();
  const fileUrl = (file) => publicBase + "/api/figma/f/" + file;
  const log = (uid, action, detail) => { q("INSERT INTO figma_log(user_id,action,detail) VALUES(?,?,?)").run(uid, action, String(detail).slice(0, 300)); q("DELETE FROM figma_log WHERE user_id=? AND id NOT IN (SELECT id FROM figma_log WHERE user_id=? ORDER BY id DESC LIMIT 300)").run(uid, uid); };
  const login = (user) => need(user, 401, "Figma Kütüphanesi için giriş yapın.");

  const catsOf = (uid) => {
    const out = Object.fromEntries(Object.entries(FIGMA_CATS).map(([k, [label, kws]]) => [k, { label, keywords: kws, custom: false }]));
    for (const c of q("SELECT * FROM figma_cats WHERE user_id=? ORDER BY created").all(uid)) out[c.key] = { label: c.label, keywords: c.keywords.split(",").map((s) => s.trim()).filter(Boolean), custom: true };
    return out;
  };
  const kwMap = (cats) => Object.fromEntries(Object.entries(cats).map(([k, c]) => [k, c.keywords]));
  const pub = (r) => ({ id: r.id, fid: r.fid, title: r.title, creator: r.creator, page: r.page_url, url: r.file ? fileUrl(r.file) : null, src: r.src, mime: r.mime, bytes: r.bytes, w: r.w, h: r.h, category: r.category, manual: !!r.manual, tags: r.tags, status: r.status, error: r.error, created: r.created });
  const own = (user, id) => { login(user); const r = q("SELECT * FROM figma_items WHERE id=?").get(String(id)); need(r && r.user_id === user.id, 404, "Tasarım bulunamadı"); return r; };

  async function worker(uid) {
    if (RUN.has(uid)) return; RUN.add(uid);
    try {
      for (;;) {
        const batch = q("SELECT * FROM figma_items WHERE user_id=? AND status='bekliyor' ORDER BY created LIMIT 3").all(uid);
        if (!batch.length) break;
        await Promise.all(batch.map(async (r) => {
          try {
            const u = new URL(r.src); if (!allowLocal) need(FIGMA_HOST.test(u.hostname), 400, "Yalnızca Figma görsel adresleri indirilir");
            const res = await get(u, { max: LIMITS.image, accept: "image/avif,image/webp,image/png,image/jpeg,*/*" });
            if (res.status !== 200) throw new Error("Görsel alınamadı (" + res.status + ")");
            const t = sniff(res.buf); if (!t || t.ext === "svg" || t.ext === "ico") throw new Error("Desteklenmeyen görsel türü");
            const file = rid(14) + "." + t.ext; await fs.promises.writeFile(path.join(root, file), res.buf);
            q("UPDATE figma_items SET status='hazir', error=NULL, file=?, mime=?, bytes=?, w=?, h=? WHERE id=?").run(file, t.mime, res.buf.length, t.w || 0, t.h || 0, r.id);
          } catch (e) { q("UPDATE figma_items SET status='hata', error=? WHERE id=?").run(String(e.message || e).slice(0, 200), r.id); }
        }));
        await new Promise((ok) => setTimeout(ok, allowLocal ? 0 : 250));
      }
    } finally { RUN.delete(uid); }
  }
  // Sunucu yeniden başlarsa yarım kalan indirmeler sürer
  for (const r of q("SELECT DISTINCT user_id FROM figma_items WHERE status='bekliyor'").all()) worker(r.user_id);

  const progress = (uid) => { const r = q("SELECT SUM(status='bekliyor') w, SUM(status='hazir') d, SUM(status='hata') e FROM figma_items WHERE user_id=?").get(uid); return { waiting: r.w || 0, done: r.d || 0, failed: r.e || 0, running: RUN.has(uid) }; };

  route("POST", "/api/figma/import", ({ user, body }) => {
    login(user); need(body.consent === true, 400, "Bu tasarımları yalnızca lisanslarına uygun kullanacağını onayla.");
    const items = cleanItems(body.items, { allowHttp: allowLocal }); need(items.length, 400, "İçe aktarılacak geçerli tasarım bulunamadı. Yer imini bir Figma Community listesinde çalıştır.");
    const have = q("SELECT COUNT(*) n FROM figma_items WHERE user_id=?").get(user.id).n; need(have < LIMITS.perUser, 429, `Kütüphanede en fazla ${LIMITS.perUser} tasarım tutulabilir; eskileri sil.`);
    const cats = kwMap(catsOf(user.id)); const list = String(body.src || "").slice(0, 300);
    const ins = q("INSERT OR IGNORE INTO figma_items(id,user_id,fid,title,creator,page_url,src,category,list) VALUES(?,?,?,?,?,?,?,?,?)");
    let added = 0;
    for (const it of items.slice(0, LIMITS.perUser - have)) added += Number(ins.run(rid(), user.id, it.fid, it.title, it.creator, "https://www.figma.com/community/file/" + it.fid, it.img, suggestCategory(it.title + " " + it.creator, cats), list).changes);
    log(user.id, "İçe aktarıldı", `${added} yeni tasarım${items.length - added ? `, ${items.length - added} zaten vardı` : ""}${list ? " · " + list.replace(/^https?:\/\/(www\.)?/, "").slice(0, 80) : ""}`);
    worker(user.id);
    return { added, skipped: items.length - added, progress: progress(user.id) };
  });
  route("GET", "/api/figma/items", ({ user }) => {
    login(user);
    return { items: q("SELECT * FROM figma_items WHERE user_id=? ORDER BY created DESC, rowid DESC").all(user.id).map(pub), cats: catsOf(user.id), progress: progress(user.id) };
  });
  route("GET", "/api/figma/log", ({ user }) => { login(user); return { log: q("SELECT created, action, detail FROM figma_log WHERE user_id=? ORDER BY id DESC LIMIT 100").all(user.id) }; });
  route("PATCH", "/api/figma/items/:id", ({ user, params, body }) => {
    const r = own(user, params.id); const cats = catsOf(user.id);
    if (body.category !== undefined) { need(Object.hasOwn(cats, body.category), 400, "Geçersiz kategori"); q("UPDATE figma_items SET category=?, manual=1 WHERE id=?").run(body.category, r.id); }
    if (body.tags !== undefined) q("UPDATE figma_items SET tags=? WHERE id=?").run(String(body.tags).slice(0, 200), r.id);
    if (body.title !== undefined) q("UPDATE figma_items SET title=? WHERE id=?").run(String(body.title).trim().slice(0, 160) || r.title, r.id);
    return { item: pub(q("SELECT * FROM figma_items WHERE id=?").get(r.id)) };
  });
  route("POST", "/api/figma/assign", ({ user, body }) => {
    login(user); const cats = catsOf(user.id); need(Object.hasOwn(cats, body.category), 400, "Geçersiz kategori");
    const ids = (Array.isArray(body.ids) ? body.ids : []).slice(0, 2000).map(String);
    const up = q("UPDATE figma_items SET category=?, manual=1 WHERE id=? AND user_id=?"); let n = 0;
    for (const id of ids) n += Number(up.run(body.category, id, user.id).changes);
    log(user.id, "Kategori atandı", `${n} tasarım → ${cats[body.category].label}`);
    return { ok: true, count: n };
  });
  route("POST", "/api/figma/auto", ({ user, body }) => {
    login(user); const cats = kwMap(catsOf(user.id)); const all = body.all === true;
    const up = q("UPDATE figma_items SET category=?, manual=CASE WHEN ? THEN 0 ELSE manual END WHERE id=?"); let n = 0;
    for (const r of q("SELECT * FROM figma_items WHERE user_id=?" + (all ? "" : " AND manual=0")).all(user.id)) { const c = suggestCategory(r.title + " " + r.creator + " " + r.tags, cats); if (c !== r.category || (all && r.manual)) { up.run(c, all ? 1 : 0, r.id); n++; } }
    log(user.id, "Otomatik kategorileme", `${n} tasarımın kategorisi güncellendi${all ? " (elle seçilenler dahil)" : ""}`);
    return { ok: true, count: n };
  });
  route("POST", "/api/figma/retry", ({ user }) => { login(user); const n = Number(q("UPDATE figma_items SET status='bekliyor', error=NULL WHERE user_id=? AND status='hata'").run(user.id).changes); if (n) { log(user.id, "Yeniden denendi", `${n} görsel`); worker(user.id); } return { count: n, progress: progress(user.id) }; });
  route("POST", "/api/figma/delete", ({ user, body }) => {
    login(user); const ids = (Array.isArray(body.ids) ? body.ids : []).slice(0, 2000).map(String); let n = 0;
    for (const id of ids) { const r = q("SELECT * FROM figma_items WHERE id=? AND user_id=?").get(id, user.id); if (!r) continue; q("DELETE FROM figma_items WHERE id=?").run(r.id); if (r.file) fs.rmSync(path.join(root, path.basename(r.file)), { force: true }); n++; }
    if (n) log(user.id, "Silindi", `${n} tasarım`);
    return { ok: true, count: n };
  });
  route("POST", "/api/figma/cats", ({ user, body }) => {
    login(user); const label = String(body.label || "").replace(/\s+/g, " ").trim().slice(0, 40); need(label.length >= 2, 400, "Kategori adı en az 2 harf olmalı");
    const key = "k-" + lower(label).replace(/[çğıöşü]/g, (c) => ({ ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" })[c]).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
    need(key.length > 2, 400, "Geçerli bir kategori adı yaz"); need(q("SELECT COUNT(*) n FROM figma_cats WHERE user_id=?").get(user.id).n < 30, 429, "En fazla 30 özel kategori eklenebilir");
    const kws = String(body.keywords || "").split(",").map((s) => s.trim().slice(0, 30)).filter(Boolean).slice(0, 20).join(",");
    q("INSERT INTO figma_cats(user_id,key,label,keywords) VALUES(?,?,?,?) ON CONFLICT(user_id,key) DO UPDATE SET label=excluded.label, keywords=excluded.keywords").run(user.id, key, label, kws);
    log(user.id, "Kategori eklendi", label + (kws ? " (" + kws + ")" : ""));
    return { key, cats: catsOf(user.id) };
  });
  route("DELETE", "/api/figma/cats/:key", ({ user, params }) => {
    login(user); const c = q("SELECT * FROM figma_cats WHERE user_id=? AND key=?").get(user.id, params.key); need(c, 404, "Özel kategori bulunamadı");
    q("DELETE FROM figma_cats WHERE user_id=? AND key=?").run(user.id, c.key); const n = Number(q("UPDATE figma_items SET category='diger', manual=0 WHERE user_id=? AND category=?").run(user.id, c.key).changes);
    log(user.id, "Kategori silindi", `${c.label}${n ? ` · ${n} tasarım Diğer'e taşındı` : ""}`);
    return { cats: catsOf(user.id) };
  });
  route("GET", "/api/figma/zip", ({ user, url, res, cors }) => {
    login(user); const cats = catsOf(user.id); const cat = url.searchParams.get("cat") || "";
    const ids = url.searchParams.get("ids") ? new Set(url.searchParams.get("ids").split(",")) : null;
    const rows = q("SELECT * FROM figma_items WHERE user_id=? AND status='hazir'" + (cat ? " AND category=?" : "")).all(...(cat ? [user.id, cat] : [user.id])).filter((r) => !ids || ids.has(r.id));
    need(rows.length, 404, "İndirilecek hazır görsel yok");
    const used = new Set(); const uniq = (n) => { let x = n, i = 2; while (used.has(x)) x = n.replace(/(\.[^.]+)$/, "-" + i++ + "$1"); used.add(x); return x; };
    const safe = (s) => String(s || "").replace(/[\\/:*?"<>|\x00-\x1f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 70) || "tasarim";
    const files = []; const meta = [];
    for (const r of rows) {
      const f = path.join(root, path.basename(r.file)); if (!fs.existsSync(f)) continue;
      const name = uniq(safe(cats[r.category]?.label || "Diğer") + "/" + safe(r.title) + "." + r.file.split(".").pop());
      files.push({ name, data: fs.readFileSync(f) }); meta.push({ dosya: name, baslik: r.title, yazar: r.creator, kategori: cats[r.category]?.label, boyut: r.w + "x" + r.h, figma: r.page_url, etiketler: r.tags });
    }
    files.push({ name: "figma-kutuphanesi.json", data: JSON.stringify({ olusturuldu: new Date().toISOString(), not: "Görseller tasarımcılarına aittir; her dosyanın Figma Community lisansına (çoğunlukla CC BY 4.0) uyun ve yazara atıf verin.", tasarimlar: meta }, null, 2) });
    const buf = zip(files); log(user.id, "ZIP indirildi", `${meta.length} görsel${cat ? " · " + (cats[cat]?.label || cat) : ""}`);
    res.writeHead(200, { "Content-Type": "application/zip", "Content-Length": buf.length, "Content-Disposition": `attachment; filename="figma-kutuphanesi${cat ? "-" + cat : ""}.zip"`, ...cors });
    res.end(buf); return null;
  });
  // ---------- v5.97 — Figma API ile dosyadan içe aktarma ----------
  // Kullanıcı Community tasarımını "Open in Figma" ile kendi hesabına kopyalar, kopyanın bağlantısını yapıştırır;
  // Gitmapp kullanıcının kişisel erişim anahtarıyla dosyadaki her ekranı (frame) 2x PNG olarak indirir.
  const FAPI = String(apiBase).replace(/\/+$/, "");
  const figmaKey = (uid) => { const r = db.prepare("SELECT enc FROM user_keys WHERE user_id=? AND provider='figma'").get(uid); if (!r || !decKey) return null; try { return decKey(r.enc); } catch { return null; } };
  const fget = async (tok, p) => {
    let r; try { r = await fetch(FAPI + p, { headers: { "X-Figma-Token": tok }, signal: AbortSignal.timeout(45000) }); } catch (e) { need(false, 502, "Figma'ya ulaşılamadı: " + String(e.message || e).slice(0, 120)); }
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch { }
    need(r.status !== 403 && r.status !== 401, 403, "Figma anahtarı geçersiz ya da bu dosyaya erişimi yok. Anahtarı yenile veya dosyanın kendi hesabında olduğundan emin ol.");
    need(r.status !== 404, 404, "Figma dosyası bulunamadı. Community sayfasında “Open in Figma” ile kopyaladığın dosyanın bağlantısını yapıştır.");
    need(r.status !== 429, 429, "Figma şu an çok fazla istek alıyor; bir dakika sonra tekrar dene.");
    need(r.ok, 502, "Figma hata döndürdü (" + r.status + "): " + String(j.err || j.message || t).slice(0, 160));
    return j;
  };
  route("GET", "/api/figma/token", ({ user }) => { login(user); const r = db.prepare("SELECT last4, created FROM user_keys WHERE user_id=? AND provider='figma'").get(user.id); return { connected: !!r, last4: r?.last4 || null, since: r?.created || null }; });
  route("POST", "/api/figma/token", async ({ user, body }) => {
    login(user); need(encKey, 503, "Anahtar saklama yapılandırılmadı");
    const tok = String(body.token || "").trim(); need(/^[A-Za-z0-9_-]{20,200}$/.test(tok), 400, "Geçerli bir Figma kişisel erişim anahtarı yapıştır (figd_ ile başlar).");
    const me = await fget(tok, "/v1/me");
    db.prepare("INSERT INTO user_keys(user_id,provider,enc,last4) VALUES(?,?,?,?) ON CONFLICT(user_id,provider) DO UPDATE SET enc=excluded.enc, last4=excluded.last4, created=datetime('now')").run(user.id, "figma", encKey(tok), tok.slice(-4));
    log(user.id, "Figma bağlandı", "@" + String(me.handle || me.email || "hesap").slice(0, 60));
    return { connected: true, last4: tok.slice(-4), handle: me.handle || null };
  });
  route("DELETE", "/api/figma/token", ({ user }) => { login(user); db.prepare("DELETE FROM user_keys WHERE user_id=? AND provider='figma'").run(user.id); log(user.id, "Figma bağlantısı kaldırıldı", "anahtar silindi"); return { connected: false }; });
  route("POST", "/api/figma/file", async ({ user, body }) => {
    login(user); need(body.consent === true, 400, "Bu tasarımları lisanslarına uygun kullanacağını onayla.");
    const tok = figmaKey(user.id); need(tok, 412, "Önce Figma kişisel erişim anahtarını bağla.");
    const raw = String(body.url || "").trim();
    need(!/figma\.com\/community\//i.test(raw), 400, "Bu bir Community sayfası. Figma'da “Open in Figma” ile tasarımı kendi hesabına kopyala, açılan dosyanın bağlantısını yapıştır.");
    const m = raw.match(/figma\.com\/(?:file|design|proto|board|slides)\/([A-Za-z0-9]{10,64})/) || raw.match(/^([A-Za-z0-9]{10,64})$/);
    need(m, 400, "Geçerli bir Figma dosya bağlantısı yapıştır (figma.com/design/… ya da figma.com/file/…).");
    const key = m[1];
    const have = db.prepare("SELECT COUNT(*) n FROM figma_items WHERE user_id=?").get(user.id).n; need(have < LIMITS.perUser, 429, `Kütüphanede en fazla ${LIMITS.perUser} tasarım tutulabilir; eskileri sil.`);
    const file = await fget(tok, "/v1/files/" + key + "?depth=3");
    const frames = [];
    const take = (n, page) => { const b = n.absoluteBoundingBox || {}; const w = +b.width || 0, h = +b.height || 0; if (["FRAME", "COMPONENT", "INSTANCE"].includes(n.type) && w >= 240 && w <= 2600 && h >= 300 && h <= 12000) frames.push({ id: n.id, name: String(n.name || "Ekran").slice(0, 120), page, w, h }); };
    for (const pg of file.document?.children || []) for (const n of pg.children || []) { if (n.type === "SECTION" || n.type === "GROUP") (n.children || []).forEach((c) => take(c, pg.name)); else take(n, pg.name); }
    need(frames.length, 404, "Bu dosyada ekran (frame) bulunamadı. Tasarımın sayfalarında 240 px'ten geniş çerçeveler olmalı.");
    const pick = frames.slice(0, 80); const urls = {};
    for (const scale of [2, 1]) {
      const ids = pick.filter((f) => (Math.max(f.w, f.h) <= 2400) === (scale === 2)).map((f) => f.id);
      for (let i = 0; i < ids.length; i += 40) { const j = await fget(tok, "/v1/images/" + key + "?ids=" + encodeURIComponent(ids.slice(i, i + 40).join(",")) + "&format=png&scale=" + scale); Object.assign(urls, j.images || {}); }
    }
    const cats = kwMap(catsOf(user.id)); const fname = String(file.name || "Figma dosyası").slice(0, 100);
    const ins = db.prepare("INSERT OR IGNORE INTO figma_items(id,user_id,fid,title,creator,page_url,src,category,tags,list) VALUES(?,?,?,?,?,?,?,?,?,?)");
    const fileCat = suggestCategory(fname, cats); // sektör dosya adından; bulunamazsa ekran adından
    let added = 0, skipped = 0;
    for (const f of pick.slice(0, LIMITS.perUser - have)) {
      const src = urls[f.id]; if (!src || !/^https?:\/\//.test(src)) { skipped++; continue; }
      const n = Number(ins.run(rid(), user.id, key + ":" + f.id, f.name, fname, "https://www.figma.com/design/" + key + "?node-id=" + encodeURIComponent(f.id.replace(/:/g, "-")), src, (fileCat !== "diger" ? fileCat : suggestCategory(f.page + " " + f.name, cats)), String(f.page || "").slice(0, 80), "figma:" + key).changes);
      if (n) added++; else skipped++;
    }
    log(user.id, "Figma dosyası içe aktarıldı", `${fname} · ${added} ekran${skipped ? ` · ${skipped} atlandı` : ""}${frames.length > pick.length ? ` · ilk ${pick.length} ekran alındı` : ""}`);
    worker(user.id);
    return { file: fname, frames: frames.length, added, skipped, progress: progress(user.id) };
  });
  // Herkese açık dosya sunumu: projelerde <img src> ile kullanılır
  route("GET", "/api/figma/f/:file", ({ params, res }) => {
    need(/^[A-Za-z0-9]{8,20}\.(png|jpg|gif|webp|avif)$/.test(params.file), 404, "Bulunamadı");
    const r = q("SELECT mime FROM figma_items WHERE file=?").get(params.file); need(r, 404, "Bulunamadı");
    const f = path.join(root, params.file); need(fs.existsSync(f), 404, "Bulunamadı"); const buf = fs.readFileSync(f);
    res.writeHead(200, { "Content-Type": r.mime, "Content-Length": buf.length, "Cache-Control": "public, max-age=31536000, immutable", "Access-Control-Allow-Origin": "*", "Cross-Origin-Resource-Policy": "cross-origin", "X-Content-Type-Options": "nosniff" });
    res.end(buf); return null;
  });
}
